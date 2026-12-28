import { type NextRequest } from "next/server"
import { searchWeb } from "@/lib/web-search"

export async function POST(request: NextRequest) {
  const data = await request.json().catch(() => null)
  return searchWeb(data?.query, request)
}
