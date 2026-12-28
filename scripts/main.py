import re
from fastapi import FastAPI, HTTPException
from pathlib import Path
from starlette.responses import JSONResponse
from pydantic import BaseModel
import asyncio
import secrets
import time
import subprocess
import os
import platform
import webbrowser
from typing import Optional, Dict, Any
import requests
from bs4 import BeautifulSoup
import pyautogui
import json
import aiohttp
from urllib.parse import quote
from dotenv import load_dotenv
from local_speech import router as speech_router
from command_processor import AdvancedCommandProcessor
from web_scraper import AdvancedWebScraper, ScrapedContent
from ai_features import AIFeaturesManager

# Load environment variables
load_dotenv(Path(__file__).resolve().parents[1] / ".env.local")
load_dotenv()

app = FastAPI(title="AI Voice Assistant Backend", version="1.0.0")

app.include_router(speech_router)

class BackendAuth:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] in ("http", "websocket"):
            token = os.environ.get("BACKEND_TOKEN")
            supplied = dict(scope["headers"]).get(b"authorization", b"")
            if not token or not secrets.compare_digest(supplied, ("Bearer " + token).encode()):
                if scope["type"] == "websocket":
                    await send({"type": "websocket.close", "code": 1008})
                    return
                return await JSONResponse({"error": "Unauthorized"}, status_code=401)(scope, receive, send)
        await self.app(scope, receive, send)


app.add_middleware(BackendAuth)

# Configure Gemini AI
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")


class CommandRequest(BaseModel):
    confirmation: Optional[str] = None
    command: str
    use_gemini: Optional[bool] = False
    confidence: Optional[float] = 0.0
    recognition_method: Optional[str] = "web-api"
    context: Optional[Dict[str, Any]] = None

class CommandResponse(BaseModel):
    response: str
    action_taken: Optional[str] = "unknown"
    success: bool
    data: Optional[Dict[Any, Any]] = None
    intent: Optional[Dict[str, Any]] = None

class ConversationRequest(BaseModel):
    user_id: str
    command: str
    response: str
    context: Optional[Dict[str, Any]] = None

class VoiceAssistant:
    def __init__(self):
        self.pending_power = {}
        self.system_info = {
            "os": platform.system(),
            "platform": platform.platform(),
        }
        self.command_processor = AdvancedCommandProcessor()
        self.web_scraper = AdvancedWebScraper()
        self.ai_features = AIFeaturesManager()
        self.app_registry = self._load_app_registry()
        
    async def process_command(self, command: str, use_gemini: bool = False, context: Optional[Dict] = None, confirmation: Optional[str] = None) -> CommandResponse:
        """Main command processing logic with advanced NLP and AI features"""
        try:
            user_id = context.get('user_id', 'default_user') if context else 'default_user'
            opening = re.fullmatch(r"(?:open|start|launch|run|visit|go to|navigate to)\s+(.+)", command.strip().lower().rstrip(".!?"))
            if opening:
                return await self._open_targets(opening[1])
            contextual_info = await self.ai_features.get_contextual_response(user_id, command)
            
            enhanced_context = {**(context or {}), **contextual_info}
            
            result = await self.command_processor.process_command(command, enhanced_context)
            
            if 'ai features' in command.lower() or 'smart suggestions' in command.lower():
                suggestions = await self.ai_features.generate_proactive_suggestions(user_id)
                result['response'] = f"Here are some AI-powered suggestions based on your usage: {', '.join([s['title'] for s in suggestions[:3]])}"
                result['data'] = {'suggestions': suggestions}
            
            elif 'usage patterns' in command.lower() or 'analytics' in command.lower():
                analytics = await self.ai_features.analyze_usage_patterns(user_id)
                result['response'] = f"Your usage analytics: {analytics['usage_stats']['total_commands']} total commands, most used feature is {analytics['usage_stats']['most_used_feature']}"
                result['data'] = analytics
            
            elif 'smart home' in command.lower():
                smart_home_result = await self.ai_features.smart_home_integration(command)
                if smart_home_result['category']:
                    result['response'] = smart_home_result['message']
                    result['data'] = smart_home_result
            
            if result.get("action_taken") == "system_power":
                action = result["data"].get("action")
                if action not in {"sleep", "shutdown", "restart", "lock"}:
                    return CommandResponse(success=False, response="Invalid power action.")
                now = time.monotonic()
                self.pending_power = {k: v for k, v in self.pending_power.items() if v[2] > now}
                if not confirmation:
                    if len(self.pending_power) >= 64:
                        return CommandResponse(success=False, response="Too many pending requests.")
                    ticket = secrets.token_urlsafe(32)
                    self.pending_power[ticket] = (command, action, now + 45)
                    return CommandResponse(success=False, action_taken="confirm_power",
                        response=f"Confirm {action} within 45 seconds.",
                        data={"ticket": ticket, "action": action})
                pending = self.pending_power.pop(confirmation, None)
                if not pending or pending[:2] != (command, action):
                    return CommandResponse(success=False, response="Confirmation invalid or expired.")
                outcome = await self._control_system_power(action)
                return CommandResponse(success=outcome["success"], response=outcome["message"],
                                       action_taken="system_power")

            if result['success']:
                executed_result = await self._execute_action(result)
                result.update(executed_result)
                volume = executed_result.get("volume_result")
                if volume and volume.get("success"):
                    result["response"] = volume["message"]
                    result["data"].update(volume)
                if executed_result.get('execution_status') == 'failed':
                    failure = volume or executed_result.get("app_result") or {}
                    result.update(success=False, response=failure.get("message", "Unable to complete the requested desktop action."))

            category = result.get('intent', {}).get('category')
            if category == 'ai_query':
                if command.strip().lower() in {"hi", "hello", "hey"}:
                    result.update(success=True, response="Hello! How can I help?")
                elif use_gemini and GEMINI_API_KEY:
                    result.update(await self._gemini_query(command))
                elif (result.get('data') or {}).get('requires_ai'):
                    result.update(success=False, response="AI answers are unavailable. Try a specific command or web search.")
            elif category == 'information':
                scraping_result = await self._handle_information_with_scraping(result)
                if scraping_result:
                    result.update(scraping_result)

            return CommandResponse(**result)
            
        except Exception as e:
            return CommandResponse(
                response=f"Sorry, I encountered an error: {str(e)}",
                action_taken="error",
                success=False
            )
    
    async def _execute_action(self, processed_result: Dict[str, Any]) -> Dict[str, Any]:
        """Execute the actual system actions based on processed intent"""
        action = processed_result.get('action_taken', '')
        data = processed_result.get('data', {})
        
        try:
            if action == "open_website":
                url = data.get('url', '')
                key = (url or '').lower().strip()
                # Resolve via registry first (supports app/website aliases)
                reg = self.app_registry.get(key)
                if reg:
                    if reg.get('type') == 'app':
                        app_result = await self._open_application_by_name(key)
                        status = 'completed' if app_result.get('success') else 'failed'
                        return {'execution_status': status, 'app_result': app_result}
                    elif reg.get('type') == 'website':
                        url = reg.get('url') or url
                open_result = await self._open_url(url)
                status = 'completed' if open_result.get('success') else 'failed'
                return {'execution_status': status, 'open_result': open_result}
            
            elif action == "open_application":
                app_name = data.get('application', '')
                app_result = await self._open_application_by_name(app_name)
                status = 'completed' if app_result.get('success') else 'failed'
                return {'execution_status': status, 'app_result': app_result}
            
            elif action == "screenshot":
                screenshot = pyautogui.screenshot()
                filename = f"screenshot_{int(asyncio.get_event_loop().time())}.png"
                screenshot.save(filename)
                return {'execution_status': 'completed', 'filename': filename}
            
            elif action in ("volume_control", "set_volume"):
                direction = "set" if action == "set_volume" else data.get("direction")
                vol_result = await self._control_volume(direction, data.get("level"))
                status = 'completed' if vol_result.get('success') else 'failed'
                return {'execution_status': status, 'volume_result': vol_result}
            
            elif action == "screen_power":
                direction = data.get('direction', 'off')
                power_result = await self._control_screen(direction)
                return {'execution_status': 'completed' if power_result.get('success') else 'failed', 'power_result': power_result}
                
            elif action == "web_search":
                query = data.get('query', '')
                search_result = await self._perform_web_search(query)
                status = 'completed' if search_result.get('success') else 'failed'
                return {'execution_status': status, 'search_result': search_result}

            # No matching action
            return {'execution_status': 'no_action'}
        except Exception as e:
            return {'execution_status': 'failed', 'error': str(e)}

    def _load_app_registry(self) -> Dict[str, Any]:
        """Load app/website aliases registry from scripts/app_registry.json if present."""
        try:
            base_dir = os.path.dirname(__file__)
            path = os.path.join(base_dir, 'app_registry.json')
            if os.path.exists(path):
                with open(path, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    aliases = data.get('aliases', {})
                    if isinstance(aliases, dict):
                        return aliases
        except Exception as e:
            print(f"Failed to load app registry: {e}")
        return {}
    
    async def _open_targets(self, phrase):
        targets = [re.sub(r"^(?:open )?(?:the )?", "", part.strip())
                   for part in re.split(r"\s+and\s+|,", phrase)]
        entries = [self.app_registry.get(name, {}) for name in targets]
        if any(entry.get("type") not in {"app", "website"} for entry in entries):
            return CommandResponse(success=False, response="Use a registered application or site name.")
        failures = []
        for name, entry in zip(targets, entries):
            if entry["type"] == "app":
                result = await self._open_application_by_name(name)
            else:
                result = await self._open_url(entry["url"])
            if not result.get("success"):
                failures.append(name)
        return CommandResponse(success=not failures, action_taken="open_targets",
                               response=("Could not open " + ", ".join(failures) if failures
                                         else "Opening " + ", ".join(targets)))

    async def _open_application_by_name(self, app_name):
        entry = self.app_registry.get(app_name, {})
        exe = entry.get("windows")
        if not exe or entry.get("type") != "app" or platform.system() != "Windows":
            return {"success": False}
        try:
            subprocess.Popen([exe], shell=False)
            return {"success": True}
        except OSError:
            if entry.get("protocol"):
                try:
                    os.startfile(entry["protocol"])
                    return {"success": True}
                except OSError:
                    pass
            return {"success": False}

    async def _open_url(self, url):
        if url not in {item.get("url") for item in self.app_registry.values()} and not url.startswith("https://www.google.com/search?q="):
            return {"success": False}
        return {"success": webbrowser.open_new_tab(url)}

    async def _control_volume(self, direction: str, level: Optional[int] = None) -> Dict[str, Any]:
        """Control system volume"""
        try:
            os_name = platform.system()
            
            if os_name == 'Windows':
                from pycaw.pycaw import AudioUtilities
                endpoint = AudioUtilities.GetSpeakers().EndpointVolume
                before = endpoint.GetMasterVolumeLevelScalar()
                muted = bool(endpoint.GetMute())
                target = before
                if direction in ("up", "down"):
                    target = max(0.0, min(1.0, before + (0.02 if direction == "up" else -0.02)))
                elif direction == "set" and level is not None and 0 <= level <= 100:
                    target = level / 100
                elif direction in ("mute", "off", "unmute", "on"):
                    muted = direction in ("mute", "off")
                    endpoint.SetMute(int(muted), None)
                else:
                    return {"success": False, "message": "Choose a volume from 0 to 100 percent."}
                if target != before:
                    endpoint.SetMasterVolumeLevelScalar(target, None)
                actual = endpoint.GetMasterVolumeLevelScalar()
                if abs(actual - target) > 0.01 or bool(endpoint.GetMute()) != muted:
                    return {"success": False, "message": "Windows did not apply the requested volume."}
                percent = round(actual * 100)
                return {"success": True, "level": percent, "muted": muted,
                        "message": f"Volume is {percent}%" + (" (muted)." if muted else ".")}

            elif direction not in ("up", "down"):
                return {"success": False, "message": "Only volume up and down are supported on this platform."}
            elif os_name == 'Darwin':  # macOS
                if direction == 'up':
                    subprocess.run(['osascript', '-e', 'set volume output volume (output volume of (get volume settings) + 10)'], check=True)
                elif direction == 'down':
                    subprocess.run(['osascript', '-e', 'set volume output volume (output volume of (get volume settings) - 10)'], check=True)
            
            elif os_name == 'Linux':
                if direction == 'up':
                    subprocess.run(['amixer', 'sset', 'Master', '5%+'], check=True)
                elif direction == 'down':
                    subprocess.run(['amixer', 'sset', 'Master', '5%-'], check=True)
            
            return {
                'success': True,
                'message': f"Volume turned {direction}",
                'direction': direction
            }
            
        except Exception as e:
            return {
                'success': False,
                'message': f"Volume control failed: {str(e)}"
            }
            
    async def _control_screen(self, direction: str) -> Dict[str, Any]:
        """Control laptop screen power"""
        try:
            os_name = platform.system()
            if direction.lower() == 'off':
                if os_name == 'Windows':
                    import ctypes
                    # SC_MONITORPOWER = 0xF170, 2 = power off
                    ctypes.windll.user32.SendMessageW(0xFFFF, 0x0112, 0xF170, 2)
                elif os_name == 'Darwin':
                    subprocess.run(['pmset', 'displaysleepnow'], check=True)
                elif os_name == 'Linux':
                    subprocess.run(['xset', 'dpms', 'force', 'off'])
                return {'success': True, 'message': 'Screen turned off'}
            else:
                # "turn on" usually just requires moving mouse or pressing key
                pyautogui.press('shift')
                return {'success': True, 'message': 'Screen turned on'}
        except Exception as e:
            return {'success': False, 'message': f"Screen control failed: {str(e)}"}
            
    async def _control_system_power(self, power_action: str) -> Dict[str, Any]:
        """Control laptop system power (sleep, shutdown, etc.)"""
        try:
            os_name = platform.system()
            if power_action == "lock" and os_name == "Windows":
                import ctypes
                if not ctypes.windll.user32.LockWorkStation():
                    raise OSError("Windows refused the lock request")
                return {"success": True, "message": "Workstation locked"}
            if power_action == 'sleep':
                if os_name == 'Windows':
                    import ctypes
                    # PowrProf.dll SetSuspendState(Hibernate, ForceCritical, DisableWakeEvent)
                    if not ctypes.windll.PowrProf.SetSuspendState(0, 0, 0):
                        raise OSError("Windows refused the sleep request")
                elif os_name == 'Darwin':
                    subprocess.run(['pmset', 'sleepnow'], check=True)
                elif os_name == 'Linux':
                    subprocess.run(['systemctl', 'suspend'], check=True)
                return {'success': True, 'message': 'System put to sleep'}
            elif power_action == 'shutdown':
                if os_name == 'Windows':
                    subprocess.run(['shutdown', '/s', '/t', '0'], check=True)
                elif os_name == 'Darwin' or os_name == 'Linux':
                    subprocess.run(['shutdown', '-h', 'now'], check=True)
                return {'success': True, 'message': 'System shutting down'}
            elif power_action == 'restart':
                if os_name == 'Windows':
                    subprocess.run(['shutdown', '/r', '/t', '0'], check=True)
                elif os_name == 'Darwin' or os_name == 'Linux':
                    subprocess.run(['shutdown', '-r', 'now'], check=True)
                return {'success': True, 'message': 'System restarting'}
            return {'success': False, 'message': f'Unsupported power action: {power_action}'}
        except Exception as e:
            return {'success': False, 'message': f"System power control failed: {str(e)}"}
    
    async def _perform_web_search(self, query: str) -> Dict[str, Any]:
        """Perform web search and return results"""
        try:
            search_url = f"https://www.google.com/search?q={query.replace(' ', '+')}"
            open_result = await self._open_url(search_url)
            
            return {
                'success': open_result.get('success', False),
                'message': f"Searching for '{query}' in your browser",
                'query': query,
                'url': search_url,
                'open_result': open_result
            }
            
        except Exception as e:
            return {
                'success': False,
                'message': f"Search failed: {str(e)}"
            }

    async def _gemini_query(self, command: str) -> Dict[str, Any]:
        """Use Gemini AI for general queries"""
        try:
            model = os.getenv("GEMINI_MODEL") or "gemini-2.5-flash"
            url = "https://generativelanguage.googleapis.com/v1beta/models/" + quote(model, safe="") + ":generateContent"
            payload = {"contents": [{"parts": [{"text": "Answer concisely: " + command}]}]}
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=20)) as session:
                async with session.post(url, headers={"x-goog-api-key": GEMINI_API_KEY}, json=payload) as response:
                    response.raise_for_status()
                    data = await response.json()
            answer = data["candidates"][0]["content"]["parts"][0]["text"]
            return {"success": True, "response": answer, "action_taken": "ai_query", "data": {"model": model}}
        except (aiohttp.ClientError, asyncio.TimeoutError, KeyError, IndexError, ValueError):
            return {"success": False, "response": "Gemini is unavailable.", "action_taken": "error"}

    async def _handle_information_with_scraping(self, processed_result: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Handle information requests with web scraping"""
        try:
            action = processed_result.get('action_taken', '')
            data = processed_result.get('data', {})
            
            if action == 'web_search':
                query = data.get('query', '')
                async with AdvancedWebScraper() as scraper:
                    search_results = await scraper.intelligent_search_and_scrape(query)
                    if search_results:
                        formatted_response = scraper.format_results_for_voice(search_results)
                        return {
                            'response': formatted_response,
                            'data': {'search_results': search_results}
                        }
            
            return None
            
        except Exception as e:
            return {
                'response': f"Web scraping failed: {str(e)}",
                'action_taken': 'scraping_error'
            }

# Initialize the voice assistant
assistant = VoiceAssistant()

@app.get("/")
async def root():
    return {"message": "AI Voice Assistant Backend is running!"}

@app.post("/api/process-command", response_model=CommandResponse)
async def process_command(request: CommandRequest):
    """Process voice commands with advanced NLP and AI features"""
    try:
        result = await assistant.process_command(
            request.command, 
            request.use_gemini,
            request.context, request.confirmation
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/ai-features/store-conversation")
async def store_conversation(request: ConversationRequest):
    """Store conversation for AI learning"""
    try:
        await assistant.ai_features.store_conversation(
            request.user_id,
            request.command,
            request.response,
            request.context
        )
        return {"success": True, "message": "Conversation stored successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/ai-features/suggestions/{user_id}")
async def get_suggestions(user_id: str):
    """Get proactive AI suggestions for user"""
    try:
        suggestions = await assistant.ai_features.generate_proactive_suggestions(user_id)
        return {"suggestions": suggestions}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/ai-features/analytics/{user_id}")
async def get_analytics(user_id: str):
    """Get usage analytics and insights"""
    try:
        analytics = await assistant.ai_features.analyze_usage_patterns(user_id)
        return analytics
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/ai-features/smart-home")
async def smart_home_control(request: dict):
    """Smart home integration endpoint"""
    try:
        command = request.get('command', '')
        result = await assistant.ai_features.smart_home_integration(command)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "system": assistant.system_info,
        "gemini_configured": bool(GEMINI_API_KEY),
        "features": {
            "advanced_nlp": True,
            "ai_features": True,
            "conversation_memory": True,
            "smart_suggestions": True,
            "usage_analytics": True,
            "smart_home_integration": True,
            "command_categories": [category.value for category in assistant.command_processor.nlp.command_patterns.keys()],
            "active_timers": len(assistant.command_processor.active_timers)
        }
    }

@app.post("/api/analyze-command")
async def analyze_command(request: CommandRequest):
    """Analyze command intent without executing"""
    try:
        intent = assistant.command_processor.analyze_command(request.command)
        return {
            "command": request.command,
            "category": intent.category.value,
            "action": intent.action,
            "entities": intent.entities,
            "confidence": intent.confidence
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8002)
