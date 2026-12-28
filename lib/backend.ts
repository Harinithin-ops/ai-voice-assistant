import { hosted } from "./hosting"
export function backendFetch(path: string, options: RequestInit = {}) {
  if (hosted()) throw new Error("Local backend disabled")
  const token = process.env.BACKEND_TOKEN
  if (!token) throw new Error("Backend token missing")
  const base = new URL(process.env.BACKEND_URL || "http://127.0.0.1:8002")
  if (!["127.0.0.1", "localhost"].includes(base.hostname) || base.protocol !== "http:") {
    throw new Error("Expected a loopback backend")
  }
  const headers = new Headers(options.headers)
  headers.set("Authorization", "Bearer " + token)
  return fetch(new URL("/api/" + path, base), { ...options, headers, redirect: "error", cache: "no-store" })
}
