param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$root = [Windows.Automation.AutomationElement]::RootElement
$kind = [Windows.Automation.TreeScope]::Descendants
$element = [Windows.Automation.AutomationElement]
$title = [Windows.Automation.PropertyCondition]::new($element::NameProperty, ('{0}{1} PDF' -f [char]0x4FDD, [char]0x5B58))
$deadline = (Get-Date).AddSeconds(25)
do {
  $dialog = $root.FindFirst($kind, $title)
  if ($dialog) { break }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)
if (-not $dialog) { throw 'The native Save PDF dialog did not appear.' }

$name = $dialog.FindFirst($kind, [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1001'))
if (-not $name) {
  $name = $dialog.FindFirst($kind, [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Edit))
}
$save = $dialog.FindFirst($kind, [Windows.Automation.PropertyCondition]::new($element::AutomationIdProperty, '1'))
if (-not $name -or -not $save) { throw 'Save dialog controls could not be found through UI Automation.' }
$name.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue($Destination)
$save.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
