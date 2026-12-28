"use client"

import { useEffect } from "react"
import { ArrowLeft } from "lucide-react"
import { Brand, VoiceArt } from "../voice-brand"
import { useAuth } from "./auth-context"
import { LoginForm } from "./login-form"

export function LoginPage({onBack, onSuccess}: {onBack?: () => void; onSuccess?: () => void}) {
  const {user, loading} = useAuth()
  useEffect(() => { if (user) onSuccess?.() }, [user, onSuccess])

  return <div className="public-page account">
    <header className="site-nav frame">
      <button onClick={onBack}><Brand/></button>
      <button className="back-link" onClick={onBack}><ArrowLeft size={17}/> Back to home</button>
    </header>
    <main className="account-grid frame">
      <aside aria-hidden="true"><VoiceArt/><p>Ask out loud.<br/>Listen at your pace.</p></aside>
      {loading || user ? <p role="status">Opening your assistant…</p> : <LoginForm onSuccess={onSuccess}/>}
    </main>
    <footer className="site-footer frame"><span>VoiceAI Pro</span><span>Sign-in powered by Firebase</span></footer>
  </div>
}
