$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..\.venv\voice-models'
New-Item -ItemType Directory -Force $root | Out-Null
$zip = Join-Path $root 'english.zip'
Invoke-WebRequest 'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip' -OutFile $zip
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne '30F26242C4EB449F948E42CB302DD7A686CB29A3423A8367F99FF41780942498') {
    throw 'Unexpected speech model archive. Download stopped.'
}
Expand-Archive -LiteralPath $zip -DestinationPath $root -Force
