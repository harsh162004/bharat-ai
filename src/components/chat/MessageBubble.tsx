"use client";

import { useState } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import {
  Copy,
  Check,
  Volume2,
  Pencil,
  RotateCcw,
  
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  image_url?: string;
  onEdit?: (text: string) => void;
  onRegenerate?: () => void;
}

export default function MessageBubble({
  role,
  content,
  image_url,
  onEdit,
  onRegenerate,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(content);

  const prepareForSpeech = (text: string) => {
    return text
      .replace(/\be\.g\./gi, "for example")
      .replace(/\bi\.e\./gi, "that is")
      .replace(/\bAI\b/g, "Artificial Intelligence")
      .replace(/\bML\b/g, "Machine Learning");
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 1500);
  };

  const handleSpeak = () => {
    speechSynthesis.cancel();

    const cleanText = content
      .replace(/\*\*/g, "")
      .replace(/\*/g, "")
      .replace(/#{1,6}\s/g, "")
      .replace(/`/g, "")
      .replace(/\[(.*?)\]\(.*?\)/g, "$1")
      .replace(/[-•]\s/g, "")
      .replace(/\n+/g, ". ")
      .replace(/\s+/g, " ")
      .trim();

    const utterance = new SpeechSynthesisUtterance(prepareForSpeech(cleanText));

    utterance.rate = 0.98;
    utterance.pitch = 0.9;
    utterance.volume = 1;

    const voices = speechSynthesis.getVoices();

    const preferredVoice =
      voices.find((v) => v.name.includes("Microsoft Guy")) ||
      voices.find((v) => v.name.includes("Google UK English Male")) ||
      voices.find((v) => v.name.includes("Google US English")) ||
      voices.find((v) => v.lang.startsWith("en"));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    speechSynthesis.speak(utterance);
  };

  return (
    <>
      {/* USER MESSAGE */}
      {role === "user" ? (
        <div className="flex justify-end mb-16">
          <div className="group max-w-4xl rounded-3xl bg-orange-500/20 border border-orange-500/20 px-5 py-4 relative">
            {isEditing ? (
              <div className="flex flex-col gap-2 min-w-[200px]">
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="bg-transparent border border-orange-500/40 rounded-xl px-3 py-2 text-white outline-none resize-none"
                  rows={3}
                  autoFocus
                />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setIsEditing(false)} className="text-xs px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20">Cancel</button>
                  <button onClick={() => { onEdit?.(editText); setIsEditing(false); }} className="text-xs px-3 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 transition">Send</button>
                </div>
              </div>
            ) : content}

            <div className="absolute -bottom-10 right-2 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all duration-200 z-20">
              <div className="relative">
                <AnimatePresence>
                  {copied && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.18 }}
                      className="absolute -top-12 left-1/2 -translate-x-1/2 z-50"
                    >
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-zinc-900/95 backdrop-blur-xl px-3 py-2 shadow-[0_0_25px_rgba(16,185,129,0.15)]">
                        <Check size={14} className="text-emerald-400" />
                        <span className="text-xs font-medium text-zinc-100">Copied</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <button
                  onClick={handleCopy}
                  className="p-2 rounded-xl bg-zinc-900/90 border border-white/10 hover:bg-zinc-800 transition"
                >
                  {copied ? (
                    <Check size={16} className="text-green-400" />
                  ) : (
                    <Copy size={16} className="text-zinc-300" />
                  )}
                </button>
              </div>

              <button
                onClick={() => { setIsEditing(true); setEditText(content); }}
                className="p-2 rounded-xl bg-zinc-900/90 border border-white/10 hover:bg-zinc-800 transition"
              >
                <Pencil size={16} className="text-zinc-300" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4 mb-6 w-full sm:-ml-8">
          <div className="flex-shrink-0">
            <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden">
            <Image
  src="/logo.png"
  alt="Bharat AI"
  width={56}
  height={56}
  className="object-contain w-auto h-auto"
/>
            </div>
          </div>

          <div className="group max-w-5xl w-full">
            <div className="w-full rounded-3xl bg-white/5 border border-white/10 backdrop-blur-xl px-6 py-5">
              <div className="font-semibold mb-2 text-orange-300">Bharat AI</div>
              <div className="text-zinc-200 leading-8">
                <ReactMarkdown>{content}</ReactMarkdown>
               {image_url && (
                  <img
                    src={image_url}
                    alt="Generated Image"
                    className="mt-4 rounded-2xl w-full max-w-xl border border-white/10"
                  />
                )}
              </div>
            </div>

            {/* AI Actions */}
            <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-all duration-200">
              <div className="relative">
                <AnimatePresence>
                  {copied && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.18 }}
                      className="absolute -top-12 left-1/2 -translate-x-1/2 z-50"
                    >
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-zinc-900/95 backdrop-blur-xl px-3 py-2 shadow-[0_0_25px_rgba(16,185,129,0.15)]">
                        <Check size={14} className="text-emerald-400" />
                        <span className="text-xs font-medium text-zinc-100">Copied</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <button
                  onClick={handleCopy}
                  className="p-2 rounded-xl bg-zinc-900/90 border border-white/10 hover:bg-zinc-800 transition"
                >
                  {copied ? (
                    <Check size={16} className="text-green-400" />
                  ) : (
                    <Copy size={16} className="text-zinc-300" />
                  )}
                </button>
              </div>

              <button
                onClick={handleSpeak}
                className="p-2 rounded-xl bg-zinc-900/90 border border-white/10 hover:bg-zinc-800 transition"
              >
                <Volume2 size={16} className="text-zinc-300" />
              </button>
              <button
                onClick={() => onRegenerate?.()}
                className="p-2 rounded-xl bg-zinc-900/90 border border-white/10 hover:bg-zinc-800 transition"
                title="Regenerate"
              >
                <RotateCcw size={16} className="text-zinc-300" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}