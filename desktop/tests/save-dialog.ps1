param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$root = [Windows.Automation.AutomationElement]::RootElement
$kind = [Windows.Automation.TreeScope]::Descendants
$element = [Windows.Automation.AutomationElement]
$title = [Windows.Automation.PropertyCondition]::new($element::NameProperty, ('{0}{1} PDF' -f [char]0x4FDD, [char]0x5B58))
$windowKind = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Window)
$condition = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($title, $windowKind))
$deadline = (Get-Date).AddSeconds(25)
do {
  $dialog = $root.FindFirst($kind, $condition)
  if ($dialog) { break }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)
if (-not $dialog) { throw 'The native Save PDF dialog did not appear.' }

$nameField = [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1001')
$edit = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Edit)
$name = $dialog.FindFirst($kind, [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($nameField, $edit)))
if (-not $name) {
  $name = $dialog.FindFirst($kind, $edit)
}
$buttonId = [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1')
$button = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
$save = $dialog.FindFirst($kind, [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($buttonId, $button)))
if (-not $name -or -not $save) {
  $shell = New-Object -ComObject WScript.Shell
  if (-not $shell.AppActivate($dialog.Current.ProcessId)) { throw 'Could not focus the native Save PDF dialog.' }
  $shell.SendKeys('%n')
  $shell.SendKeys('^a')
  $shell.SendKeys($Destination)
  $shell.SendKeys('{ENTER}')
  return
}
$name.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue($Destination)
$save.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
