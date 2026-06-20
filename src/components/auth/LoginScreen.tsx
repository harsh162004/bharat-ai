"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import ParticlesBackground from "./ParticlesBackground";
import { GitBranch, UserRound, KeyRound, Sparkles, Smartphone, Hand, Clock, Brain, BookOpen, ChevronRight, ShieldCheck, Zap, Globe, X } from "lucide-react";
import { Target, FileText, Mic } from "lucide-react";
// ─── Toast Popup Component ────────────────────────────────────────────────────
function Toast({
  type,
  message,
  onClose,
}: {
  type: "success" | "error" | "info";
  message: string;
  onClose: () => void;
}) {
  const colors = {
    success: {
      bg: "bg-green-500/10",
      border: "border-green-500/30",
      text: "text-green-400",
      icon: "✅",
      bar: "bg-green-500",
    },
    error: {
      bg: "bg-red-500/10",
      border: "border-red-500/30",
      text: "text-red-400",
      icon: "❌",
      bar: "bg-red-500",
    },
    info: {
      bg: "bg-orange-500/10",
      border: "border-orange-500/30",
      text: "text-orange-400",
      icon: "📧",
      bar: "bg-orange-500",
    },
  };
  const c = colors[type];

  return (
    <motion.div
      initial={{ opacity: 0, y: -30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-md px-5 py-4 rounded-2xl border ${c.bg} ${c.border} backdrop-blur-xl shadow-2xl`}
    >
      {/* Top progress bar */}
      <motion.div
        initial={{ width: "100%" }}
        animate={{ width: "0%" }}
        transition={{ duration: 4, ease: "linear" }}
        className={`absolute top-0 left-0 h-[3px] rounded-t-2xl ${c.bar}`}
        onAnimationComplete={onClose}
      />
      <div className="flex items-start gap-3">
        <span className="text-xl mt-0.5">{c.icon}</span>
        <div className="flex-1">
          <p className={`text-sm font-semibold ${c.text}`}>
            {type === "success" ? "Success" : type === "error" ? "Error" : "Email Sent"}
          </p>
          <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{message}</p>
        </div>
        <button onClick={onClose} className="text-zinc-500 hover:text-white transition text-lg leading-none">
          ×
        </button>
      </div>
    </motion.div>
  );
}
// ─── Suppress Firebase popup-closed-by-user console error ────────────────────
if (typeof window !== "undefined") {
  const orig = console.error;
  console.error = (...args) => {
    const msg = args[0];
    if (
      (typeof msg === "string" && msg.includes("popup-closed-by-user")) ||
      (msg instanceof Error && msg.message?.includes("popup-closed-by-user")) ||
      (typeof msg === "object" && msg?.code === "auth/popup-closed-by-user")
    ) return;
    orig(...args);
  };
}
// ─── Main LoginScreen ─────────────────────────────────────────────────────────
export default function LoginScreen() {
 const {
  loginWithGoogle,
  loginWithGithub,
  loginAnonymously,
  loginWithEmail,
  registerWithEmail,
  resetPassword,
  sendOTP,
  verifyOTP,
  isLoggingIn,
} = useAuth();

  const [activeTab, setActiveTab] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [regError, setRegError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
const [phoneNumber, setPhoneNumber] = useState("");
const [otp, setOtp] = useState("");
const [otpSent, setOtpSent] = useState(false);
const [showPhoneModal, setShowPhoneModal] = useState(false);
const [showGuestModal, setShowGuestModal] = useState(false);
const [guestTermsAccepted, setGuestTermsAccepted] = useState(false);
  // Toast state
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  const showToast = (type: "success" | "error" | "info", message: string) => {
  console.log("TOAST FIRED:", type, message);
  setToast({ type, message });
};

  const handleForgotPassword = async () => {
  if (!email) {
    showToast("error", "Please enter your registered email address first.");
    return;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    showToast("error", "Please enter a valid email address.");
    return;
  }

  setIsSendingReset(true);
  try {
    await resetPassword(email);
 
    showToast("info", `Password reset email sent to ${email}. Please check your inbox.`);
  } catch (err) {
    showToast("error", "Failed to send reset email. Please try again.");
  } finally {
    setIsSendingReset(false);
  }
};

  return (
    <div className="min-h-screen bg-[#080808] text-white flex relative overflow-hidden">

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <Toast
            type={toast.type}
            message={toast.message}
            onClose={() => setToast(null)}
          />
        )}
      </AnimatePresence>
      
{/* Guest Terms Modal */}
      <AnimatePresence>
        {showGuestModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9998] flex items-center justify-center px-6"
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="relative w-full max-w-sm rounded-3xl bg-[#111] border border-white/10 backdrop-blur-3xl shadow-2xl overflow-hidden"
            >
              <div className="flex items-center gap-3 px-6 pt-6 pb-4 border-b border-white/[0.08]">
                <div className="relative">
                  <div className="absolute inset-0 rounded-xl bg-orange-500/20 blur-md" />
                  <Image src="/logo.png" alt="Bharat AI" width={36} height={36} className="relative z-10" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Bharat AI</h3>
                  <p className="text-xs text-zinc-500">Guest Access Agreement</p>
                </div>
                <button
                  onClick={() => { setShowGuestModal(false); setGuestTermsAccepted(false); }}
                  className="ml-auto w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 py-4 max-h-[340px] overflow-y-auto space-y-4">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-500/20">
                  <span className="text-orange-400 text-lg">⚠️</span>
                  <p className="text-xs text-orange-300 font-semibold">Guest Mode — Limited Access</p>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  You are about to access <span className="text-orange-400 font-semibold">Bharat AI</span> as a <span className="text-white font-semibold">Guest User</span>. Please read and accept the following terms before proceeding.
                </p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <ShieldCheck className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-white">Respectful Conduct</p>
                      <p className="text-xs text-zinc-500 mt-0.5">You agree to use Bharat AI in a respectful and responsible manner at all times.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <X className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-white">Prohibited Content</p>
                      <p className="text-xs text-zinc-500 mt-0.5">Generating abusive, hateful, violent, or any sensitive/illegal content is strictly prohibited.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <Zap className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-white">Limited Features</p>
                      <p className="text-xs text-zinc-500 mt-0.5">Guest accounts have restricted access. Sign up for full features and chat history.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <Globe className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-white">Strict Actions</p>
                      <p className="text-xs text-zinc-500 mt-0.5">Violation of these terms may result in immediate account suspension and legal action as per applicable laws.</p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
By accepting, you confirm that you have read, understood, and agree to Bharat AI&apos;s Terms of Service and Privacy Policy. This agreement is effective immediately upon clicking &quot;Accept &amp; Continue&quot;.
                </p>
              </div>

              <div className="px-6 pb-6 pt-4 border-t border-white/[0.08] space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <div
                    onClick={() => setGuestTermsAccepted(!guestTermsAccepted)}
                    className={`mt-0.5 w-4 h-4 rounded flex-shrink-0 border flex items-center justify-center transition-all ${guestTermsAccepted ? "bg-orange-500 border-orange-500" : "border-white/20 bg-white/5"}`}
                  >
                    {guestTermsAccepted && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">I have read and agree to the <span className="text-orange-400 underline">Terms of Service</span> and <span className="text-orange-400 underline">Privacy Policy</span> of Bharat AI.</p>
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setShowGuestModal(false); setGuestTermsAccepted(false); }}
                    className="flex-1 py-2.5 rounded-2xl bg-white/[0.05] border border-white/10 hover:bg-white/[0.08] font-semibold text-sm transition-all duration-300 text-zinc-400"
                  >
                    Reject
                  </button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={!guestTermsAccepted}
                    onClick={async () => {
                      try {
                        await loginAnonymously();
                        setShowGuestModal(false);
                        showToast("success", "Continuing as Guest");
                      } catch {
                        showToast("error", "Guest login failed.");
                      }
                    }}
                    className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold text-sm transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Accept & Continue
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phone Coming Soon Modal */}
      <AnimatePresence>
        {showPhoneModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9998] flex items-center justify-center px-6"
            onClick={() => setShowPhoneModal(false)}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm p-6 rounded-3xl bg-[#111] border border-white/10 backdrop-blur-3xl shadow-2xl"
            >
              <button
                onClick={() => setShowPhoneModal(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex flex-col items-center text-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                  <Smartphone className="w-8 h-8 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Coming Soon 🚀</h3>
                  <p className="text-zinc-500 text-sm mt-1">Secure OTP authentication will be available soon</p>
                </div>
                <div className="w-full p-4 rounded-2xl bg-blue-500/5 border border-blue-500/15 space-y-2 text-left">
                  <div className="flex items-center gap-3 text-sm text-zinc-400">
                    <ShieldCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    <span>OTP via SMS verification</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-zinc-400">
                    <Zap className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    <span>Fast & secure login</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-zinc-400">
                    <Globe className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    <span>All Indian numbers supported</span>
                  </div>
                </div>
                <button
                  onClick={() => setShowPhoneModal(false)}
                  className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 font-semibold text-sm transition-all duration-300"
                >
                  Got it!
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    <div className="absolute inset-0 z-0">
        <ParticlesBackground />
      </div>
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.4, 0.2] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-0 pointer-events-none"
      >
        <div className="absolute top-0 left-0 h-[600px] w-[600px] rounded-full bg-orange-500/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[600px] w-[600px] rounded-full bg-green-500/10 blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/5 blur-[100px]" />
      </motion.div>

      <div
        className="absolute inset-0 z-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 flex-col justify-center px-24 relative z-10">
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="flex flex-col"
        >
          <motion.div
            animate={{ y: [0, -12, 0], rotate: [0, 1.5, -1.5, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
           className="mb-3 mt-4 w-fit"
          >
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-orange-500/20 blur-xl" />
              <Image src="/logo.png" alt="Bharat AI" width={120} height={120} priority className="relative z-10" />
            </div>
          </motion.div>

      <h1 className="text-7xl font-black tracking-tight leading-none mt-2 flex items-end gap-3">
<span className="bharat-ai-shimmer bg-gradient-to-r from-orange-400 via-orange-100 to-green-400 bg-clip-text text-transparent">
  Bharat AI
</span>

  
 <span className="mb-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/40 text-orange-300 text-xs font-bold tracking-wide shadow-sm shadow-orange-500/20">
  ✦ v1.0
</span>
</h1>



          <div className="mt-4 flex items-center gap-2">
            <div className="h-px w-8 bg-gradient-to-r from-orange-400 to-transparent" />
            <p className="text-zinc-400 text-sm tracking-widest uppercase">
              India&apos;s Intelligent Research Platform
            </p>
          </div>
        </motion.div>

       {/* Feature cards */}
<div className="mt-8 grid grid-cols-2 gap-3 relative z-10">
  {[
    { icon: <Target className="w-5 h-5 text-orange-400" />, title: "Exam Ready AI", desc: "Smart prep for every exam" },
   { icon: <span className="text-lg">🏆</span>, title: "Challenge Mode", desc: "Quiz + XP + Timer" },
    { icon: <Mic className="w-5 h-5 text-green-400" />, title: "Voice Assistant", desc: "Hands-free AI interaction" },
    { icon: <Brain className="w-5 h-5 text-purple-400" />, title: "Learning Hub", desc: "Academic-grade AI answers" },
    { icon: <Sparkles className="w-5 h-5 text-yellow-400" />, title: "Viva Mode", desc: "Practice Q&A sessions" },
    { icon: <BookOpen className="w-5 h-5 text-cyan-400" />, title: "Research Assistant", desc: "AI citations & insights" },
          ].map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.3 + i * 0.1 }}
              whileHover={{ scale: 1.02, x: 6 }}
              className="group cursor-pointer"
            >
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.07] hover:border-white/20 transition-all duration-300">
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-xl flex-shrink-0">
                  {feature.icon}
                </div>
                <div>
                  <p className="font-semibold text-sm text-white">{feature.title}</p>
                  <p className="text-xs text-zinc-500">{feature.desc}</p>
                </div>
                <div className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity">
                  <svg className="w-4 h-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
        className="grid grid-cols-3 gap-3 mt-5 relative z-10"
        >
         {[
            { value: "24/7", label: "Available", icon: <Clock className="w-4 h-4" />, color: "text-orange-400" },
            { value: "8+", label: "Premium AI Models", icon: <Brain className="w-4 h-4" />, color: "text-green-400" },
            { value: "∞", label: "Learning", icon: <BookOpen className="w-4 h-4" />, color: "text-blue-400" },
          ].map((stat, i) => (
            <div key={i} className="p-2 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-center hover:bg-white/[0.07] transition-all duration-300 flex flex-col items-center gap-0.5">
              <span className={`${stat.color}`}>{stat.icon}</span>
             <h3 className={`text-lg font-black ${stat.color}`}>
                {stat.value}
              </h3>
              <p className="text-xs text-zinc-500">{stat.label}</p>
            </div>
          ))}
        </motion.div>

        {/* Status badges */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
          className="flex gap-3 mt-6 relative z-10"
        >
          <motion.div
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-green-500/20 to-green-500/5 border border-green-500/30 text-green-400 text-xs font-semibold cursor-default shadow-lg shadow-green-500/10 backdrop-blur-sm"
          >
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse shadow-sm shadow-green-400" />
            AI Online
          </motion.div>

        <motion.div
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-blue-500/20 to-blue-500/5 border border-blue-500/30 text-blue-400 text-xs font-semibold cursor-default shadow-lg shadow-blue-500/10 backdrop-blur-sm"
          >
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse shadow-sm shadow-blue-400" />
            Voice Ready
          </motion.div>

          <motion.div
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-orange-500/20 to-green-500/20 border border-orange-500/30 text-orange-400 text-xs font-semibold cursor-default shadow-lg shadow-orange-500/10 backdrop-blur-sm"
          >
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            Made in India
          </motion.div>
        </motion.div>

        {/* Footer */}
       <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
          className="mt-5 text-xs text-zinc-400 flex items-center gap-2"
        >
          <span className="h-px w-4 bg-zinc-500" />
         Built in India 🇮🇳 • Powered by Bharat AI
          <span className="h-px w-4 bg-zinc-500" />
        </motion.p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <div className="relative">
            <div className="absolute -inset-[1px] rounded-[28px] bg-gradient-to-b from-white/10 to-white/5 pointer-events-none" />
            <div className="relative p-8 rounded-[28px] bg-white/[0.06] backdrop-blur-3xl border border-white/10 min-h-[600px]">

              <div className="relative flex bg-white/[0.05] p-1 rounded-2xl mb-8 border border-white/[0.08]">
               <motion.div
  layoutId="tab-indicator"
  className="absolute top-1 bottom-1 w-[calc(33.33%-4px)] rounded-xl bg-white"
  animate={{ left: activeTab === "login" ? "4px" : activeTab === "register" ? "calc(33.33%)" : "calc(66.66%)" }}
  transition={{ type: "spring", stiffness: 400, damping: 30 }}
/>
<button
  onClick={() => { setActiveTab("login"); setRegError(""); }}
  className={`relative z-10 flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-300 flex items-center justify-center gap-1.5 ${activeTab === "login" ? "text-black" : "text-zinc-400"}`}
>
  <KeyRound className="w-3.5 h-3.5" /> Sign In
</button>
<button
  onClick={() => { setActiveTab("register"); setRegError(""); }}
  className={`relative z-10 flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-300 flex items-center justify-center gap-1.5 ${activeTab === "register" ? "text-black" : "text-zinc-400"}`}
>
  <Sparkles className="w-3.5 h-3.5" /> Register
</button>
<button
  onClick={() => { setActiveTab("phone"); setRegError(""); }}
  className={`relative z-10 flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-300 flex items-center justify-center gap-1.5 ${activeTab === "phone" ? "text-black" : "text-zinc-400"}`}
>
  <Smartphone className="w-3.5 h-3.5" /> Phone
</button>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
              <h2 className="text-3xl font-black tracking-tight flex items-center gap-2">
                    {activeTab === "login" ? (
                      <><span>Welcome Back</span><Hand className="w-7 h-7 text-yellow-400" /></>
                    ) : activeTab === "register" ? (
                      <><span>Create Account</span><Sparkles className="w-7 h-7 text-orange-400" /></>
                    ) : (
                      <><span>Phone Login</span><Smartphone className="w-7 h-7 text-blue-400" /></>
                    )}
                  </h2>
                  <p className="mt-1.5 text-zinc-500 text-sm">
                    {activeTab === "login"
                      ? "Access Bharat AI Intelligence Platform"
                      : activeTab === "register"
                      ? "Join thousands of students on Bharat AI"
                      : "Sign in securely with your phone number"}
                  </p>
                </motion.div>
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {activeTab === "login" && (
                  <motion.div
                    key="login"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.25 }}
                  className="mt-3 space-y-3"
                  >
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                    />
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition text-xs"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <div className="text-right">
                      <button
                        onClick={handleForgotPassword}
                        disabled={isSendingReset}
                        className="text-xs text-zinc-400 hover:text-orange-400 transition disabled:opacity-50"
                      >
                        {isSendingReset ? "Sending..." : "Forgot Password?"}
                      </button>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={async () => {
                        if (!email) { showToast("error", "Please enter your email"); return; }
                        if (!password) { showToast("error", "Please enter your password"); return; }
                        try {
  await loginWithEmail(email, password);
  showToast("success", "Login successful!");
} catch {
  showToast("error", "Invalid email or password.");
}
                      }}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 font-bold text-sm transition-all duration-300 shadow-lg shadow-orange-500/20"
                    >
                      Sign In
                    </motion.button>
                  </motion.div>
                )}

                {activeTab === "register" && (
                  <motion.div
                    key="register"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                 className="mt-3 space-y-3"
                  >
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                    />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                    />
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Password (min 8 characters)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition text-xs"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                     onClick={async () => {
                        if (!name.trim()) { setRegError("Please enter your full name"); return; }
                        if (!email) { setRegError("Please enter your email address"); return; }
                        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                        if (!emailRegex.test(email)) { setRegError("Please enter a valid email address"); return; }
                        if (password.length < 8) {
                          setRegError("Password must be at least 8 characters");
                          return;
                        }
                       setRegError("");

try {
  await registerWithEmail(email, password);
  showToast("success", "Account created successfully!");
} catch {
  showToast("error", "Registration failed.");
}
                      }}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 font-bold text-sm transition-all duration-300 shadow-lg shadow-orange-500/20"
                    >
                      Create Account
                    </motion.button>

                    <AnimatePresence>
                      {regError && (
                        <motion.div
                          initial={{ opacity: 0, y: -8, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.95 }}
                          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs"
                        >
                          <span>⚠️</span>
                          {regError}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
            {activeTab === "phone" && (
                  <motion.div
                    key="phone"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="mt-6 space-y-3"
                  >
                    <h3 className="text-sm text-zinc-400 text-center">Continue with Phone</h3>
                    <input
                      type="tel"
                      placeholder="+919876543210"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                     className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                    />
                    {!otpSent ? (
                  <button
  onClick={() => setShowPhoneModal(true)}
  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold text-sm transition-all duration-300"
>
  Coming Soon 🚀
</button>
                    ) : (
                      <>
                        <input
                          type="text"
                          placeholder="Enter OTP"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                       className="w-full px-4 py-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] outline-none text-sm placeholder:text-zinc-600 focus:border-orange-500/50 focus:bg-white/[0.08] transition-all duration-300"
                        />
                        <button
                          onClick={async () => {
                            try {
                              await verifyOTP(otp);
                              showToast("success", "Phone Login Successful");
                            } catch (error) {
                              console.error(error);
                              showToast("error", "Invalid OTP");
                            }
                          }}
                          className="w-full py-3 rounded-xl bg-green-600 hover:bg-green-700 font-semibold text-sm transition-all duration-300"
                        >
                          Verify OTP
                        </button>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

           <div className="flex items-center gap-3 my-3">
                <div className="flex-1 h-px bg-white/[0.08]" />
                <span className="text-zinc-600 text-xs">or continue with</span>
                <div className="flex-1 h-px bg-white/[0.08]" />
              </div>

            <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={async () => {
                  try {
                    await loginWithGoogle();
                  } catch (error) {
                    const err = error as { code?: string };
                   if (err.code === "auth/popup-closed-by-user") {
  showToast("error", "Login cancelled. Please try again.");
  return;
}
                    showToast("error", "Login failed. Please try again.");
                  }
                }}
                disabled={isLoggingIn}
className="relative w-full py-3 rounded-2xl font-bold text-sm text-zinc-800 overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed shadow-xl flex border border-zinc-200/20"
              >
               <div className="absolute inset-0 bg-white" />
<div className="absolute inset-0 bg-zinc-100 opacity-0 hover:opacity-100 transition-opacity duration-300" />
             <span className="relative z-10 flex items-center w-full px-4">
                  {isLoggingIn ? (
                    <>
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Signing in...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                    <span className="flex-1 text-center">Continue with Google</span>
                      <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
            onClick={async () => {
                  try {
                    await loginWithGithub();
                    showToast("success", "Logged in with GitHub");
                  } catch (error) {
                    const err = error as { code?: string };
if (err.code === "auth/popup-closed-by-user") {
  showToast("error", "Login cancelled. Please try again.");
  return;
}
                    showToast("error", "GitHub login failed.");
                  }
                }}
          className={`w-full mt-2 py-3 rounded-2xl bg-[#333a45] hover:bg-[#3d4654] border border-white/20 font-semibold text-sm transition-all duration-300 flex items-center px-4 gap-2 ${activeTab === "register" ? "hidden" : ""}`}
              >
               <GitBranch className="w-4 h-4" />
                <span className="flex-1 text-center">Continue with GitHub</span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </motion.button>

           <div className="flex items-center gap-3 my-1">
                <div className="flex-1 h-px bg-white/30" />
                <span className="text-zinc-400 text-xs">or</span>
                <div className="flex-1 h-px bg-white/30" />
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => { setShowGuestModal(true); setGuestTermsAccepted(false); }}
              className="w-full mt-2 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold text-sm transition-all duration-300 flex items-center px-4 gap-2"
              >
                <UserRound className="w-4 h-4" />
                <span className="flex-1 text-center">Continue as Guest</span>
                <ChevronRight className="w-4 h-4" />
              </motion.button>



            </div>
          </div>

         <p className="text-center text-zinc-400 text-xs mt-6">
            By continuing, you agree to our Terms of Service &amp; Privacy Policy
          </p>
        </motion.div>
      </div>

<div id="recaptcha-container"></div>
      <audio autoPlay loop className="hidden">
        <source src="bg-video.mp4" type="audio/mpeg" />
      </audio>

    </div>
  );
}