"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { userHistoryService } from "@/lib/user-history";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  sessionId: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const auth = getFirebaseAuth();

  useEffect(() => onAuthStateChanged(auth, current => {
    setUser(current)
    setLoading(false)
  }), [auth])

  const uid = user?.uid
  useEffect(() => {
    setSessionId(null)
    document.documentElement.lang = "en-US"
    if (!uid) return
    let active = true
    userHistoryService.getSettings(uid).then(prefs => {
      if (active) document.documentElement.lang = prefs.language
    }).catch(console.error)
    const session = userHistoryService.startSession(uid)
    session.then(id => {
      if (active) setSessionId(id)
    }).catch(console.error)
    return () => {
      active = false
      session.then(id => userHistoryService.endSession(uid, id)).catch(console.error)
    }
  }, [uid])

  const signOut = () => auth.signOut()

  const value = {
    user,
    loading,
    sessionId,
    signOut
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
