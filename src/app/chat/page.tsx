"use client";

import { useEffect, useState } from "react";
import { requestNotificationPermission } from "@/lib/messaging";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ChatScreen from "@/components/chat/ChatScreen";
import Sidebar from "@/components/sidebar/Sidebar";
import { CheckCircle, Loader2 } from "lucide-react";
export default function ChatPage() {
  
  const { user, loading } = useAuth();
  const router = useRouter();
  
  const [loaderStep, setLoaderStep] = useState(0);
useEffect(() => {
  requestNotificationPermission();
}, []);
useEffect(() => {
  if (!loading) return;

  const interval = setInterval(() => {
    setLoaderStep((prev) => (prev < 4 ? prev + 1 : 4));
  }, 350);

  return () => clearInterval(interval);
}, [loading]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

 if (loading) {
  return (
    <div className="h-screen flex items-center justify-center bg-black text-white">
      <div className="flex flex-col items-center">

        <img
          src="/logo.png"
          alt="Bharat AI"
      className="w-24 h-24 animate-pulse drop-shadow-[0_0_25px_rgba(249,115,22,0.35)]"
        />

        <h1 className="mt-4 text-3xl font-bold bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent">
          Bharat AI
        </h1>

        <div className="w-80 mt-8 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-5">

         <p className="text-zinc-300 text-sm mb-3">
  {[
    "Initializing AI Models...",
    "Loading Learning Hub...",
    "Connecting Voice Assistant...",
    "Preparing Workspace...",
    "Almost Ready..."
  ][loaderStep]}
</p>
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
          <div
  className="h-full bg-gradient-to-r from-orange-500 via-white to-green-500 transition-all duration-500"
  style={{
    width: `${loaderStep * 25}%`,
  }}
/>
          </div>

          <div className="mt-5 space-y-3 text-sm">

         <div className="flex justify-between">
  <span className="text-zinc-400">Research Agent</span>
  {loaderStep >= 1 ? (
    <CheckCircle size={16} className="text-green-400" />
  ) : (
    <Loader2 size={16} className="text-orange-400 animate-spin" />
  )}
</div>

           <div className="flex justify-between">
  <span className="text-zinc-400">Learning Hub</span>
  {loaderStep >= 2 ? (
    <CheckCircle size={16} className="text-green-400" />
  ) : (
    <Loader2 size={16} className="text-orange-400 animate-spin" />
  )}
</div>

            <div className="flex justify-between">
  <span className="text-zinc-400">Voice Assistant</span>
  {loaderStep >= 3 ? (
    <CheckCircle size={16} className="text-green-400" />
  ) : (
    <Loader2 size={16} className="text-orange-400 animate-spin" />
  )}
</div>

           <div className="flex justify-between">
  <span className="text-zinc-400">Workspace</span>
  {loaderStep >= 4 ? (
    <CheckCircle size={16} className="text-green-400" />
  ) : (
    <Loader2 size={16} className="text-orange-400 animate-spin" />
  )}
</div>

          </div>
        </div>

      </div>
    </div>
  );
}

  if (!user) return null;

  return (
    <div className="flex h-screen bg-black text-white overflow-hidden">
      <Sidebar />
      <main className="flex-1 relative overflow-hidden flex flex-col">
        <ChatScreen />
      </main>
    </div>
  );
}