import { useState, useEffect } from "react";
import {
  Mail,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { toast } from "sonner";
import { supabase } from "../../utils/supabase/client";
import { projectId } from "../../utils/supabase/info";
import mediBellBg from "figma:asset/ac09fca343d6e02068dbee2fe6e8ef8d369ae2fb.png";
import capsuleCharacter from "figma:asset/c0ce039c2f72ee63012affbff79ca0f7c59fb6af.png";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "../ui/input-otp";

interface LoginProps {
  onLogin: (email: string, name?: string) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    name: "",
    otp: "",
  });

  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isOtpSent && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isOtpSent, countdown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email) return;

    if (!isSignUp && formData.email !== "demo@medibell.com" && formData.email !== "user@gmail.com") {
      setIsLoading(true);
      try {
        const res = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/profile`, {
          headers: { "X-User-Id": formData.email }
        });
        const text = await res.text();
        let data: any = { items: [] };
        if (text) {
          try { data = JSON.parse(text); } catch (e) { }
        }

        const localProfile = localStorage.getItem(`profile-${formData.email}`);

        if (!localProfile && (!data.items || data.items.length === 0)) {
          toast.error("Invalid email or account not found. Please create a new account.");
          setIsLoading(false);
          return;
        }
      } catch (err) {
        // proceed if the fetch fails due to network
      }
    }

    try {
      setIsLoading(true);
      const { error } = await supabase.auth.signInWithOtp({
        email: formData.email,
        options: {
          shouldCreateUser: isSignUp,
          emailRedirectTo: window.location.origin,
          data: isSignUp ? { name: formData.name } : undefined,
        },
      });

      if (error) {
        if (!isSignUp) {
          toast.error("Invalid email or account not found. Please create a new account.");
        } else {
          toast.error(`Error: ${error.message}`);
        }
        setIsLoading(false);
        return;
      }

      if (isSignUp && !error) {
        // Create an initial profile flag in KV so they can log in later across devices
        try {
          await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/profile`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-User-Id": formData.email },
            body: JSON.stringify({ id: "profile-main", name: formData.name, email: formData.email, initiated: true })
          });
          localStorage.setItem(`profile-${formData.email}`, JSON.stringify({ name: formData.name, email: formData.email }));
        } catch (e) { }
      }

      setIsOtpSent(true);
      setCountdown(60);
      toast.success("OTP sent to your email!");
    } catch (err: any) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.otp || formData.otp.length < 6) {
      toast.error("Please enter a valid OTP");
      return;
    }

    try {
      setIsLoading(true);
      const { data, error } = await supabase.auth.verifyOtp({
        email: formData.email,
        token: formData.otp,
        type: "email",
      });

      if (error) {
        toast.error(`Invalid OTP: ${error.message}`);
        return;
      }

      if (data?.session) {
        const userName = formData.name || data.user?.user_metadata?.name || formData.email.split('@')[0];
        localStorage.setItem('medibell-user', formData.email);
        localStorage.setItem('medibell-user-name', userName);
        toast.success("Successfully logged in!");
        onLogin(formData.email, userName);
      }
    } catch (err: any) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        backgroundImage: `url(${mediBellBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-purple-900/40 via-violet-900/30 to-fuchsia-900/40 backdrop-blur-sm" />

      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-16">

        <div className="flex-shrink-0 animate-bounce-slow">
          <div className="relative w-64 h-64 lg:w-80 lg:h-80 flex items-center justify-center" style={{ perspective: "1200px" }}>
            <style>{`
              @keyframes spin-3d {
                from { transform: rotateY(0deg); }
                to { transform: rotateY(360deg); }
              }
              .animate-spin-3d {
                animation: spin-3d 6s linear infinite;
                transform-style: preserve-3d;
              }
            `}</style>
            <div className="w-56 h-56 lg:w-72 lg:h-72 animate-spin-3d rounded-full overflow-hidden flex items-center justify-center shadow-2xl relative bg-white/20 backdrop-blur-sm">
              <div className="absolute inset-0 rounded-full border-[8px] border-white/60 z-10 shadow-[inset_0_0_30px_rgba(139,92,246,0.3)]"></div>
              <img
                src={capsuleCharacter}
                alt="Medibell Mascot 3D"
                className="w-[200%] h-[200%] max-w-none object-cover"
                style={{ objectPosition: "center" }}
              />
            </div>
          </div>
        </div>

        <div className="w-full max-w-md">
          <div className="relative">
            <div className="bg-white/95 backdrop-blur-xl rounded-[60px] shadow-2xl border-4 border-white/50 p-8 lg:p-10">

              <div className="text-center mb-8">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <Sparkles className="w-8 h-8 text-violet-600" />
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 bg-clip-text text-transparent">
                    MediBELL
                  </h1>
                </div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">
                  {isOtpSent
                    ? "Check Your Email"
                    : isSignUp ? "Create Account" : "Welcome Back"}
                </h2>
                <p className="text-slate-600 text-sm mt-1">
                  {isOtpSent
                    ? `We sent an OTP code to ${formData.email}`
                    : isSignUp
                      ? "Join MediBELL and take better care of your health"
                      : "Never miss your medicines, all your medical data in one place!"}
                </p>
              </div>

              {!isOtpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-5">
                  {isSignUp && (
                    <div className="space-y-2">
                      <Label htmlFor="name" className="text-slate-700">Full Name</Label>
                      <Input
                        id="name"
                        type="text"
                        placeholder="Enter your full name"
                        value={formData.name}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                        className="h-12 bg-violet-50/50 border-2 border-violet-200 focus:border-violet-500 rounded-2xl"
                        required={isSignUp}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-slate-700">Email Address</Label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-4 w-5 h-5 text-violet-500" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="your@email.com"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }
                        className="h-12 pl-12 bg-violet-50/50 border-2 border-violet-200 focus:border-violet-500 rounded-2xl"
                        required
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:from-violet-700 hover:via-purple-700 hover:to-fuchsia-700 text-white font-semibold shadow-xl hover:shadow-2xl transition-all duration-300 rounded-2xl"
                  >
                    {isLoading ? "Sending..." : "Send OTP Code"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-6 flex flex-col items-center">
                  <div className="space-y-2 w-full flex flex-col items-center justify-center">
                    <Label className="text-slate-700 text-center block mb-2">Enter OTP Code</Label>
                    <InputOTP
                      maxLength={6}
                      value={formData.otp}
                      onChange={(value) => setFormData(prev => ({ ...prev, otp: value }))}
                    >
                      <InputOTPGroup>
                        <InputOTPSlot index={0} className="w-10 h-12 sm:w-12 sm:h-14 text-lg sm:text-xl border-violet-200" />
                        <InputOTPSlot index={1} className="w-10 h-12 sm:w-12 sm:h-14 text-lg sm:text-xl border-violet-200" />
                        <InputOTPSlot index={2} className="w-10 h-12 sm:w-12 sm:h-14 text-lg sm:text-xl border-violet-200" />
                      </InputOTPGroup>
                      <InputOTPSeparator />
                      <InputOTPGroup>
                        <InputOTPSlot index={3} className="w-10 h-12 sm:w-12 sm:h-14 text-lg sm:text-xl border-violet-200" />
                        <InputOTPSlot index={4} className="w-10 h-12 sm:w-12 sm:h-14 text-lg sm:text-xl border-violet-200" />
                        <InputOTPSlot index={5} className="w-10 h-12 sm:w-12 sm:h-14 text-lg sm:text-xl border-violet-200" />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading || formData.otp.length < 6}
                    className="w-full h-12 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:from-violet-700 hover:via-purple-700 hover:to-fuchsia-700 text-white font-semibold shadow-xl hover:shadow-2xl transition-all duration-300 rounded-2xl"
                  >
                    {isLoading ? "Verifying..." : "Verify & Sign In"}
                    {!isLoading && <ArrowRight className="w-5 h-5 ml-2" />}
                  </Button>

                  <button
                    type="button"
                    onClick={() => {
                      if (countdown > 0) return;
                      setIsOtpSent(false);
                      setFormData(prev => ({ ...prev, otp: "" }));
                    }}
                    disabled={countdown > 0}
                    className={`text-sm font-medium ${countdown > 0 ? "text-slate-400" : "text-violet-600 hover:text-violet-800"}`}
                  >
                    {countdown > 0 ? `Resend code in ${countdown}s` : "Didn't receive code? Try again"}
                  </button>
                </form>
              )}

              {!isOtpSent && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="text-sm text-violet-600 hover:text-violet-800 font-medium transition-colors"
                  >
                    {isSignUp
                      ? "Already have an account? Sign in"
                      : "Don't have an account? Sign up"}
                  </button>
                </div>
              )}

              {!isOtpSent && (
                <div className="mt-6">
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-300" />
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-4 bg-white text-slate-500">Or continue with</span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    <Button
                      type="button"
                      className="w-full h-12 bg-white hover:bg-gray-50 text-gray-700 font-semibold shadow-lg border-2 border-gray-200 hover:border-gray-300 rounded-2xl"
                      onClick={() => {
                        localStorage.setItem('medibell-user-name', 'Google User');
                        onLogin("user@gmail.com", "Google User");
                      }}
                    >
                      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                      Sign in with Google
                    </Button>

                    <Button
                      type="button"
                      className="w-full h-12 bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600 text-white font-semibold shadow-lg rounded-2xl"
                      onClick={() => {
                        localStorage.setItem('medibell-user-name', 'Demo User');
                        onLogin("demo@medibell.com", "Demo User");
                      }}
                    >
                      <Sparkles className="w-5 h-5 mr-2" />
                      Quick Demo
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm text-white/90 drop-shadow-lg flex items-center justify-center gap-2">
              <ShieldCheck className="w-5 h-5 flex-shrink-0" />
              <span>Your true health companion - secure and easy login</span>
            </p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bounce-slow {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-20px);
          }
        }
        .animate-bounce-slow {
          animation: bounce-slow 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
