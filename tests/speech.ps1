# Test speech recognition offline. Only the two exact app commands may be executed.
param([switch]$Microphone, [switch]$LaunchApps)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new([cultureinfo]"en-US")
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$phrases = [string[]]@("open calculator", "open notepad", "volume down", "volume up")
$choices = [System.Speech.Recognition.Choices]::new($phrases)
$grammar = [System.Speech.Recognition.GrammarBuilder]::new($choices)
$grammar.Culture = [cultureinfo]"en-US"
$engine.LoadGrammar([System.Speech.Recognition.Grammar]::new($grammar))
try {
    if ($Microphone) {
        $engine.SetInputToDefaultAudioDevice()
        $heard = $engine.Recognize([timespan]::FromSeconds(12))
        if (!$heard -or $heard.Confidence -lt 0.65) { throw "No clear command heard." }
        Write-Output ("Microphone heard {0} ({1:P0})" -f $heard.Text, $heard.Confidence)
        return
    }
    foreach ($phrase in $phrases) {
        $stream = [System.IO.MemoryStream]::new()
        try {
            $voice.SetOutputToWaveStream($stream)
            $voice.Speak($phrase)
            $voice.SetOutputToNull()
            $stream.Position = 0
            $engine.SetInputToWaveStream($stream)
            $heard = $engine.Recognize()
            if (!$heard -or $heard.Text -ne $phrase) { throw "Recognition failed for $phrase" }
            Write-Output ("Recognized {0} ({1:P0})" -f $heard.Text, $heard.Confidence)
            if ($LaunchApps -and $phrase -in @("open calculator", "open notepad")) {
                $body = @{ command = $heard.Text } | ConvertTo-Json
                $result = Invoke-RestMethod http://127.0.0.1:3000/api/process-command -Method Post -ContentType application/json -Body $body
                Write-Output $result.response
                if (!$result.backend_success) { throw "Desktop command failed" }
            }
        } finally {
            $engine.SetInputToNull()
            $stream.Dispose()
        }
    }
} finally {
    $engine.Dispose()
    $voice.Dispose()
}
