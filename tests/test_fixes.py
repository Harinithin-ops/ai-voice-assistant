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
