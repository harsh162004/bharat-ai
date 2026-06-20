"use client";

import { useRef, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { saveMessage, setChatTitle, loadMessages } from "@/lib/firestore";

import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import {
  Paperclip,
  Mic,
  Send,
  GraduationCap,
  Bot,
  Hammer,
  X,
  Zap,
  Menu,
  Plus,
} from "lucide-react";
import MessageBubble from "./MessageBubble";
import LearningHub from "./LearningHub";
import Sidebar from "../sidebar/Sidebar"; 

type Message = {
  role: "user" | "assistant";
  content: string;
  image_url?: string;
  type?: string;
};

export default function ChatScreen({ onToggleSidebar }: { onToggleSidebar?: () => void }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isChatMode, setIsChatMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedType, setAttachedType] = useState<"notes" | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [showLearningHub, setShowLearningHub] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); 
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const notesInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const getSessionId = () => {
    const key = `sessionId_${user?.uid}`;
    let sessionId = localStorage.getItem(key);
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      localStorage.setItem(key, sessionId);
    }
    return sessionId;
  };

  const handleNewChat = () => {
    console.log("[ChatScreen] New chat clicked");
    localStorage.setItem(`sessionId_${user?.uid}`, crypto.randomUUID());
    window.location.reload();
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "tricolor") {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("tricolor");
    } else {
      document.documentElement.classList.remove("tricolor");
      document.documentElement.classList.add("dark");
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const sessionId = getSessionId();
    loadMessages(user.uid, sessionId).then((msgs) => {
      if (msgs && msgs.length > 0) {
        setMessages(msgs);
        setIsChatMode(true);
      }
    }).catch(console.error);
  }, [user]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async () => {
    if ((!input.trim() && !attachedFile) || loading) return;

    const currentInput = input.trim();
    const currentFile = attachedFile;

    const userMessage: Message = {
      role: "user",
      content: currentInput || (currentFile ? `📝 ${currentFile.name}` : ""),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsChatMode(true);
    setAttachedFile(null);
    setAttachedType(null);
    setLoading(true);
    console.log("FROM HANDLE SEND");

    try {
      let data;
      if (currentInput) {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: currentInput, session_id: getSessionId() }),
        });
        data = await response.json();
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: "✅ Notes uploaded! You can now ask questions about it." }]);
        setLoading(false);
        return;
      }

      const aiMessage: Message = {
        role: "assistant",
        content: data.reply || data.error || "No response received.",
        image_url: data.image_url,
        type: data.type,
      };
      setMessages((prev) => [...prev, aiMessage]);
      await saveMessage(user!.uid, getSessionId(), "user", currentInput);
      await saveMessage(user!.uid, getSessionId(), "assistant", aiMessage.content);
      await setChatTitle(user!.uid, getSessionId(), currentInput.slice(0, 40) || "New Chat");
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Unable to connect to Bharat AI backend." }]);
    } finally {
      setLoading(false);
    }
  };

  const handleEditMessage = async (text: string) => {
    setMessages((prev) => prev.slice(0, prev.findIndex((m) => m.role === "user" && m.content === text)));
    const userMessage: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    setIsChatMode(true);
    setLoading(true);
    console.log("FROM HANDLE EDIT");
    try {
     const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, session_id: getSessionId() }),
      });
      const data = await response.json();
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply || data.error }]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Unable to connect." }]);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async (index: number) => {
    const userMessage = messages.slice(0, index).reverse().find((m) => m.role === "user");
    if (!userMessage) return;
    setMessages((prev) => prev.slice(0, index));
    setLoading(true);
    console.log("FROM HANDLE REGENERATE");

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage.content, session_id: getSessionId() }),
      });
      const data = await response.json();
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply || data.error }]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Unable to connect." }]);
    } finally {
      setLoading(false);
    }
  };

  if (showLearningHub) {
    return <LearningHub onBack={() => setShowLearningHub(false)} />;
  }

  return (
    <div className="flex flex-col h-full min-h-screen sm:min-h-0 w-full bg-black text-white overflow-hidden">
      {/* Background glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-10 sm:top-20 left-10 sm:left-20 h-64 sm:h-96 w-64 sm:w-96 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute bottom-10 sm:bottom-20 right-10 sm:right-20 h-64 sm:h-96 w-64 sm:w-96 rounded-full bg-green-500/10 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 h-64 sm:h-96 w-64 sm:w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-3xl" />
      </div>

      {/* ← YOUR EXISTING SIDEBAR — rendered as mobile drawer when hamburger clicked */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
  initial={{ x: -280, opacity: 0 }}
  animate={{ x: 0, opacity: 1 }}
  exit={{ x: -280, opacity: 0 }}
  transition={{ type: "spring", damping: 25, stiffness: 200 }}
  className="fixed inset-y-0 left-0 z-50 md:hidden w-[260px]"
>
            <Sidebar
              forceShow={true}
              onClose={() => setIsSidebarOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Backdrop for mobile sidebar */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Mobile top bar */}
      <div className="relative z-10 px-3 sm:px-4 pt-2 sm:pt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {/* Hamburger — toggles YOUR Sidebar on mobile */}
          <button
            onClick={() => {
              console.log("[ChatScreen] Hamburger clicked, toggling YOUR Sidebar");
              setIsSidebarOpen((prev) => !prev);
            }}
            className="md:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition"
          >
            <Menu size={20} />
          </button>
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition text-xs sm:text-sm"
          >
            ← Back To Main Page
          </button>
        </div>
        <button
          onClick={handleNewChat}
          className="md:hidden flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white py-1.5 px-3 font-medium hover:scale-[1.03] transition shadow-lg text-xs"
        >
          <Plus size={16} />
          <span>New Chat</span>
        </button>
      </div>

      {/* Welcome screen */}
      {!isChatMode && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-8">
          <motion.div animate={{ y: [0, -15, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
            <Image
              src="/logo.png"
              alt="Bharat AI"
              width={140}
              height={140}
              className="sm:w-[180px] w-[140px]"
              style={{ width: "auto", height: "auto" }}
              priority
            />
          </motion.div>
          <h1 className="text-3xl sm:text-5xl font-bold mt-4 sm:mt-6 bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent">
            Bharat AI
          </h1>
          <div className="grid grid-cols-2 sm:grid-cols-2 gap-2 sm:gap-3 mt-6 sm:mt-10 w-full px-3 sm:px-4 sm:max-w-lg sm:mx-auto">
            {[
              {
                icon: (
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                    <Bot size={20} className="text-blue-400" />
                  </div>
                ),
                label: "Who are you?",
              },
              {
                icon: (
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center">
                    <Hammer size={20} className="text-orange-400" />
                  </div>
                ),
                label: "Who made you?",
              },
              {
                icon: (
                  <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                    <Zap size={20} className="text-yellow-400" />
                  </div>
                ),
                label: "What can you do?",
              },
              {
                icon: (
                  <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                    <GraduationCap size={20} className="text-green-400" />
                  </div>
                ),
                label: "Learning Hub",
                isLearning: true,
              },
            ].map((card) => (
              <button
                key={card.label}
                onClick={async () => {
                  if (card.label === "Learning Hub") {
                    setShowLearningHub(true);
                    return;
                  }
                  const text = card.label;
                  setIsChatMode(true);
                  setMessages((prev) => [...prev, { role: "user", content: text }]);
                  setLoading(true);
                  console.log("FROM REGENERATE");
                  try {
                    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ message: text, session_id: getSessionId() }),
                    });
                    const data = await response.json();
                    setMessages((prev) => [...prev, { role: "assistant", content: data.reply || data.error }]);
                  } catch {
                    setMessages((prev) => [...prev, { role: "assistant", content: "❌ Unable to connect." }]);
                  } finally {
                    setLoading(false);
                  }
                }}
                className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 px-3 sm:px-4 py-5 sm:py-3 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 backdrop-blur-xl transition text-center sm:text-left text-sm text-zinc-300 hover:text-white"
              >
                {card.icon}
                <span>{card.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chat messages */}
      {isChatMode && (
        <div ref={scrollRef} className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-4 sm:py-6 w-full sm:max-w-5xl sm:mx-auto scroll-smooth min-h-0">
          {messages.map((msg, index) => (
            <MessageBubble
              key={`${msg.role}-${index}`}
              role={msg.role}
              content={msg.content}
              image_url={msg.image_url}
              onEdit={handleEditMessage}
              onRegenerate={msg.role === "assistant" ? () => handleRegenerate(index) : undefined}
            />
          ))}

          {loading && (
            <motion.div
              key="loading-dots"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-3 mt-4 mb-2"
            >
              <Image src="/logo.png" alt="Bharat AI" width={28} height={28} />
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-zinc-900/80 border border-white/10">
                {[
                  { color: "#f97316", delay: 0 },
                  { color: "#ffffff", delay: 0.15 },
                  { color: "#4ade80", delay: 0.3 },
                ].map((dot, i) => (
                  <motion.span
                    key={i}
                    animate={{
                      y: [0, -5, 0],
                      scale: [1, 1.2, 1],
                      opacity: [0.6, 1, 0.6],
                    }}
                    transition={{
                      duration: 0.8,
                      repeat: Infinity,
                      delay: dot.delay,
                      ease: "easeInOut",
                    }}
                    style={{
                      background: dot.color,
                      boxShadow: `0 0 6px ${dot.color}80`,
                    }}
                    className="w-2 h-2 rounded-full block"
                  />
                ))}
              </div>
            </motion.div>
          )}
        </div>
      )}

      {/* Input area */}
      <div className="relative z-10 px-3 sm:px-4 pt-2 pb-2 sm:pb-3 flex-shrink-0">
        <div className="w-full sm:max-w-5xl sm:mx-auto">
          <div className="rounded-2xl border border-white/10 bg-zinc-900/80 backdrop-blur-xl shadow-2xl">
            {attachedFile && (
              <div className="flex items-center gap-2 px-3 sm:px-4 pt-1.5 sm:pt-2 text-xs text-zinc-400">
                <span className="flex items-center gap-1 bg-white/10 px-2 py-1 rounded-full">
                  📝 {attachedFile.name}
                </span>
                <button onClick={() => { setAttachedFile(null); setAttachedType(null); }} className="text-red-400 hover:text-red-300">✕</button>
              </div>
            )}

            <textarea
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (e.target.value.length > 0) setIsChatMode(true);
              }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder="Ask Bharat AI anything..."
              className="w-full bg-transparent outline-none resize-none text-white placeholder:text-zinc-500 px-3 sm:px-4 pt-2 sm:pt-3 pb-1 text-sm"
              rows={1}
            />

            <div className="h-px bg-white/5 mx-4" />

            <div className="flex items-center justify-between px-2 sm:px-3 py-1.5 sm:py-2">
              <div className="flex gap-1 relative">
                <input ref={notesInputRef} type="file" accept=".txt,.doc,.docx,.pdf" hidden
                  onChange={(e) => { const file = e.target.files?.[0]; if (file) { setAttachedFile(file); setAttachedType("notes"); } }} />

                <div className="relative">
                  <button onClick={() => setShowAttachMenu(!showAttachMenu)}
                    className="p-1.5 sm:p-2 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-white transition">
                    <Paperclip size={17} />
                  </button>
                  {showAttachMenu && (
                    <div className="absolute bottom-12 left-0 w-40 sm:w-44 rounded-2xl border border-white/10 bg-zinc-900 shadow-xl overflow-hidden z-50">
                      <button onClick={() => { notesInputRef.current?.click(); setShowAttachMenu(false); }}
                        className="w-full px-4 py-3 text-left text-sm hover:bg-white/10 text-zinc-300">
                        📝 Upload Notes
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setShowLearningHub(true)}
                  title="Learning Hub"
                  className="p-1.5 sm:p-2 rounded-xl hover:bg-white/10 text-zinc-400 hover:text-orange-400 transition"
                >
                  <GraduationCap size={17} />
                </button>

                <button
                  onClick={async () => {
                    if (isRecording) {
                      mediaRecorderRef.current?.stop();
                      setIsRecording(false);
                      setIsListening(false);
                      return;
                    }

                    try {
                      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                      const mediaRecorder = new MediaRecorder(stream);
                      mediaRecorderRef.current = mediaRecorder;
                      audioChunksRef.current = [];

                      mediaRecorder.ondataavailable = (event) => {
                        if (event.data.size > 0) audioChunksRef.current.push(event.data);
                      };

                      mediaRecorder.onstop = async () => {
                        stream.getTracks().forEach(track => track.stop());

                        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
                        const formData = new FormData();
                        formData.append("audio", audioBlob, "recording.webm");

                        try {
                          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/voice/listen`, {
                            method: "POST",
                            body: formData,
                          });
                          const data = await response.json();
                          if (data.success && data.text) {
                            setInput(data.text);
                            setIsChatMode(true);
                          } else {
                            setMessages((prev) => [...prev, { role: "assistant", content: `❌ Voice error: ${data.error || "Could not understand"}` }]);
                          }
                        } catch {
                          setMessages((prev) => [...prev, { role: "assistant", content: "❌ Voice backend not reachable." }]);
                        }
                      };

                      mediaRecorder.start();
                      setIsRecording(true);
                      setIsListening(true);
                      setIsChatMode(true);
                    } catch {
                      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Microphone access denied." }]);
                    }
                  }}
                  className={`p-1.5 sm:p-2 rounded-xl hover:bg-white/10 transition ${isRecording ? "text-red-400 animate-pulse" : "text-zinc-400 hover:text-white"}`}
                >
                  <Mic size={17} />
                </button>
              </div>

              <button
                onClick={handleSend}
                disabled={loading || (!input.trim() && !attachedFile)}
                className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-orange-500 hover:bg-orange-600 transition disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
              >
                <Send size={15} /> {loading ? "Sending..." : "Send"}
              </button>
            </div>
          </div>

          <p className="text-center text-[10px] sm:text-[11px] text-zinc-600 mt-1.5 sm:mt-2 pb-0.5 sm:pb-1">
            <span className="font-medium" style={{
              background: "linear-gradient(90deg, #f97316, #4ade80)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 0 6px rgba(249,115,22,0.4))",
            }}>
              Bharat AI is an AI and can make mistakes. Please double-check responses.
            </span>
          </p>
        </div>
      </div>

      {/* Listening overlay */}
      {isListening && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/40 backdrop-blur-sm">
          <div className="relative flex flex-col items-center gap-4 sm:gap-6 px-6 sm:px-10 py-6 sm:py-8 rounded-2xl sm:rounded-3xl border border-white/10 bg-zinc-900/90 backdrop-blur-xl shadow-2xl mx-4">
            <button
              onClick={() => {
                mediaRecorderRef.current?.stop();
                setIsRecording(false);
                setIsListening(false);
              }}
              className="absolute top-3 right-3 p-2 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition"
            >
              <X size={18} />
            </button>
            <div className="relative flex items-center justify-center">
              <div className="absolute w-16 sm:w-20 h-16 sm:h-20 rounded-full bg-orange-500/20 animate-ping" />
              <div className="absolute w-14 sm:w-16 h-14 sm:h-16 rounded-full bg-orange-500/10 animate-pulse" />
              <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-full bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                <Mic size={20} className="sm:w-6 sm:h-6 text-white" />
              </div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-white font-semibold text-base sm:text-lg">{isRecording ? "Recording... Tap mic to stop" : "Processing..."}</span>
              <div className="flex gap-1.5">
                <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
            <p className="text-zinc-400 text-xs sm:text-sm">Speak clearly into your microphone</p>
          </div>
        </div>
      )}
    </div>
  );
}