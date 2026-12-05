param(
  [Parameter(Mandatory)][string]$Destination,
  [Parameter(Mandatory)][int]$AppProcessId
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$root = [Windows.Automation.AutomationElement]::RootElement
$descendants = [Windows.Automation.TreeScope]::Descendants
$element = [Windows.Automation.AutomationElement]
$title = [Windows.Automation.PropertyCondition]::new($element::NameProperty, ('{0}{1} PDF' -f [char]0x4FDD, [char]0x5B58))
$windowKind = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Window)
$owner = [Windows.Automation.PropertyCondition]::new($element::ProcessIdProperty, $AppProcessId)
$condition = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($title, $windowKind, $owner))

function Get-SaveDialog {
  return $root.FindFirst($descendants, $condition)
}

$deadline = (Get-Date).AddSeconds(25)
do {
  $dialog = Get-SaveDialog
  if ($dialog) { break }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)
if (-not $dialog) { throw 'The native Save PDF dialog did not appear.' }

$edit = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Edit)
$fileNameHost = [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, 'FileNameControlHost')
$buttonId = [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1')
$button = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
$saveCondition = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($buttonId, $button))
$valuePattern = [Windows.Automation.ValuePattern]::Pattern

for ($attempt = 1; $attempt -le 2; $attempt++) {
  $controlsDeadline = (Get-Date).AddSeconds(8)
  do {
    $name = $null
    $dialog = Get-SaveDialog
    if ($dialog) {
      $fileName = $dialog.FindFirst($descendants, $fileNameHost)
      if ($fileName) { $name = $fileName.FindFirst($descendants, $edit) }
      if (-not $name) {
        foreach ($candidate in $dialog.FindAll($descendants, $edit)) {
          $candidateValue = $null
          if ($candidate.TryGetCurrentPattern($valuePattern, [ref]$candidateValue) -and
              $candidateValue.Current.Value -like '*.pdf') {
            $name = $candidate
            break
          }
        }
      }
      $save = $dialog.FindFirst($descendants, $saveCondition)
      if ($name -and $save -and $name.Current.IsEnabled -and $save.Current.IsEnabled) { break }
    }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $controlsDeadline)
  if (-not $name -or -not $save) { throw 'Could not identify the filename field and Save button.' }

  $name.SetFocus()
  $value = $name.GetCurrentPattern($valuePattern)
  $value.SetValue($Destination)
  if ($value.Current.Value -cne $Destination) { throw 'The Save PDF dialog did not accept the requested path.' }
  Write-Host "Native Save PDF: the filename field accepted the requested path (attempt $attempt)."
  $save.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()

  $writeDeadline = (Get-Date).AddSeconds(8)
  do {
    if (Test-Path -LiteralPath $Destination -PathType Leaf) { return }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $writeDeadline)
  if (-not (Get-SaveDialog)) { throw 'The Save PDF dialog closed without creating the requested file.' }
}
throw 'The Save PDF dialog stayed open and did not create the requested file.'
