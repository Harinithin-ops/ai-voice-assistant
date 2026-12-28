import { createHash } from "node:crypto"
import { getApps, initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { NextResponse } from "next/server"

export const quotaMessage = "Groq quota or rate limit reached. Please try again later."

export async function authorizeGroq(request?: Request) {
  const token = request?.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1]
  const denied = () => NextResponse.json({ error: "Sign in again to use online AI." }, { status: 401 })
  if (!token) return denied()
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  const url = process.env.UPSTASH_REDIS_REST_URL
  const secret = process.env.UPSTASH_REDIS_REST_TOKEN
  const unavailable = () => NextResponse.json({ error: "Online AI access checks unavailable." }, { status: 503 })
  if (!projectId || !url || !secret || process.env.FIREBASE_AUTH_EMULATOR_HOST) return unavailable()

  let uid: string
  try {
    const app = getApps().find(a => a.name === "voiceai") ?? initializeApp({ projectId }, "voiceai")
    uid = (await getAuth(app).verifyIdToken(token)).uid
    if (!uid) return denied()
  } catch {
    return denied()
  }

  try {
    if (new URL(url).protocol !== "https:") return unavailable()
    const id = createHash("sha256").update(projectId + ":" + uid).digest("hex")
    const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n"
    const res = await fetch(url, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", script, "1", "voiceai:" + id])
    })
    if (!res.ok) return unavailable()
    const { result, error } = await res.json()
    if (error || !Number.isSafeInteger(result) || result < 1) return unavailable()
    if (result > 10) return NextResponse.json({ error: "Your online AI limit is 10 requests per minute. Try again in a minute." },
      { status: 429, headers: { "Retry-After": "60" } })
  } catch {
    return unavailable()
  }
}

export function groq(path: "chat/completions" | "audio/transcriptions", body: string | FormData) {
  const headers = new Headers({ Authorization: "Bearer " + process.env.GROQ_API_KEY })
  if (typeof body === "string") headers.set("Content-Type", "application/json")
  return fetch("https://api.groq.com/openai/v1/" + path, {
    method: "POST", headers, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000)
  })
}
