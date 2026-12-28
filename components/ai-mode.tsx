"use client"

import { createContext, useContext } from "react"
import { getFirebaseAuth } from "@/lib/firebase"

const AIMode = createContext({ hosted: false, online: false })
export const useAIMode = () => useContext(AIMode)

export async function aiHeaders(online: boolean): Promise<Record<string, string>> {
  if (!online) return {}
  const token = await getFirebaseAuth().currentUser?.getIdToken()
  return token ? { Authorization: "Bearer " + token } : {}
}

export const ModeProvider = AIMode.Provider
