"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  FileText,
  Mic,
  Plus,
  ChevronDown,
  Menu,
  Search,
  Settings,
  LogOut,
  User,
  Bell,
  Palette,
  Shield,
} from "lucide-react";
import {
  MessageCircle,
  GraduationCap,
  Mic2,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { loadChats, deleteChat, renameChat } from "../../../src/lib/firestore";
import { toast } from "sonner";
import VivaPractice from "../chat/VivaPractice";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ChallengeArena from "../chat/ChallengeArena";

interface SidebarProps {
  forceShow?: boolean;
  onClose?: () => void;
  session?: {
    user?: {
      name?: string;
      email?: string;
      image?: string;
    };
  };
}

interface Chat {
  id: string;
  title: string;
}

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  collapsed: boolean;
  onClick?: () => void;
}

export default function Sidebar({ session, forceShow, onClose }: SidebarProps) {
  const { user: authUser, logout } = useAuth();
  const router = useRouter();
  const [editingChat, setEditingChat] = useState<string | null>(null);
  const [showLearningPopup, setShowLearningPopup] = useState(false);
  const [showViva, setShowViva] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);
  const [activeChatMenu, setActiveChatMenu] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const displayName = authUser?.displayName || authUser?.email?.split("@")[0] || "User";
  const email = authUser?.email || "";
  const photoURL = authUser?.photoURL || null;
  const initial = displayName.charAt(0).toUpperCase();

  const [showUploads, setShowUploads] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
 const [chats, setChats] = useState<Chat[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [theme, setTheme] = useState("dark");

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
    if (!authUser) return;
    loadChats(authUser.uid).then(setChats).catch(console.error);
  }, [authUser]);

  const anim = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.25, delay: 0.2 },
  };

  return (
    <>
      <motion.aside
animate={forceShow ? { width: "100%" } : { width: collapsed ? 100 : 320 }}  
 transition={{
          type: "spring",
          stiffness: 150,
          damping: 22,
          mass: 0.9,
        }}
       className={`${forceShow ? "flex" : "hidden md:flex"} border-r border-white/10 bg-zinc-950/80 backdrop-blur-xl p-4 flex-col h-screen overflow-visible`}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <AnimatePresence mode="wait">
            {(forceShow || !collapsed) && (
              <motion.h1 {...anim} className="text-2xl font-bold bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent truncate">
                Bharat AI
              </motion.h1>
            )}
          </AnimatePresence>
          <button
            onClick={() => {
              if (forceShow) {
                // Mobile drawer - close it
                onClose?.();
              } else {
                if (!collapsed) {
                  setShowUploads(false);
                  setShowSettings(false);
                }
                setCollapsed(!collapsed);
              }
            }}
            className="p-2 rounded-lg hover:bg-white/10 text-white"
          >
            <motion.div
              animate={{ rotate: collapsed ? 0 : 180 }}
              transition={{ duration: 0.25 }}
            >
              <Menu size={20} />
            </motion.div>
          </button>
        </div>

        {/* New Chat Button */}
        <button
          onClick={() => {
            localStorage.setItem(`sessionId_${authUser?.uid}`, crypto.randomUUID());
            toast.success("New chat created");
            window.location.reload();
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white py-3 font-medium hover:scale-[1.03] transition shadow-lg mb-6"
        >
          <Plus size={18} />
          <AnimatePresence mode="wait">
            {(forceShow || !collapsed) && (
              <motion.span {...anim}>
                New Chat
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        {/* Main Nav */}
  <div className={`flex flex-col gap-2 overflow-y-auto scrollbar-none ${forceShow ? "flex-1" : ""}`}>

 <NavItem
  icon={
    <div className="w-10 h-10 rounded-xl bg-blue-500/25 flex items-center justify-center">
      <MessageCircle size={20} className="text-blue-300" />
    </div>
  }
  label="Chat"
  subtitle="General AI"
  collapsed={collapsed}
  forceShow={forceShow}
  onClick={() => router.push("/chat")}
  onClose={onClose}
/>

<NavItem
  icon={
    <div className="w-10 h-10 rounded-xl bg-yellow-500/25 flex items-center justify-center">
      <GraduationCap size={20} className="text-yellow-300" />
    </div>
  }
  label="AI Classroom"
  subtitle="Learning Hub"
  collapsed={collapsed}
  forceShow={forceShow}
  onClick={() => setShowLearningPopup(true)}
  onClose={onClose}
/>
<NavItem
  icon={
    <div className="w-10 h-10 rounded-xl bg-purple-500/25 flex items-center justify-center">
      <Mic2 size={20} className="text-purple-300" />
    </div>
  }
  label="Viva Practice"
  subtitle="Interview / Viva Mode"
  collapsed={collapsed}
  forceShow={forceShow}
  onClick={() => setShowViva(true)}
  onClose={onClose}
/>

<NavItem
  icon={
    <div className="w-10 h-10 rounded-xl bg-orange-500/25 flex items-center justify-center">
      <Trophy size={20} className="text-orange-300" />
    </div>
  }
  label="Challenge Arena"
  subtitle="Quiz + XP + Timer"
  collapsed={collapsed}
  forceShow={forceShow}
  onClick={() => setShowChallenge(true)}
  onClose={onClose}
/>
</div>

        {/* Search & Recent */}
        <AnimatePresence mode="wait">
          {(forceShow || !collapsed) && (
            <motion.div {...anim} className="mt-4 mb-6">
              <div className="flex items-center gap-2 bg-white/5 p-2 rounded-lg mb-4 text-zinc-400">
                <Search size={16} />
                <input
                  className="bg-transparent text-sm w-full outline-none text-white placeholder-zinc-500"
                  placeholder="Search chats..."
                  onChange={(e) => {
                    const val = e.target.value.toLowerCase();
                    if (!val) {
                      loadChats(authUser!.uid).then(setChats);
                    } else {
                      setChats((prev) => prev.filter((c) => c.title.toLowerCase().includes(val)));
                    }
                  }}
                />
              </div>
              <p className="text-xs uppercase text-zinc-500 mb-2 px-2">Recent Chats</p>
              <div className={`space-y-1 overflow-y-auto ${forceShow ? "max-h-32" : "max-h-56"}`}>
                {chats.map((chat) => (
                  <div
                    key={chat.id}
                    className="group flex items-center justify-between p-2 rounded-lg hover:bg-white/5 text-sm text-zinc-400 hover:text-white overflow-hidden"
                  >
                    {editingChat === chat.id ? (
                      <input
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === "Enter") {
                            await renameChat(authUser!.uid, chat.id, newTitle);
                            setChats((prev) =>
                              prev.map((c) =>
                                c.id === chat.id
                                  ? { ...c, title: newTitle }
                                  : c
                              )
                            );
                            setEditingChat(null);
                            toast.success("Chat renamed successfully");
                          }
                        }}
                        className="bg-zinc-800 text-white px-2 py-1 rounded w-full"
                        autoFocus
                      />
                    ) : (
                      <span
                        className="truncate flex-1 cursor-pointer"
                        onClick={() => {
                          if (activeChatMenu === chat.id) {
                            // second tap — open the chat
                            localStorage.setItem(`sessionId_${authUser?.uid}`, chat.id);
                            window.location.reload();
                          } else {
                            // first tap — show buttons
                            setActiveChatMenu(chat.id);
                          }
                        }}
                      >
                        🗨 {chat.title}
                      </span>
                    )}
                    <button
                      onClick={() => {
                        setEditingChat(chat.id);
                        setNewTitle(chat.title);
                      }}
                      className={`md:opacity-0 md:group-hover:opacity-100 ${activeChatMenu === chat.id ? "opacity-100" : "opacity-0 md:opacity-0"} text-blue-400 hover:text-blue-300 transition px-2 flex-shrink-0`}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={async () => {
                        await deleteChat(authUser!.uid, chat.id);
                        setChats((prev) =>
                          prev.filter((c) => c.id !== chat.id)
                        );
                        toast.success("Chat deleted");
                      }}
                      className={`md:opacity-0 md:group-hover:opacity-100 ${activeChatMenu === chat.id ? "opacity-100" : "opacity-0 md:opacity-0"} text-red-400 hover:text-red-300 transition px-2 flex-shrink-0`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      {/* Footer */}
       <div className={`mt-auto pt-4 border-t border-white/10 relative ${forceShow ? "pb-4" : ""}`}>

     

          <div
            onClick={() => setShowSettings(!showSettings)}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/10 transition"
          >
          <div className="relative w-10 h-10 flex-shrink-0 flex items-center justify-center">
  <svg
    className="absolute inset-0 animate-spin"
    style={{ animationDuration: "2s" }}
    viewBox="0 0 40 40"
    fill="none"
  >
    <circle
      cx="20" cy="20" r="18"
      stroke="url(#tricolor2)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="100 0"
    />
                <defs>
                  <linearGradient id="tricolor2" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f97316" />
                    <stop offset="50%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#4ade80" />
                  </linearGradient>
                </defs>
              </svg>
           {!authUser ? (
  <div className="absolute rounded-full bg-zinc-700 animate-pulse"
    style={{ top: 4, left: 4, width: 32, height: 32 }} />
) : photoURL ? (
  <Image
    src={photoURL}
    alt={displayName}
    width={32}
    height={32}
    className="absolute rounded-full object-cover"
    style={{ top: 4, left: 4, width: 32, height: 32 }}
  />
) : (
  <div className="absolute rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold text-sm"
    style={{ top: 4, left: 4, width: 32, height: 32 }}>
    {initial}
  </div>
)}
            </div>

            <AnimatePresence mode="wait">
              {(forceShow || !collapsed) && (
                <motion.div {...anim} className="flex-1 text-left overflow-hidden">
                  <p className="text-sm font-medium text-white truncate">{displayName}</p>
                  <p className="text-xs text-zinc-500 truncate">{email}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {(forceShow || !collapsed) && <ChevronDown size={16} className="text-zinc-400 flex-shrink-0" />}
          </div>

          {(forceShow || !collapsed) && (
            <p className="text-[10px] text-zinc-600 text-center mt-2">Bharat AI v1.0</p>
          )}
        </div>
      </motion.aside>
    <AnimatePresence>
      {showSettings && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-26 left-4 w-[210px] bg-zinc-800/95 backdrop-blur-xl border border-white/10 rounded-2xl p-2 shadow-2xl z-50"
        >
          <div className="px-3 py-3 border-b border-white/10">
            <p className="text-sm font-medium text-white truncate">{displayName}</p>
            <p className="text-xs text-zinc-500 truncate">{email}</p>
          </div>
          {[
            { icon: <User size={16} />, label: "Profile", action: () => { setShowProfile(true); setShowSettings(false); } },
            { icon: <Palette size={16} />, label: "Theme", action: () => { setShowTheme(true); setShowSettings(false); } },
            { icon: <Bell size={16} />, label: "Notifications", action: () => { toast.info("Coming soon"); setShowSettings(false); } },
            { icon: <Shield size={16} />, label: "Account", action: () => { setShowAccount(true); setShowSettings(false); } },
          ].map(item => (
            <button key={item.label} onClick={item.action} className="w-full flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-white/10 rounded-xl text-white transition">
              <span className="text-zinc-400">{item.icon}</span>
              {item.label}
            </button>
          ))}
          <div className="my-1 border-t border-white/10" />
          <button
            onClick={async () => { 
  await logout(); 
  toast.success("Logged out"); 
  setShowSettings(false);
  router.push("/login");
}}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-red-500/10 rounded-xl text-red-400 transition"
          >
            <LogOut size={20} />
            Log out
          </button>
        </motion.div>
      )}
    </AnimatePresence>
    {showChallenge && (
  <div className="fixed inset-0 z-50">
    <ChallengeArena onBack={() => setShowChallenge(false)} />
  </div>
)}
{showViva && (
  <div className="fixed inset-0 z-50">
    <VivaPractice onBack={() => setShowViva(false)} />
  </div>
)}
{showLearningPopup && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
    <div className="bg-zinc-900 border border-white/10 rounded-2xl p-6 w-[280px] shadow-2xl">
      <p className="text-white font-bold text-lg mb-1">📚 AI Classroom</p>
      <p className="text-zinc-400 text-sm mb-5">Resume previous class or start fresh?</p>
      <div className="flex gap-3">
        <button
          onClick={() => {
            setShowLearningPopup(false);
            window.dispatchEvent(new CustomEvent("bharat-command", { detail: { agent: "teacher", message: "" } }));
          }}
          className="flex-1 py-2 rounded-xl bg-white/10 text-white text-sm hover:bg-white/20 transition"
        >
          Resume
        </button>
        <button
          onClick={() => {
            if (authUser) localStorage.removeItem(`learningSessionId_${authUser.uid}`);
            setShowLearningPopup(false);
            window.dispatchEvent(new CustomEvent("bharat-command", { detail: { agent: "teacher", message: "" } }));
          }}
          className="flex-1 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white text-sm transition"
        >
          New Class
        </button>
      </div>
    </div>
  </div>
)}




      {/* Profile Dialog */}
      <Dialog open={showProfile} onOpenChange={setShowProfile}>
        <DialogContent className="bg-zinc-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-zinc-400 text-sm">Name</p>
              <p>{displayName}</p>
            </div>
            <div>
              <p className="text-zinc-400 text-sm">Email</p>
              <p>{email}</p>
            </div>
            <div>
              <p className="text-zinc-400 text-sm">Status</p>
              <p className="text-green-400">Online</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Account Dialog */}
      <Dialog open={showAccount} onOpenChange={setShowAccount}>
        <DialogContent className="bg-zinc-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Account</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-zinc-400 text-sm">Plan</p>
              <p>Free</p>
            </div>
            <div>
              <p className="text-zinc-400 text-sm">Version</p>
              <p>Bharat AI v1.0</p>
            </div>
            <div>
              <p className="text-zinc-400 text-sm">Status</p>
              <p className="text-green-400">Active</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Theme Dialog */}
      <Dialog open={showTheme} onOpenChange={setShowTheme}>
        <DialogContent className="bg-zinc-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>🎨 Choose Theme</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <button
             onClick={() => {
  document.documentElement.classList.remove("tricolor");
  document.documentElement.classList.add("dark");
  setTheme("dark");
  localStorage.setItem("theme", "dark");
  toast.success("Bharat Dark Activated");
}}
              className="w-full rounded-xl border border-white/10 bg-white/5 p-4 text-left hover:bg-white/10"
            >
              🌙 Bharat Dark
            </button>

            <button
             onClick={() => {
  document.documentElement.classList.remove("dark");
  document.documentElement.classList.add("tricolor");
  setTheme("tricolor");
  localStorage.setItem("theme", "tricolor");
  toast.success("Bharat Tricolor Activated");
}}
              className="w-full rounded-xl border border-white/10 bg-gradient-to-r from-orange-500/20 via-white/5 to-green-500/20 p-4 text-left hover:opacity-90"
            >
              🇮🇳 Bharat Tricolor
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function NavItem({ icon, label, subtitle, collapsed, forceShow, onClick, onClose }: {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  collapsed: boolean;
  forceShow?: boolean;
  onClick?: () => void;
  onClose?: () => void;
}) {
  return (
    <div
    
      onClick={() => {
        onClick?.();
        if (forceShow) {
          setTimeout(() => onClose?.(), 120);
        }
      }}
     className={`flex items-center ${
  collapsed ? "justify-center w-full" : "gap-3"
} rounded-xl p-3 bg-white/5 text-zinc-300 hover:bg-white/10 hover:shadow-lg hover:shadow-orange-500/50 transition-all duration-300 cursor-pointer`}>
     {icon}
      {(forceShow || !collapsed) && (
        <div>
          <p className="text-sm font-medium text-white">{label}</p>
          {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
        </div>
      )}
    </div>
  );
}