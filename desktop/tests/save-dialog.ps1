param(
  [Parameter(Mandatory)][string]$Destination,
  [Parameter(Mandatory)][int]$AppProcessId,
  [switch]$AllowDialogOnly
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
$editId = [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1001')
$fileNameEdit = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($editId, $edit))
$buttonId = [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1')
$button = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
$saveCondition = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($buttonId, $button))
$saveLabel = [Windows.Automation.PropertyCondition]::new($element::NameProperty, 'Save')
$saveByLabel = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($saveLabel, $button))
$valuePattern = [Windows.Automation.ValuePattern]::Pattern
$keyboard = New-Object -ComObject WScript.Shell
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class MathPracticeTestWindow {
  [DllImport("user32.dll")]
  public static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
}
'@

function Focus-SaveDialog($dialog) {
  $handle = [IntPtr]$dialog.Current.NativeWindowHandle
  [MathPracticeTestWindow]::SetForegroundWindow($handle) | Out-Null
  if ($handle -eq [IntPtr]::Zero -or [MathPracticeTestWindow]::GetForegroundWindow() -ne $handle) {
    throw [System.NotSupportedException]::new('Could not verify focus on the native Save PDF dialog.')
  }
}

function Complete-DialogCheck($dialog, [string]$Reason) {
  if (-not $AllowDialogOnly) { throw $Reason }
  $handle = [IntPtr]$dialog.Current.NativeWindowHandle
  if ($handle -eq [IntPtr]::Zero -or -not [MathPracticeTestWindow]::PostMessage($handle, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)) {
    throw 'Could not dismiss the verified Save PDF dialog.'
  }
  $closeDeadline = (Get-Date).AddSeconds(5)
  while ((Get-SaveDialog) -and (Get-Date) -lt $closeDeadline) { Start-Sleep -Milliseconds 200 }
  if (Get-SaveDialog) { throw 'The verified Save PDF dialog did not close.' }
  Write-Host "::warning::Native Save PDF dialog opened and closed. Saving to disk was skipped on this runner: $Reason"
  return 'dialog-verified'
}

for ($attempt = 1; $attempt -le 2; $attempt++) {
  $controlsDeadline = (Get-Date).AddSeconds(8)
  do {
    $name = $null
    $dialog = Get-SaveDialog
    if ($dialog) {
      $fileName = $dialog.FindFirst($descendants, $fileNameHost)
      if ($fileName) { $name = $fileName.FindFirst($descendants, $edit) }
      if (-not $name) { $name = $dialog.FindFirst($descendants, $fileNameEdit) }
      if (-not $name) {
        foreach ($candidate in $dialog.FindAll($descendants, $edit)) {
          $candidateValue = $null
          if ($candidate.TryGetCurrentPattern($valuePattern, [ref]$candidateValue) -and
              ($candidate.Current.Name -like 'File name*' -or $candidateValue.Current.Value -like '*.pdf')) {
            $name = $candidate
            break
          }
        }
      }
      $save = $dialog.FindFirst($descendants, $saveCondition)
      if (-not $save) { $save = $dialog.FindFirst($descendants, $saveByLabel) }
      if ($name -and $name.Current.IsEnabled) { break }
    }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $controlsDeadline)
  if (-not $name) {
    $edits = $dialog.FindAll($descendants, $edit)
    try { Focus-SaveDialog $dialog } catch [System.NotSupportedException] {
      return (Complete-DialogCheck $dialog $_.Exception.Message)
    }
    $keyboard.SendKeys('%n')
    Start-Sleep -Milliseconds 250
    $focused = $element::FocusedElement
    $sameElement = $edits | Where-Object { [Windows.Automation.Automation]::Compare($_, $focused) }
    if (-not $sameElement) {
      return (Complete-DialogCheck $dialog 'Windows UI Automation did not expose the filename field.')
    }
    $name = $focused
  }

  $name.SetFocus()
  $value = $name.GetCurrentPattern($valuePattern)
  $value.SetValue($Destination)
  if ($value.Current.Value -cne $Destination) { throw 'The Save PDF dialog did not accept the requested path.' }
  Write-Host "Native Save PDF: the filename field accepted the requested path (attempt $attempt)."
  if ($save -and $save.Current.IsEnabled) {
    $save.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
  } else {
    try { Focus-SaveDialog $dialog } catch [System.NotSupportedException] {
      return (Complete-DialogCheck $dialog $_.Exception.Message)
    }
    $name.SetFocus()
    $keyboard.SendKeys('{ENTER}')
  }

  $writeDeadline = (Get-Date).AddSeconds(8)
  do {
    if (Test-Path -LiteralPath $Destination -PathType Leaf) { return 'saved' }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $writeDeadline)
  if (-not (Get-SaveDialog)) { throw 'The Save PDF dialog closed without creating the requested file.' }
}
throw 'The Save PDF dialog stayed open and did not create the requested file.'
