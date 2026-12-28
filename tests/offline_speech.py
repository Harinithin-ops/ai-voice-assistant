"""Exercise the same audio protocol and chunk size as the browser."""
import asyncio
import base64
import json
import sys

from websockets.asyncio.client import connect


async def recognize(pcm):
    async with connect("ws://localhost:3000/api/local-speech", origin="http://localhost:3000") as ws:
        assert json.loads(await asyncio.wait_for(ws.recv(), 12)).get("ready")
        for offset in range(0, len(pcm), 3200):
            await ws.send(pcm[offset:offset + 3200])
        try:
            async with asyncio.timeout(3):
                async for message in ws:
                    result = json.loads(message)
                    if "error" in result:
                        raise RuntimeError(result["error"])
                    if "command" in result:
                        return result
        except TimeoutError:
            return None


async def main():
    expected = ["open calculator", "open notepad", "volume up", "volume down",
                "set volume to 50 percent", None]
    for line, phrase in zip(sys.stdin, expected, strict=True):
        result = await recognize(bytes(6400) + base64.b64decode(line) + bytes(48000))
        print(phrase, result)
        if phrase is None:
            assert result is None
        else:
            assert result and result["command"] == phrase
            assert result["confirm"] == phrase.startswith("set ")


if __name__ == "__main__":
    asyncio.run(main())
