# Send only synthesized speech to the offline recognizer. No desktop command is executed.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$format=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$records = foreach ($phrase in 'open calculator','open notepad','volume up','volume down','set volume to fifty percent','hello there') {
 $audio=[System.IO.MemoryStream]::new()
 $voice.SetOutputToAudioStream($audio,$format)
 $voice.Speak($phrase)
 $voice.SetOutputToNull()
 [Convert]::ToBase64String($audio.ToArray())
 $audio.Dispose()
}
$voice.Dispose()

$records | & "$PSScriptRoot/../.venv/Scripts/python.exe" -B "$PSScriptRoot/offline_speech.py"
if ($LASTEXITCODE) { throw 'Offline recognition test failed.' }
