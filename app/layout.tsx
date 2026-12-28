import { ModeProvider } from "@/components/ai-mode"
import { hosted } from "@/lib/hosting"
export const dynamic = "force-dynamic"
import type React from "react"
import type { Metadata, Viewport } from "next"
import "@fontsource-variable/geist"
import "@fontsource-variable/manrope"
import "./font.css"
import "./globals.css"
import "./voice.css"
import SWRegister from "@/components/pwa/sw-register"

export const viewport: Viewport = {
  themeColor: "#102725",
}

export const metadata: Metadata = {
  title: "VoiceAI Pro | Your voice assistant",
  description:
    "Ask questions by voice or text, hear answers and explore their sources.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VoiceAI Pro",
  },
  icons: {
    icon: "/voice-icon.svg",
    apple: "/voice-192.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="antialiased dark" suppressHydrationWarning>
      <body className="font-sans bg-gray-950 text-white">
        <SWRegister />
        <ModeProvider value={{ hosted: hosted(), online: Boolean(process.env.GROQ_API_KEY) }}>{children}</ModeProvider>
      </body>
    </html>
  )
}
