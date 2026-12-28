"""Smoke tests against the local desktop service without executing device actions."""
import json
import os
from pathlib import Path
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[1] / ".env.local")
from urllib.request import Request, urlopen
import unittest


def api(path, command=None):
    data = None if command is None else json.dumps({"command": command}).encode()
    request = Request("http://127.0.0.1:8002/api/" + path, data=data,
                      headers={"Authorization": "Bearer " + os.environ["BACKEND_TOKEN"], "Content-Type": "application/json"})
    with urlopen(request, timeout=10) as response:
        return json.load(response)


class BackendTests(unittest.TestCase):
    def test_health(self):
        self.assertEqual(api("health")["status"], "healthy")

    def test_greeting(self):
        self.assertIn("Hello", api("process-command", "hello")["response"])

    def test_intents(self):
        commands = {
            "open calculator": "open_app",
            "open notepad": "open_app",
            "open google": "open_website",
            "open youtube music": "open_website",
            "set a timer for 10 minutes": "set_timer",
            "turn volume up": "volume_control",
            "turn down the volume": "volume_control",
            "set volume to 75 percent": "set_volume",
            "mute": "volume_control",
            "search for clouds": "web_search",
        }
        for command, expected in commands.items():
            with self.subTest(command=command):
                self.assertEqual(api("analyze-command", command)["action"], expected)


if __name__ == "__main__":
    unittest.main()
