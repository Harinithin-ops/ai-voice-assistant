import { ModeProvider } from "@/components/ai-mode"
import { hosted } from "@/lib/hosting"
export const dynamic = "force-dynamic"
import type React from "react"
import type { Metadata, Viewport } from "next"
import "@fontsource-variable/geist"
import "@fontsource-variable/manrope"
import "./globals.css"
import SWRegister from "@/components/pwa/sw-register"

export const viewport: Viewport = {
  themeColor: "#0ea5e9",
}

export const metadata: Metadata = {
  title: "VoiceAI Pro - The Future of Voice Interaction",
  description:
    "Experience the next generation of AI-powered voice assistance with advanced speech recognition, intelligent web integration, and accessibility-first design.",
  generator: "v0.app",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VoiceAI Pro",
  },
  icons: {
    icon: "/placeholder-logo.png",
    apple: "/placeholder-logo.png",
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
