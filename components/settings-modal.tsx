"use client"

import { defaults, userHistoryService } from "@/lib/user-history"
import { updateProfile, sendPasswordResetEmail } from "firebase/auth"
import { getFirebaseAuth } from "@/lib/firebase"
import { HistoryPanel } from "@/components/user-history/history-panel"
import { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, User, Mail, Shield, Settings as SettingsIcon, Save, Key } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/components/auth/auth-context"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"

export type SettingsTab = "profile" | "email" | "privacy" | "app"

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
  defaultTab?: SettingsTab
}

export function SettingsModal({ isOpen, onClose, defaultTab = "profile" }: SettingsModalProps) {
  const { user } = useAuth()
  if (!isOpen || !user) return null
  return <SettingsEditor key={user.uid} user={user} defaultTab={defaultTab} onClose={onClose} />
}

function SettingsEditor({ user, defaultTab, onClose }: {
  user: import("firebase/auth").User
  defaultTab: SettingsTab
  onClose: () => void
}) {
  const [activeTab, setActiveTab] = useState(defaultTab)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState("")
  const [name, setName] = useState(user.displayName || "")
  const [prefs, setPrefs] = useState(defaults)
  useEffect(() => {
    userHistoryService.getSettings(user.uid).then(value => {
      setPrefs(value)
      setReady(true)
    }).catch(() => setMessage("Could not load settings. Allow browser storage and reopen settings."))
  }, [user.uid])

  const handleSave = async () => {
    setSaving(true)
    setMessage("")
    try {
      if (name.trim() !== (user.displayName || "")) {
        await updateProfile(user, { displayName: name.trim() || null })
      }
      await userHistoryService.saveSettings(user.uid, prefs)
      document.documentElement.lang = prefs.language
      onClose()
    } catch {
      setMessage("Could not save all changes. Check your connection and browser storage, then retry.")
    } finally {
      setSaving(false)
    }
  }

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => !saving && onClose()}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="relative w-full max-w-4xl h-[85vh] max-h-[800px] z-10 p-4"
      >
        <Card className="w-full h-full overflow-hidden border-gray-700/50 shadow-2xl bg-gray-950/90 backdrop-blur-xl flex flex-col rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-800 bg-gray-900/50">
            <div>
              <h2 className="text-2xl font-bold text-white bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">Account Settings</h2>
              <p className="text-gray-400 text-sm mt-1">Preferences stay in this browser. Email and analytics choices are stored only.</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => !saving && onClose()} className="rounded-full hover:bg-gray-800 text-gray-400 hover:text-white">
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
            <Tabs inert={saving}
              value={activeTab} 
              onValueChange={(val) => setActiveTab(val as SettingsTab)}
              className="flex flex-col md:flex-row w-full h-full"
            >
              {/* Sidebar */}
              <div className="md:w-64 border-r border-gray-800 bg-gray-900/30 p-4 overflow-y-auto">
                <TabsList className="flex md:flex-col flex-row w-full h-auto bg-transparent p-0 gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
                  <TabsTrigger 
                    value="profile" 
                    className="w-full justify-start gap-3 p-3 data-[state=active]:bg-indigo-500/20 data-[state=active]:text-indigo-300 data-[state=active]:border-indigo-500/50 border border-transparent rounded-xl transition-all"
                  >
                    <User className="w-4 h-4" />
                    Profile Settings
                  </TabsTrigger>
                  <TabsTrigger 
                    value="email" 
                    className="w-full justify-start gap-3 p-3 data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-300 data-[state=active]:border-blue-500/50 border border-transparent rounded-xl transition-all"
                  >
                    <Mail className="w-4 h-4" />
                    Email Preferences
                  </TabsTrigger>
                  <TabsTrigger 
                    value="privacy" 
                    className="w-full justify-start gap-3 p-3 data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-300 data-[state=active]:border-emerald-500/50 border border-transparent rounded-xl transition-all"
                  >
                    <Shield className="w-4 h-4" />
                    Privacy & Security
                  </TabsTrigger>
                  <TabsTrigger 
                    value="app" 
                    className="w-full justify-start gap-3 p-3 data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300 data-[state=active]:border-purple-500/50 border border-transparent rounded-xl transition-all"
                  >
                    <SettingsIcon className="w-4 h-4" />
                    App Settings
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Content Area */}
              <div className="flex-1 overflow-y-auto p-6 bg-gray-900/10">
                {/* PROFILE TAB */}
                <TabsContent value="profile" className="mt-0 h-full animate-in fade-in slide-in-from-right-4 duration-300 outline-none">
                  <div className="max-w-2xl mx-auto space-y-8 pb-8">
                    <div>
                      <h3 className="text-xl font-semibold text-white mb-6">Profile Information</h3>
                      
                      <div className="flex items-center gap-6 mb-8">
                        <Avatar className="h-24 w-24 ring-4 ring-indigo-500/30">
                          <AvatarImage src={user?.photoURL || ''} />
                          <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-600 text-2xl font-bold text-white">
                            {user?.displayName ? getInitials(user.displayName) : user?.email?.[0].toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>

                      </div>

                      <div className="space-y-4">
                        <div className="grid gap-2">
                          <Label htmlFor="displayName" className="text-gray-300">Display Name</Label>
                          <Input id="displayName" value={name} onChange={e => setName(e.target.value)} className="bg-gray-800/50 border-gray-700 text-white focus-visible:ring-indigo-500" />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="email" className="text-gray-300">Email Address</Label>
                          <Input id="email" defaultValue={user?.email || ''} disabled className="bg-gray-900/50 border-gray-800 text-gray-400 opacity-70" />
                          <p className="text-xs text-gray-500">Your email address is managed by your authentication provider.</p>
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="bio" className="text-gray-300">Bio</Label>
                          <textarea id="bio" value={prefs.bio} disabled={!ready} onChange={e => setPrefs({...prefs, bio: e.target.value})} rows={3} placeholder="Tell us a little about yourself" className="w-full rounded-md bg-gray-800/50 border border-gray-700 text-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* EMAIL TAB */}
                <TabsContent value="email" className="mt-0 h-full animate-in fade-in slide-in-from-right-4 duration-300 outline-none">
                  <div className="max-w-2xl mx-auto space-y-8 pb-8">
                    <div>
                      <h3 className="text-xl font-semibold text-white mb-6">Email Preferences</h3>
                      <p className="text-gray-400 text-sm mb-6">Manage what types of emails you receive from VoiceAI.</p>
                      
                      <div className="space-y-6">
                        <div className="flex items-center justify-between p-4 rounded-xl border border-gray-800 bg-gray-800/20 hover:bg-gray-800/40 transition-colors">
                          <div className="space-y-0.5">
                            <Label className="text-base text-white">Product Updates</Label>
                            <p className="text-sm text-gray-400">Receive emails about new features and updates.</p>
                          </div>
                          <Switch disabled={!ready} checked={prefs.updates} onCheckedChange={value => setPrefs({...prefs, updates: value})} className="data-[state=checked]:bg-blue-500" />
                        </div>
                        
                        <div className="flex items-center justify-between p-4 rounded-xl border border-gray-800 bg-gray-800/20 hover:bg-gray-800/40 transition-colors">
                          <div className="space-y-0.5">
                            <Label className="text-base text-white">Security Alerts</Label>
                            <p className="text-sm text-gray-400">Important notifications about your account security.</p>
                          </div>
                          <Switch defaultChecked disabled className="data-[state=checked]:bg-blue-500 opacity-50" />
                        </div>

                        <div className="flex items-center justify-between p-4 rounded-xl border border-gray-800 bg-gray-800/20 hover:bg-gray-800/40 transition-colors">
                          <div className="space-y-0.5">
                            <Label className="text-base text-white">Marketing & Offers</Label>
                            <p className="text-sm text-gray-400">Occasional promotional emails and exclusive offers.</p>
                          </div>
                          <Switch disabled={!ready} checked={prefs.marketing} onCheckedChange={value => setPrefs({...prefs, marketing: value})} className="data-[state=checked]:bg-blue-500" />
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* PRIVACY TAB */}
                <TabsContent value="privacy" className="mt-0 h-full animate-in fade-in slide-in-from-right-4 duration-300 outline-none">
                  <div className="max-w-2xl mx-auto space-y-8 pb-8">
                    <div>
                      <h3 className="text-xl font-semibold text-white mb-6">Privacy & Security</h3>
                      <p className="mb-4 text-sm text-gray-300">Search sends questions to Wikipedia. Online AI sends questions, excerpts and Whisper audio to Groq. Browser speech may use your browser provider. Local faster-whisper processes recordings on this PC.</p>
                      
                      <div className="space-y-6">
                        <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
                          <div className="flex items-center gap-3 mb-2">
                            <Key className="w-5 h-5 text-emerald-400" />
                            <h4 className="font-medium text-emerald-300">Password & Authentication</h4>
                          </div>
                          <p className="text-sm text-gray-400 mb-4">Request a password reset link by email.</p>
                          <Button disabled={!user.email} onClick={() => sendPasswordResetEmail(getFirebaseAuth(), user.email!).then(() => setMessage("Check your email for reset instructions.")).catch(() => setMessage("Unable to request a reset email."))} variant="outline" className="bg-gray-800/50 border-gray-700 hover:bg-gray-700 text-white">Send reset email</Button>
                        </div>

                        <div className="space-y-4">
                          <h4 className="text-sm font-medium text-gray-300 uppercase tracking-wider">Data Privacy</h4>
                          <HistoryPanel />
                          
                          <div className="flex items-center justify-between p-4 rounded-xl border border-gray-800 bg-gray-800/20 hover:bg-gray-800/40 transition-colors">
                            <div className="space-y-0.5 flex-1 pr-4">
                              <Label className="text-base text-white">Analytics Sharing</Label>
                              <p className="text-sm text-gray-400">Help us improve by sharing anonymous usage data.</p>
                            </div>
                            <Switch disabled={!ready} checked={prefs.analytics} onCheckedChange={value => setPrefs({...prefs, analytics: value})} className="data-[state=checked]:bg-emerald-500" />
                          </div>

                          <div className="flex items-center justify-between p-4 rounded-xl border border-gray-800 bg-gray-800/20 hover:bg-gray-800/40 transition-colors">
                            <div className="space-y-0.5 flex-1 pr-4">
                              <Label className="text-base text-white">Save command history</Label>
                              <p className="text-sm text-gray-400">Store future commands in this browser. Turning this off keeps existing entries.</p>
                            </div>
                            <Switch disabled={!ready} checked={prefs.history} onCheckedChange={value => setPrefs({...prefs, history: value})} className="data-[state=checked]:bg-emerald-500" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* APP TAB */}
                <TabsContent value="app" className="mt-0 h-full animate-in fade-in slide-in-from-right-4 duration-300 outline-none">
                  <div className="max-w-2xl mx-auto space-y-8 pb-8">
                    <div>
                      <h3 className="text-xl font-semibold text-white mb-6">App Settings</h3>
                      
                      <div className="space-y-6">
                        <div className="space-y-4">
                          <h4 className="text-sm font-medium text-gray-300 uppercase tracking-wider">Localization</h4>
                          <div className="grid gap-2">
                            <Label className="text-gray-300">Language</Label>
                            <select disabled={!ready} value={prefs.language} onChange={e => setPrefs({...prefs, language: e.target.value})} className="w-full rounded-md bg-gray-800/50 border border-gray-700 text-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none">
                              <option value="en-US">English (US)</option>
                              <option value="en-GB">English (UK)</option>
                              <option value="es-ES">Spanish</option>
                              <option value="fr-FR">French</option>
                              <option value="de-DE">German</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </div>
            </Tabs>
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-gray-800 bg-gray-900/80 flex justify-end gap-3 rounded-b-2xl">
            <span role="status" className="mr-auto text-sm text-white">{message}</span>
            <Button variant="ghost" onClick={() => !saving && onClose()} className="text-gray-400 hover:text-white hover:bg-gray-800">
              Cancel
            </Button>
            <Button 
              onClick={handleSave} 
              disabled={saving || !ready}
              className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white min-w-[120px] shadow-lg shadow-indigo-500/25"
            >
              {saving ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Save className="w-4 h-4" />
                  Save Changes
                </div>
              )}
            </Button>
          </div>
        </Card>
      </motion.div>
    </div>
  )
}
