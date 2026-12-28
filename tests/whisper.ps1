# Synthetic audio only. Never send the transcript to process-command.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
Add-Type -AssemblyName System.Net.Http
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$audio = [System.IO.MemoryStream]::new()
$client = [System.Net.Http.HttpClient]::new()
$form = [System.Net.Http.MultipartFormDataContent]::new()
try {
    $voice.SetOutputToWaveStream($audio)
    $voice.Speak('Please open the calculator on my computer.')
    $voice.SetOutputToNull()
    $part = [System.Net.Http.ByteArrayContent]::new($audio.ToArray())
    $part.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::new("audio/wav")
    $form.Add($part, 'audio', 'speech.wav')
    $result = $client.PostAsync("http://127.0.0.1:3000/api/speech-to-text", $form).GetAwaiter().GetResult()
    $data = $result.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
    if ($data.transcript -notmatch 'calculator') { throw "Transcription failed $($data.error)" }
    $data.transcript
} finally {
    $voice.Dispose()
    $audio.Dispose()
    $form.Dispose()
    $client.Dispose()
}
