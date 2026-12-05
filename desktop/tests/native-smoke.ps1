param([Parameter(Mandatory)][string]$PortableDir)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$directory = Join-Path ([IO.Path]::GetTempPath()) ('MathPractice-' + [guid]::NewGuid())
$moved = New-Item -ItemType Directory (Join-Path $directory 'Moved folder') -Force
$exe = Join-Path $moved.FullName 'MathPractice.exe'
Copy-Item (Join-Path $PortableDir 'MathPractice.exe') $exe
$saved = Join-Path $directory 'worksheet.pdf'
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $directory 'WebView2'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--force-renderer-accessibility --disable-background-networking --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE tauri.localhost, EXCLUDE ipc.localhost"'
$process = Start-Process -FilePath $exe -WorkingDirectory $moved.FullName -PassThru
$testFailed = $false

function Wait-Window {
  $expiry = (Get-Date).AddSeconds(20)
  do {
    $process.Refresh()
    if ($process.HasExited) { throw 'The copied executable exited before opening a window.' }
    if ($process.MainWindowHandle -ne [IntPtr]::Zero -and $process.MainWindowTitle -match '^MathPractice Desktop ·') {
      return [Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
    }
    Start-Sleep -Milliseconds 250
  } while ((Get-Date) -lt $expiry)
  throw "The application window did not appear. Last title: $($process.MainWindowTitle)"
}

function Wait-Button([string]$Name) {
  $expiry = (Get-Date).AddSeconds(15)
  $element = [Windows.Automation.AutomationElement]
  $label = [Windows.Automation.PropertyCondition]::new($element::NameProperty, $Name)
  $button = [Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
  $condition = [Windows.Automation.AndCondition]::new([Windows.Automation.Condition[]]@($label, $button))
  do {
    $control = $window.FindFirst([Windows.Automation.TreeScope]::Descendants, $condition)
    if ($control -and $control.Current.IsEnabled) { return $control }
    Start-Sleep -Milliseconds 250
  } while ((Get-Date) -lt $expiry)
  throw "Windows accessibility did not expose the $Name button."
}

function Invoke-Button([string]$Name) {
  $control = Wait-Button $Name
  $control.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
}

try {
  $window = Wait-Window
  Write-Host 'The copied EXE opened its desktop window.'
  Invoke-Button '生成试题'
  Write-Host 'The worksheet generation button responded.'
  Invoke-Button '生成 PDF'
  Invoke-Button '另存为 PDF'
  Write-Host 'The application received the native save action.'
  $saveResult = & "$PSScriptRoot\save-dialog.ps1" -Destination $saved -AppProcessId $process.Id -AllowDialogOnly
  if ($saveResult -eq 'saved') {
    $expiry = (Get-Date).AddSeconds(5)
    do {
      # Rust may still be writing when the file first becomes visible.
      $text = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($saved))
      if ($text.TrimEnd().EndsWith('%%EOF')) { break }
      Start-Sleep -Milliseconds 200
    } while ((Get-Date) -lt $expiry)
    if (-not $text.StartsWith('%PDF-') -or -not $text.TrimEnd().EndsWith('%%EOF') -or
        [regex]::Matches($text, '/MediaBox \[0 0 595\.28 841\.89\]').Count -ne 2) {
      throw 'The native save did not produce an A4 worksheet and answer page.'
    }
    Write-Host 'The Windows Save dialog wrote a two-page A4 PDF.'
  } elseif ($saveResult -ne 'dialog-verified') {
    throw 'The native Save PDF test produced no result.'
  }
  # If the dialog was dismissed, the save button must become enabled again.
  $null = Wait-Button '另存为 PDF'
} catch {
  $testFailed = $true
  Write-Host "Windows smoke test failed: $($_.Exception.Message)"
  throw
} finally {
  $process.Refresh()
  if (-not $process.HasExited) {
    if ($process.CloseMainWindow() -and $process.WaitForExit(10000)) {
      Write-Host 'The application closed normally.'
    } else {
      $process.Kill()
      if (-not $testFailed) { throw 'The application could not be closed normally.' }
      Write-Warning 'The application was terminated after the smoke test failed.'
    }
  }
}
if (@(Get-ChildItem -Force $moved.FullName).Name -ne 'MathPractice.exe' -or @(Get-ChildItem -Force $moved.FullName).Count -ne 1) {
  throw 'The application created a companion file in the isolated EXE folder.'
}
