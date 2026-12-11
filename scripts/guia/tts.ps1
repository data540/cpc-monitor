# Text to WAV with the Windows Spanish voice (Helena). Reads a JSON list of {file, text} and writes each WAV.
# Usage: powershell -NoProfile -File tts.ps1 -Jobs jobs.json [-Voice "Microsoft Helena Desktop"] [-Rate 0]
param(
  [Parameter(Mandatory = $true)][string]$Jobs,
  [string]$Voice = 'Microsoft Helena Desktop',
  [int]$Rate = 0
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$items = Get-Content -Raw -Encoding UTF8 $Jobs | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice($Voice)
$synth.Rate = $Rate
foreach ($item in $items) {
  $synth.SetOutputToWaveFile($item.file)
  $synth.Speak($item.text)
  $synth.SetOutputToNull()
}
$synth.Dispose()
