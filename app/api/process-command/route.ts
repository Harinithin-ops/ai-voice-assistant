import { hosted } from "@/lib/hosting"
import { backendFetch } from "@/lib/backend"
import { searchWeb } from "@/lib/web-search"
import { type NextRequest, NextResponse } from "next/server"

import { isQuestion } from "@/lib/question-summary"

async function checkBackendAvailability(): Promise<boolean> {
  try {
    const response = await backendFetch("health", {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(2000),
    })
    return response.ok
  } catch (error) {
    console.log("[v0] Python backend not available:", error)
    return false
  }
}

async function delegateToBackend(command: string, confirmation?: string): Promise<{ response: string; action: any; success: boolean }> {
  try {
    const response = await backendFetch("process-command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        command,
        confirmation,
        context: { source: "frontend" },
      }),
      signal: AbortSignal.timeout(10000),
    })

    if (!response.ok) {
      throw new Error(`Backend responded with status: ${response.status}`)
    }

    const result = await response.json()


    return {
      response: result.response || "Command processed by backend",
      action: result.action_taken === "confirm_power" ? { type: "confirm_power", ticket: result.data.ticket } : result.data ? { type: "system_command", data: result.data } : null,
      success: result.success || false,
    }
  } catch (error) {
    console.error("[v0] Backend delegation failed:", error)
    return {
      response: `Backend unavailable. ${error instanceof Error ? error.message : "Unknown error"}`,
      action: null,
      success: false,
    }
  }
}

function isSystemCommand(command: string): boolean {
  const lowerCommand = command.toLowerCase()

  // Treat ANY "open ..." request as a system command to delegate to Python backend
  // The backend is responsible for deciding whether to open a local application or a URL
  if (lowerCommand.startsWith("open ") || /^(?:mute|unmute)\b/.test(lowerCommand)) return true

  const systemOps = ["screenshot", "volume", "brightness", "timer", "reminder", "remind me", "turn off", "turn on", "sleep", "shutdown", "shut down", "restart", "lock"]
  if (systemOps.some((op) => lowerCommand.includes(op))) return true

  return false
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin")
    if (origin && origin !== (hosted() ? "https://" : "http://") + request.headers.get("host")) {
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 })
    }
    const body = await request.json().catch(() => null)
    const command = typeof body?.command === "string" ? body.command.trim() : ""
    if (!command) return NextResponse.json({ error: "Command required" }, { status: 400 })

    let response = ""
    let action = null
    const lowerCommand = command.toLowerCase()

    if (/^(hello|hey|hi)[!.?]*$/.test(lowerCommand)) {
      return NextResponse.json({ response: "Hello! How can I help?", source: "frontend" })
    }

    if (/^(?:(?:what(?: is|\x27s)?|tell me|show me) )?(?:the )?(?:latest )?(?:weather|news)\b/.test(lowerCommand)) {
      return NextResponse.json({ success: false, response: "Live weather and news are unsupported." })
    }
    const clock = /^(?:search for )?(?:what(?:['\u2019]s| is)|tell me|show me)?\s*(?:the )?(?:current |today's )?(time|date)(?: is it| today| now)?[?!.]*$/.exec(lowerCommand)
    if (clock) {
      const now = new Date()
      const value = clock[1] === "time" ? now.toLocaleTimeString("en-US") : now.toLocaleDateString("en-US", { dateStyle: "long" })
      return NextResponse.json({ response: "The " + clock[1] + " is " + value, success: true, source: "local" })
    }
    if (hosted() && /^(?:open|start|launch|run|lock|sleep|restart|shutdown|shut down|turn off|turn on|mute|unmute|volume)\b/.test(lowerCommand)) return localOnly()
    const arithmetic = /^(?:calculate|compute)\s|^what is\s+[-(\d.]/.test(lowerCommand)
    const power = /^(?:sleep|shutdown|shut down|restart|lock)(?: (?:the |my )?(?:computer|system|pc|laptop))?[.!?]*$/.test(lowerCommand)
    if (!power && !arithmetic && !/^(what|show).*\b(timers|reminders)\b/.test(lowerCommand) && isQuestion(command)) {
      const result = await searchWeb(command, request)
      if (!result.ok) return result
      const data = await result.json()
      return NextResponse.json({
        response: data.response, success: data.success,
        action: { type: "search_results", searchResults: data.searchResults },
        source: "web_search", searchQuery: command,
      })
    }
    if (arithmetic || isSystemCommand(command)) {
      if (hosted()) return localOnly()
      const backendAvailable = await checkBackendAvailability()

      if (backendAvailable) {
        console.log("[v0] Delegating to Python backend")
        const backendResult = await delegateToBackend(command, typeof body.confirmation === "string" ? body.confirmation : undefined)
        return NextResponse.json({
          response: backendResult.response,
          action: backendResult.action,
          source: "backend",
          backend_success: backendResult.success,
        })
      } else {
        console.log("[v0] Backend unavailable, using fallback")
        if (lowerCommand.startsWith("open ")) {
          const target = command.replace(/^[Oo]pen\s+/, "").trim()
          const cleanedTarget = target.toLowerCase().replace(/\s+/g, "")
          
          const appMap: Record<string, string> = {
            'youtube': 'https://www.youtube.com',
            'google': 'https://www.google.com',
            'facebook': 'https://www.facebook.com',
            'twitter': 'https://twitter.com',
            'x': 'https://twitter.com',
            'instagram': 'https://www.instagram.com',
            'linkedin': 'https://www.linkedin.com',
            'github': 'https://github.com',
            'netflix': 'https://www.netflix.com',
            'amazon': 'https://www.amazon.com',
            'whatsapp': 'https://web.whatsapp.com',
            'spotify': 'https://open.spotify.com',
            'maps': 'https://maps.google.com',
            'googlemaps': 'https://maps.google.com',
            'gmail': 'https://mail.google.com',
          }

          if (Object.hasOwn(appMap, cleanedTarget)) {
            response = "Opening " + target
            action = { type: "open_url", url: appMap[cleanedTarget] }
          } else response = "Start the desktop service to open registered applications."
        } else if (lowerCommand.includes("screenshot")) {
          response = "Python backend unavailable. Screenshot functionality requires the backend service to be running."
        } else if (lowerCommand.includes("volume")) {
          response = "Python backend unavailable. Volume control requires the backend service to be running."
        } else if (lowerCommand.includes("turn off") && lowerCommand.includes("screen")) {
          response = "Turning off the screen display."
          action = { type: "screen_power", direction: "off" }
        } else if (lowerCommand.includes("turn on") && lowerCommand.includes("screen")) {
          response = "Turning on the screen display."
          action = { type: "screen_power", direction: "on" }
        } else if (lowerCommand.includes("timer")) {
          response = "Timer unavailable. Start the desktop backend and try again."
        } else {
          response =
            "This command requires the Python backend to be running for local system integration."
        }

        return NextResponse.json({
          response,
          action,
          source: "frontend_fallback",
          success: Boolean(action),
          backend_available: false,
        })
      }
    } else if (lowerCommand.includes("joke")) {
      const jokes = [
        "Why don't scientists trust atoms? Because they make up everything!",
        "Why did the scarecrow win an award? He was outstanding in his field!",
        "Why don't eggs tell jokes? They'd crack each other up!",
      ]
      response = jokes[Math.floor(Math.random() * jokes.length)]
    } else {
      response = "Try asking a question, or say search for followed by a topic."
    }

    return NextResponse.json({ response, action, source: "frontend" })
  } catch (error) {
    console.error("Error processing command:", error)
    return NextResponse.json({ error: "Failed to process command" }, { status: 500 })
  }
}

function localOnly() {
  return NextResponse.json({ success: false, response: "This command is available in the local version only.", action: null })
}
