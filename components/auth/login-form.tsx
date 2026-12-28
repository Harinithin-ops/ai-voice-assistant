"use client";

import { useState } from "react";
import { signInWithEmailAndPassword, signInWithPopup, createUserWithEmailAndPassword, updateProfile, GoogleAuthProvider } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase';
import { Eye, EyeOff, Loader2 } from "lucide-react";

interface LoginFormProps {
  onSuccess?: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("login");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const auth = getFirebaseAuth();
  const googleProvider = new GoogleAuthProvider();

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      setEmailError("Email is required");
      return false;
    }
    if (!emailRegex.test(email)) {
      setEmailError("Please enter a valid email address");
      return false;
    }
    setEmailError("");
    return true;
  };

  const validatePassword = (password: string, isSignUp: boolean = false) => {
    if (!password) {
      setPasswordError("Password is required");
      return false;
    }
    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      return false;
    }
    if (isSignUp && password.length < 8) {
      setPasswordError("Password should be at least 8 characters for better security");
      return false;
    }
    setPasswordError("");
    return true;
  };

  const handleEmailAuth = async (isSignUp: boolean) => {
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password, isSignUp);
    
    if (!isEmailValid || !isPasswordValid) {
      if (isSignUp) setError("Enter a valid email and a password of at least 8 characters.")
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName && userCredential.user) {
          await updateProfile(userCredential.user, { displayName });
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onSuccess?.();
    } catch (err: any) {
      let errorMessage = "Authentication failed";
      if (err.code === 'auth/user-not-found') {
        errorMessage = "No account found with this email";
      } else if (err.code === 'auth/wrong-password') {
        errorMessage = "Incorrect password";
      } else if (err.code === 'auth/email-already-in-use') {
        errorMessage = "An account with this email already exists";
      } else if (err.code === 'auth/weak-password') {
        errorMessage = "Password is too weak";
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError("");

    try {
      await signInWithPopup(auth, googleProvider);
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || "Google authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const signup = activeTab === "signup"
  const toggle = () => {
    setActiveTab(signup ? "login" : "signup")
    setPassword("")
    setConfirmPassword("")
    setShowPassword(false)
    setShowConfirmPassword(false)
    setEmailError("")
    setPasswordError("")
    setError("")
  }

  return <form className="account-form" onSubmit={event => {
    event.preventDefault()
    void handleEmailAuth(signup)
  }}>
    <h1>{signup ? "Create your account" : "Welcome back"}</h1>
    <p>{signup ? "Save your voice preferences in this browser." : "Sign in to open your voice assistant."}</p>
    <button type="button" className="provider" disabled={loading} onClick={handleGoogleAuth}>
      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M22.6 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.94a5.08 5.08 0 0 1-2.2 3.33v2.76h3.56c2.08-1.92 3.3-4.74 3.3-8.1Z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76a6.6 6.6 0 0 1-3.72 1.05c-2.87 0-5.3-1.94-6.17-4.55H2.15v2.84A11 11 0 0 0 12 23Z"/>
        <path fill="#FBBC05" d="M5.83 14.08a6.64 6.64 0 0 1 0-4.16V7.08H2.15a11 11 0 0 0 0 9.84Z"/>
        <path fill="#EA4335" d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.85 6.08l3.68 2.84A6.58 6.58 0 0 1 12 5.37Z"/>
      </svg>
      Continue with Google
    </button>
    <div className="divider">or use email</div>
    {signup && <label>Display name<input autoComplete="name" placeholder="Your name" value={displayName} onChange={e=>setDisplayName(e.target.value)} /></label>}
    <label>Email<input required type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>
    {emailError && <small role="alert">{emailError}</small>}
    <label htmlFor="password">Password</label>
    <div className="password-field">
      <input id="password" required autoComplete={signup ? "new-password" : "current-password"} type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={signup ? "At least 8 characters" : "Enter your password"}/>
      <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={()=>setShowPassword(!showPassword)}>{showPassword ? <EyeOff/> : <Eye/>}</button>
    </div>
    {passwordError && <small role="alert">{passwordError}</small>}
    {signup && <><label htmlFor="repeat">Confirm password</label>
      <div className="password-field">
        <input id="repeat" required autoComplete="new-password" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Repeat your password"/>
        <button type="button" aria-label={showConfirmPassword ? "Hide confirmation" : "Show confirmation"} onClick={()=>setShowConfirmPassword(!showConfirmPassword)}>{showConfirmPassword ? <EyeOff/> : <Eye/>}</button>
      </div></>}
    {error && <small role="alert">{error}</small>}
    <button className="ink-button" type="submit" disabled={loading}>{loading && <Loader2 className="animate-spin"/>}{signup ? "Create account" : "Sign in"}</button>
    <p className="switch-account">{signup ? "Already have an account?" : "New to VoiceAI Pro?"} <button disabled={loading} type="button" onClick={toggle}>{signup ? "Sign in" : "Create account"}</button></p>
  </form>
}
