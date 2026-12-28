import os
import sys
import unittest
from unittest.mock import AsyncMock, patch
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import main


class Fixes(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.bot = main.VoiceAssistant()
        self.power = AsyncMock(return_value={"success": True, "message": "mock only"})
        self.bot._control_system_power = self.power

    async def test_confirmation(self):
        command = "sleep computer"
        pending = await self.bot.process_command(command)
        self.assertEqual(pending.action_taken, "confirm_power")
        await self.bot.process_command(command, confirmation="forged")
        self.power.assert_not_called()
        ticket = pending.data["ticket"]
        await self.bot.process_command(command, confirmation=ticket)
        await self.bot.process_command(command, confirmation=ticket)
        self.power.assert_awaited_once_with("sleep")
        pending = await self.bot.process_command(command)
        with patch("main.time.monotonic", return_value=10**12):
            await self.bot.process_command(command, confirmation=pending.data["ticket"])
        self.assertEqual(self.power.await_count, 1)

    async def test_power_mapping(self):
        for action in ("sleep", "shutdown", "restart", "lock"):
            self.power.reset_mock()
            command = action + " computer"
            pending = await self.bot.process_command(command)
            self.assertEqual(pending.data["action"], action)
            self.power.assert_not_called()
            await self.bot.process_command(command, confirmation=pending.data["ticket"])
            self.power.assert_awaited_once_with(action)

    def test_api_auth(self):
        from fastapi.testclient import TestClient
        from starlette.websockets import WebSocketDisconnect
        with patch.dict(os.environ, BACKEND_TOKEN="test-token"), TestClient(main.app) as client:
            for path in ["/", "/api/health", "/docs", "/api/analyze-command"]:
                self.assertEqual(client.get(path).status_code, 401)
            self.assertEqual(client.get("/api/health", headers={"Authorization": "Bearer wrong"}).status_code, 401)
            self.assertEqual(client.get("/api/health", headers={"Authorization": "Bearer test-token"}).status_code, 200)
            with self.assertRaises(WebSocketDisconnect), client.websocket_connect("/api/local-speech"):
                pass
            del os.environ["BACKEND_TOKEN"]
            self.assertEqual(client.get("/api/health").status_code, 401)

    def test_no_scraper(self):
        self.assertNotIn("/api/scrape-content", main.app.openapi()["paths"])

    async def test_calculator(self):
        for expr, value in [("25 plus 17", 42), ("3 plus 4 times 5", 23), ("(5 - 1) / 2", 2)]:
            self.assertEqual((await self.bot.process_command("calculate " + expr)).data["result"], value)
        for expr in ["1/0", "2**99", "abs(1)"]:
            self.assertFalse((await self.bot.process_command("calculate " + expr)).success)

    async def test_live_information(self):
        for command in ["what's the weather in London?", "latest news"]:
            result = await self.bot.process_command(command)
            self.assertFalse(result.success)
            self.assertIn("unsupported", result.response)

    async def test_alerts(self):
        processor = self.bot.command_processor
        for command, expected in [("set a timer for 2 seconds", "Timer finished"),
                                  ("set a reminder in 2 seconds to stretch", "stretch"),
                                  ("remind me to read in 2 seconds", "read")]:
            with patch.object(processor, "_alert") as alert, patch("asyncio.sleep", new_callable=AsyncMock) as sleep:
                result = await self.bot.process_command(command)
                await processor.active_timers[result.data["timer_id"]]["task"]
                sleep.assert_awaited_once_with(2)
                alert.assert_called_once_with(expected)
                self.assertFalse(processor.active_timers)

    async def test_multiple_targets(self):
        with patch("main.subprocess.Popen") as launch, patch("main.webbrowser.open_new_tab") as browser:
            self.assertTrue((await self.bot.process_command("open calculator and notepad")).success)
            self.assertEqual([c.args[0] for c in launch.call_args_list], [["calc.exe"], ["notepad.exe"]])
            for text in ["open calc and cmd", "open powershell", "open calc.exe & dir"]:
                self.assertFalse((await self.bot.process_command(text)).success)
            self.assertEqual(launch.call_count, 2)
            browser.assert_not_called()

    def test_transcription(self):
        import transcription
        from types import SimpleNamespace
        from fastapi.testclient import TestClient
        transcription.model.cache_clear()
        with patch("faster_whisper.WhisperModel") as model, patch.dict(os.environ, BACKEND_TOKEN="test"):
            model.return_value.transcribe.return_value = ([SimpleNamespace(text=" open calculator ")], None)
            with TestClient(main.app) as client:
                response = client.post("/api/speech-to-text", headers={"Authorization": "Bearer test"},
                                       files={"audio": ("clip.webm", b"mock", "audio/webm")})
            self.assertEqual(response.json()["transcript"], "open calculator")
            model.assert_called_once_with("small", device="cpu", compute_type="int8")
        transcription.model.cache_clear()

    def test_model_override(self):
        import transcription
        transcription.model.cache_clear()
        with patch.dict(os.environ, WHISPER_MODEL="tiny"), patch("faster_whisper.WhisperModel") as factory:
            transcription.model()
            factory.assert_called_once_with("tiny", device="cpu", compute_type="int8")
        transcription.model.cache_clear()
