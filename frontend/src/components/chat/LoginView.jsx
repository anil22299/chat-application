import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const STEP = { CHOICE: "choice", LOGIN: "login", SIGNUP: "signup" };

export function LoginView({
  error,
  loading = false,
  onConnect,
  onLogin,
  onSignUp,
  onKeyDown,
}) {
  const [step, setStep] = useState(STEP.CHOICE);

  // Login form
  const [loginCountryCode, setLoginCountryCode] = useState("+1");
  const [loginPhone, setLoginPhone] = useState("");

  // Sign up form (chat_users fields)
  const [signupCountryCode, setSignupCountryCode] = useState("+1");
  const [signupPhone, setSignupPhone] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [about, setAbout] = useState("");

  function handleLoginSubmit(e) {
    e?.preventDefault();
    const country_code = loginCountryCode.trim();
    const phone_number = loginPhone.trim();
    if (!phone_number) return;
    if (onLogin) {
      onLogin({ country_code, phone_number });
    } else {
      onConnect?.();
    }
  }

  function handleSignUpSubmit(e) {
    e?.preventDefault();
    const country_code = signupCountryCode.trim();
    const phone_number = signupPhone.trim();
    const display_name = displayName.trim();
    if (!phone_number || !display_name) return;
    if (onSignUp) {
      onSignUp({ country_code, phone_number, display_name, about: about.trim() || undefined });
    } else {
      onConnect?.();
    }
  }

  function backToChoice() {
    setStep(STEP.CHOICE);
    setLoginCountryCode("+1");
    setLoginPhone("");
    setSignupCountryCode("+1");
    setSignupPhone("");
    setDisplayName("");
    setAbout("");
  }

  return (
    <div className="min-h-screen flex items-center justify-center font-sans relative overflow-hidden bg-[#080c14]">
      {/* Grid background */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      {/* Glow blobs */}
      {["#4ade80", "#60a5fa", "#c084fc"].map((col, i) => (
        <div
          key={i}
          className="absolute w-[300px] h-[300px] rounded-full opacity-[0.04] blur-[80px]"
          style={{
            background: col,
            top: `${20 + i * 30}%`,
            left: `${10 + i * 30}%`,
            animation: `float ${4 + i}s ease-in-out infinite`,
            animationDelay: `${i * 0.7}s`,
          }}
        />
      ))}

      <Card className="relative z-10 w-[380px] max-w-[90vw] border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="text-4xl mb-2">⚡</div>
          <CardTitle className="text-2xl text-slate-100">SocketMesh</CardTitle>
          <CardDescription className="text-slate-500 font-mono">
            Real-time group chat · WebSocket
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-500/15 px-3 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {step === STEP.CHOICE && (
            <>
              <div className="flex flex-col gap-2">
                <Button
                  variant="default"
                  onClick={() => setStep(STEP.LOGIN)}
                  className="w-full"
                  size="lg"
                >
                  Log in
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setStep(STEP.SIGNUP)}
                  className="w-full border-white/20 text-slate-200 hover:bg-white/10"
                  size="lg"
                >
                  Sign up
                </Button>
              </div>
            </>
          )}

          {step === STEP.LOGIN && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <button
                type="button"
                onClick={backToChoice}
                className="text-xs text-slate-500 hover:text-slate-300 mb-2 block"
              >
                ← Back
              </button>
              <div className="space-y-2">
                <Label htmlFor="login-country">Country code</Label>
                <Input
                  id="login-country"
                  value={loginCountryCode}
                  onChange={(e) => setLoginCountryCode(e.target.value)}
                  placeholder="+1"
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-phone">Mobile number</Label>
                <Input
                  id="login-phone"
                  type="tel"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="e.g. 9876543210"
                  className="font-mono"
                />
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={!loginPhone.trim() || loading}>
                {loading ? "Logging in…" : "Log in →"}
              </Button>
            </form>
          )}

          {step === STEP.SIGNUP && (
            <form onSubmit={handleSignUpSubmit} className="space-y-4">
              <button
                type="button"
                onClick={backToChoice}
                className="text-xs text-slate-500 hover:text-slate-300 mb-2 block"
              >
                ← Back
              </button>
              <div className="grid grid-cols-[80px_1fr] gap-2">
                <div className="space-y-2">
                  <Label htmlFor="signup-country">Country</Label>
                  <Input
                    id="signup-country"
                    value={signupCountryCode}
                    onChange={(e) => setSignupCountryCode(e.target.value)}
                    placeholder="+1"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-phone">Mobile number</Label>
                  <Input
                    id="signup-phone"
                    type="tel"
                    value={signupPhone}
                    onChange={(e) => setSignupPhone(e.target.value)}
                    placeholder="9876543210"
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="display-name">Display name</Label>
                <Input
                  id="display-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="e.g. Rama"
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="about">About (optional)</Label>
                <textarea
                  id="about"
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  rows={2}
                  placeholder="A short bio..."
                  className={cn(
                    "flex w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 placeholder:text-slate-500",
                    "focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 font-mono resize-none"
                  )}
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={!signupPhone.trim() || !displayName.trim() || loading}
              >
                {loading ? "Signing up…" : "Sign up →"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
