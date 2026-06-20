"use client";

import { useState, useEffect, useRef } from "react";

import Image from "next/image";
import {
  Bell,
  Search,
  ChevronDown,
  Rocket,
  Brain,
  Code2,
  GraduationCap,
  Target,
  FileText,
  SearchCheck,
  Compass,
  Mic2,
  
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

import { useRouter } from "next/navigation";
import { collection, getDocs, query, orderBy, doc, writeBatch } from "firebase/firestore";
export default function Header({ onLearningHubClick }: { onLearningHubClick?: () => void }) 

 {
 const { logout, user } = useAuth();
 const router = useRouter();
 const [notifications, setNotifications] = useState<{id: string; title: string; message: string; type: string; read: boolean}[]>([]);
const [showNotifs, setShowNotifs] = useState(false);
const notifRef = useRef<HTMLDivElement>(null);

  const [selectedModel, setSelectedModel] = useState("Bharat Fast");

const MODELS = [
  {
    name: "Bharat Fast",
    icon: (
      <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
        <Rocket size={16} className="text-orange-400" />
      </div>
    ),
  },
  {
    name: "Bharat Smart",
    icon: (
      <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
        <Brain size={16} className="text-blue-400" />
      </div>
    ),
  },
  {
    name: "Bharat Coding",
    icon: (
      <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
        <Code2 size={16} className="text-purple-400" />
      </div>
    ),
  },
  {
    name: "Bharat Study",
    icon: (
      <div className="w-8 h-8 rounded-lg bg-green-500/20 flex items-center justify-center">
        <GraduationCap size={16} className="text-green-400" />
      </div>
    ),
  },
];
  const [showModels, setShowModels] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
const [showCommandPalette, setShowCommandPalette] = useState(false);
const searchRef = useRef<HTMLDivElement>(null);
useEffect(() => {
  if (!user) return;
  const fetchNotifs = async () => {
    const q = query(collection(db, "users", user.uid, "notifications"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
   setNotifications(snap.docs.map(d => ({ id: d.id, ...(d.data() as { title: string; message: string; type: string; read: boolean }) })));
  };
  fetchNotifs();
}, [user]);

const unreadCount = notifications.filter(n => !n.read).length;
useEffect(() => {
  const handleClickOutside = (e: MouseEvent) => {
    if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
      setShowCommandPalette(false);
    }
  };
  document.addEventListener("mousedown", handleClickOutside);
  return () => document.removeEventListener("mousedown", handleClickOutside);
}, []);
const COMMANDS = [
  {
  cmd: "/learn",
  label: "Learn a Topic",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-yellow-500/20 flex items-center justify-center">
      <GraduationCap size={18} className="text-yellow-400" />
    </div>
  ),
  agent: "teacher" as const,
},
 {
  cmd: "/quiz",
  label: "Create Quiz",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-orange-500/20 flex items-center justify-center">
      <Target size={18} className="text-orange-400" />
    </div>
  ),
  agent: "exam_coach" as const,
},
  {
  cmd: "/notes",
  label: "Generate Notes",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-blue-500/20 flex items-center justify-center">
      <FileText size={18} className="text-blue-400" />
    </div>
  ),
  agent: "teacher" as const,
},
 {
  cmd: "/research",
  label: "Research Topic",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-green-500/20 flex items-center justify-center">
      <SearchCheck size={18} className="text-green-400" />
    </div>
  ),
  agent: "research_assistant" as const,
},
 {
  cmd: "/project",
  label: "Build Project",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-purple-500/20 flex items-center justify-center">
      <Rocket size={18} className="text-purple-400" />
    </div>
  ),
  agent: "research_assistant" as const,
},
 {
  cmd: "/code",
  label: "Coding Practice",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-cyan-500/20 flex items-center justify-center">
      <Code2 size={18} className="text-cyan-400" />
    </div>
  ),
  agent: "coding_mentor" as const,
},
 {
  cmd: "/career",
  label: "Career Advice",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-pink-500/20 flex items-center justify-center">
      <Compass size={18} className="text-pink-400" />
    </div>
  ),
  agent: "career_guide" as const,
},
 {
  cmd: "/interview",
  label: "Interview Prep",
  icon: (
    <div className="w-9 h-9 rounded-lg bg-red-500/20 flex items-center justify-center">
      <Mic2 size={18} className="text-red-400" />
    </div>
  ),
  agent: "exam_coach" as const,
},
];

const matchedCommands = searchQuery.startsWith("/")
  ? COMMANDS.filter(c => c.cmd.startsWith(searchQuery.split(" ")[0]))
  : searchQuery.trim().length > 0
  ? COMMANDS.map(c => ({ ...c, label: `${c.label} — ${searchQuery}` }))
  : COMMANDS;
const markAllRead = async () => {
  if (!user) return;
  const batch = writeBatch(db);
  notifications.filter(n => !n.read).forEach(n => {
    batch.update(doc(db, "users", user.uid, "notifications", n.id), { read: true });
  });
  await batch.commit();
  setNotifications(prev => prev.map(n => ({ ...n, read: true })));
};
  return (
   <header className="h-16 border-b border-white/10 bg-black/30 backdrop-blur-xl hidden md:flex items-center justify-between px-6 relative z-20">
      {/* Logo */}
      <div className="flex items-center gap-3">
       <Image
  src="/bharat.png"
  alt="Bharat AI"
  width={120}
  height={40}
  priority
  style={{ width: "auto", height: "auto" }}
/>
        <div>
         <h2 className="font-bold text-blue-400 drop-shadow-[0_0_8px_rgba(96,165,250,0.9)]">Intelligence</h2>
<p className="text-xs font-bold text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]">Built For Students</p>
        </div>
      </div>

      {/* Search */}
<div className="hidden md:flex flex-col relative w-[350px]" ref={searchRef}>
  <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2 focus-within:border-orange-500/50 transition">
    <Search size={16} className="text-zinc-400" />
    <input
      type="text"
      value={searchQuery}
      onChange={e => { setSearchQuery(e.target.value); setShowCommandPalette(true); }}
      onFocus={() => setShowCommandPalette(true)}
      placeholder="Search or type / for commands..."
      className="bg-transparent outline-none text-sm flex-1 text-white placeholder-zinc-500"
    />
    {searchQuery && (
      <button onClick={() => { setSearchQuery(""); setShowCommandPalette(false); }}
        className="text-zinc-500 hover:text-white transition text-xs">✕</button>
    )}
  </div>

  {showCommandPalette && (
   <div className="absolute top-12 left-0 w-full bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden max-h-[280px] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
      <p className="text-[10px] text-zinc-500 px-4 pt-3 pb-1 uppercase tracking-wider">
        {searchQuery.startsWith("/") ? "Commands" : searchQuery ? "Quick Actions" : "Suggestions"}
      </p>
      {matchedCommands.map((c, i) => (
        <button
          key={i}
          onClick={() => {
            const topic = searchQuery.includes(" ") ? searchQuery.split(" ").slice(1).join(" ") : "";
            const message = topic ? `${c.label.split(" —")[0]} on ${topic}` : c.label.split(" —")[0];
            setSearchQuery("");
            setShowCommandPalette(false);
            if (onLearningHubClick) onLearningHubClick();
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent("bharat-command", {
                detail: { agent: c.agent, message }
              }));
            }, 800);
          }}
          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left"
        >
         {c.icon}
          <div>
            <p className="text-white text-sm font-medium">{c.label}</p>
            <p className="text-zinc-500 text-xs">{c.cmd}</p>
          </div>
        </button>
      ))}
    </div>
  )}
</div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
  onClick={onLearningHubClick}
  className="px-4 py-2 rounded-xl border border-white/20 bg-gradient-to-r from-orange-500/20 to-green-500/20 text-white font-medium flex items-center gap-2 hover:scale-[1.03] transition"
>
   <>
  <GraduationCap size={18} className="text-yellow-400" />
  Learning Hub
</>
</button>

        {/* Models Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowModels(!showModels)}
            className="px-4 py-2 rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-300 flex items-center gap-2"
          >
            <div className="flex items-center gap-2">
  {MODELS.find(m => m.name === selectedModel)?.icon}
  <span>{selectedModel}</span>
</div>
<ChevronDown size={16} />
          </button>

          {showModels && (
          <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-52 rounded-2xl border border-white/10 bg-zinc-900 shadow-xl overflow-hidden z-50">
           {MODELS.map((model) => (
  <button
    key={model.name}
    onClick={() => {
      setSelectedModel(model.name);
      setShowModels(false);
      localStorage.setItem("selectedModel", model.name);
    }}
    className="w-full px-4 py-3 text-left hover:bg-white/10 text-white transition flex items-center gap-3"
  >
    {model.icon}
    <span>{model.name}</span>
  </button>
))}
            </div>
          )}
        </div>

        <div className="relative" ref={notifRef}>
  <button
    onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs) markAllRead(); }}
    className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center relative"
  >
    <Bell size={18} />
    {unreadCount > 0 && (
      <span className="absolute -top-1 -right-1 w-4 h-4 bg-orange-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
        {unreadCount > 9 ? "9+" : unreadCount}
      </span>
    )}
  </button>

  {showNotifs && (
    <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/10 bg-zinc-900 shadow-xl z-50 max-h-96 overflow-y-auto">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
  <p className="text-white font-semibold text-sm">Notifications</p>
  <div className="flex items-center gap-2">
    {notifications.length > 0 && (
      <button
        onClick={async () => {
          if (!user) return;
          const batch = writeBatch(db);
          notifications.forEach(n => {
            batch.delete(doc(db, "users", user.uid, "notifications", n.id));
          });
          await batch.commit();
          setNotifications([]);
        }}
        className="text-red-400 hover:text-red-300 text-xs px-2 py-1 rounded-lg hover:bg-red-500/10 transition"
      >
        Clear all
      </button>
    )}
    <button onClick={() => setShowNotifs(false)} className="text-zinc-500 hover:text-white text-xs">✕</button>
  </div>
</div>
      {notifications.length === 0 ? (
        <p className="text-zinc-500 text-sm text-center py-8">No notifications yet</p>
      ) : (
        notifications.map(n => (
          <div key={n.id} className={`px-4 py-3 border-b border-white/5 ${n.read ? "opacity-60" : ""}`}>
            <p className="text-white text-xs font-medium">{n.title}</p>
            <p className="text-zinc-400 text-xs mt-0.5">{n.message}</p>
          </div>
        ))
      )}
    </div>
  )}
</div>

        {/* Profile Dropdown */}
        <div className="relative">
         <button
  onClick={() => setShowProfile(!showProfile)}
  className="relative w-10 h-10 flex items-center justify-center hover:opacity-90 transition"
>
  <svg
    className="absolute inset-0 animate-spin"
    style={{ animationDuration: "2s" }}
    viewBox="0 0 40 40"
    fill="none"
  >
    <circle
      cx="20" cy="20" r="18"
      stroke="url(#tricolorHeader)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="100 0"
    />
    <defs>
      <linearGradient id="tricolorHeader" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#f97316" />
        <stop offset="50%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#4ade80" />
      </linearGradient>
    </defs>
  </svg>
  {!user ? (
  // Auth still loading — skeleton
  <div className="absolute inset-0 m-[4px] rounded-full bg-zinc-700 animate-pulse" />
) : user.photoURL ? (
  <Image
    src={user.photoURL}
    alt="profile"
    width={32}
    height={32}
    className="absolute rounded-full object-cover"
    style={{ top: 4, left: 4, width: 32, height: 32 }}
  />
) : (
  <div className="absolute rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold text-sm"
    style={{ top: 4, left: 4, width: 32, height: 32 }}>
    {(user.displayName || user.email || "U").charAt(0).toUpperCase()}
  </div>
)}
</button>

          {showProfile && (
            <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-zinc-900 border border-white/10 overflow-hidden shadow-xl z-50">
              <button
               onClick={async () => {
  await logout();
  router.push("/login");
}}
                className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-red-500/20 transition-colors"
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}