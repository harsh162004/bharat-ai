"use client";
import Header from "./Header";
import LearningHub from "../chat/LearningHub";
import Sidebar from "../sidebar/Sidebar";
import BottomNav from "./BottomNav";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";

import {
  GraduationCap,
  Search,
  Mic2,
  Brain,
  MessageSquare,
  Trophy,
  Menu,
  Bell,
  ArrowUpRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy, doc, writeBatch } from "firebase/firestore";

export default function MainLayout() {
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const router = useRouter();
  const { user } = useAuth();
  const [isMobile, setIsMobile] = useState(false);
  const [showLearningHub, setShowLearningHub] = useState(false);
  const [autoCommand, setAutoCommand] = useState<{
    agent: string;
    message: string;
  } | null>(null);

  // Mobile notification state
  const [notifications, setNotifications] = useState<{id: string; title: string; message: string; type: string; read: boolean}[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCommands, setShowCommands] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showLogoMenu, setShowLogoMenu] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setAutoCommand(detail);
      setShowLearningHub(true);
    };

    window.addEventListener("bharat-command", handler);

    return () => {
      window.removeEventListener("bharat-command", handler);
    };
  }, []);

  // Fetch notifications for mobile
  useEffect(() => {
    if (!user || !isMobile) return;
    const fetchNotifs = async () => {
      const q = query(collection(db, "users", user.uid, "notifications"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      setNotifications(snap.docs.map(d => ({ id: d.id, ...(d.data() as { title: string; message: string; type: string; read: boolean }) })));
    };
    fetchNotifs();
  }, [user, isMobile]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = async () => {
    if (!user) return;
    const batch = writeBatch(db);
    notifications.filter(n => !n.read).forEach(n => {
      batch.update(doc(db, "users", user.uid, "notifications", n.id), { read: true });
    });
    await batch.commit();
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearAllNotifs = async () => {
    if (!user) return;
    const batch = writeBatch(db);
    notifications.forEach(n => {
      batch.delete(doc(db, "users", user.uid, "notifications", n.id));
    });
    await batch.commit();
    setNotifications([]);
  };

  // Click outside to close notifications
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowCommands(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfile(false);
      }
      if (logoRef.current && !logoRef.current.contains(e.target as Node)) {
        setShowLogoMenu(false);
      }
    };
   document.addEventListener("mousedown", handleClickOutside);
document.addEventListener("touchstart", handleClickOutside as EventListener);
return () => {
  document.removeEventListener("mousedown", handleClickOutside);
  document.removeEventListener("touchstart", handleClickOutside as EventListener);
};
  }, []);

  const desktopCards = [
    {
      title: "Learning Hub for Students",
      icon: <GraduationCap size={20} className="text-yellow-400" />,
    },
    {
      title: "Deep Research",
      icon: <Search size={22} className="text-green-400" />,
    },
    {
      title: "Voice Assistant",
      icon: <Mic2 size={20} className="text-purple-400" />,
    },
    {
      title: "Study Tools",
      icon: <Brain size={22} className="text-blue-400" />,
    },
  ];

  const mobileCards = [
    {
      title: "Learning Hub",
      desc: "AI Classroom",
      icon: <GraduationCap size={20} className="text-yellow-400" />,
      action: () => setShowLearningHub(true),
    },
    {
      title: "Chat",
      desc: "General AI",
      icon: <MessageSquare size={20} className="text-blue-400" />,
      action: () => router.push("/chat"),
    },
    {
      title: "Viva Practice",
      desc: "Interview mode",
      icon: <Mic2 size={20} className="text-purple-400" />,
      action: () => {
        const event = new CustomEvent("bharat-command", {
          detail: { agent: "viva", message: "Start viva practice" },
        });
        window.dispatchEvent(event);
      },
    },
    {
      title: "Challenge Arena",
      desc: "Quiz + XP",
      icon: <Trophy size={20} className="text-orange-400" />,
      action: () => {
        const event = new CustomEvent("bharat-command", {
          detail: { agent: "challenge", message: "Open challenge arena" },
        });
        window.dispatchEvent(event);
      },
    },
  ];

  const userInitial = (user?.displayName || user?.email || "U").charAt(0).toUpperCase();

 if (showLearningHub) {
  return (
    <div className="flex h-screen bg-black text-white overflow-hidden">
      {!isMobile && <Sidebar />}
        <main className="flex-1 relative overflow-hidden flex flex-col">
          <LearningHub
            onBack={() => {
              setShowLearningHub(false);
              setAutoCommand(null);
            }}
            autoCommand={autoCommand}
          />
        </main>
      </div>
    );
  }

  // ─── DESKTOP LAYOUT ───
  if (!isMobile) {
    return (
      <div className="flex h-screen bg-black text-white overflow-hidden">
        <Sidebar />

        <main className="flex-1 relative overflow-hidden flex flex-col">
          <Header onLearningHubClick={() => setShowLearningHub(true)} />

          {/* Background Glow */}
          <div className="absolute inset-0">
            <div className="absolute top-20 left-20 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl animate-pulse" />
            <div className="absolute bottom-20 right-20 h-96 w-96 rounded-full bg-green-500/10 blur-3xl animate-pulse" />
            <div className="absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-3xl animate-pulse" />
          </div>

          <div
            className="relative z-10 flex flex-col items-center h-full px-10"
            style={{ paddingTop: "0.5cm", paddingBottom: "0.5cm", justifyContent: "space-evenly" }}
          >
            <div className="flex flex-col items-center gap-3">
              <motion.div
                animate={{ y: [0, -12, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              >
                <Image
                  src="/logo.png"
                  alt="Bharat AI"
                  width={140}
                  height={140}
                  priority
                  style={{ width: "auto", height: "auto" }}
                />
              </motion.div>

              <motion.h2
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="text-2xl font-semibold bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent"
              >
                Bharat AI - Intelligent Research Platform
              </motion.h2>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-zinc-400 text-lg"
              >
                Research • Create • Analyze • Learn
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="grid grid-cols-2 gap-4 w-full max-w-4xl"
            >
              {desktopCards.map((card, index) => (
                <motion.div
                  key={index}
                  whileHover={{ scale: 1.03, y: -5 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                      {card.icon}
                    </div>
                    <h3 className="text-xl font-semibold">{card.title}</h3>
                  </div>
                  <p className="mt-2 text-zinc-400 text-sm">
                    Open workspace and start interacting.
                  </p>
                </motion.div>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="flex gap-3"
            >
              <div className="px-4 py-2 rounded-full border border-green-500/20 bg-green-500/10 text-green-400 text-sm">
                ● AI Online
              </div>
              <div className="px-4 py-2 rounded-full border border-blue-500/20 bg-blue-500/10 text-blue-400 text-sm">
                ● Voice Ready
              </div>
              <div className="px-4 py-2 rounded-full border border-purple-500/20 bg-purple-500/10 text-purple-400 text-sm">
                ● Research Enabled
              </div>
            </motion.div>

            {/* Clickable Start Chat Area */}
            <div
              onClick={() => router.push("/chat")}
              className="w-full max-w-5xl rounded-3xl border border-white/20 bg-white/5 backdrop-blur-xl p-5 cursor-pointer transition-all duration-300 group hover:border-transparent"
              style={{
                backgroundImage: "none",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "0 0 0 2px transparent";
                (e.currentTarget as HTMLDivElement).style.border = "2px solid transparent";
                (e.currentTarget as HTMLDivElement).style.backgroundImage =
                  "linear-gradient(black, black), linear-gradient(90deg, #f97316, #ffffff, #4ade80)";
                (e.currentTarget as HTMLDivElement).style.backgroundOrigin = "border-box";
                (e.currentTarget as HTMLDivElement).style.backgroundClip = "padding-box, border-box";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.backgroundImage = "none";
                (e.currentTarget as HTMLDivElement).style.border = "1px solid rgba(255,255,255,0.2)";
              }}
            >
              <p className="text-zinc-400 text-center text-lg group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-orange-400 group-hover:via-white group-hover:to-green-400 transition-all duration-300">
                Click here to start chatting with Bharat AI...
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ─── MOBILE LAYOUT ───
  return (
    <div className="relative flex flex-col h-screen w-screen bg-black text-white overflow-hidden">
      {/* Background Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute bottom-20 left-10 w-48 h-48 rounded-full bg-green-500/8 blur-3xl" />
     <div className="absolute bottom-20 -right-8 w-48 h-48 rounded-full bg-blue-500/8 blur-3xl" />
      </div>
      {/* Mobile Top Navbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black z-20 shrink-0">
        {/* Hamburger Menu */}
      <button onClick={() => setShowMobileSidebar(true)} className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors cursor-pointer touch-manipulation">
  <Menu size={22} className="text-zinc-300" />
</button>

        {/* Branded Pill with Shimmer - Clickable Logo Menu */}
        <div className="relative" ref={logoRef}>
          <button 
            onClick={() => setShowLogoMenu(!showLogoMenu)}
            className="flex items-center gap-2.5 px-4 py-2 rounded-full text-sm font-semibold border border-white/20 overflow-hidden relative cursor-pointer touch-manipulation"
          >
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-orange-400 to-green-400 flex items-center justify-center text-xs font-bold text-black">
              B
            </div>
            <span 
              className="bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent relative"
              style={{
                backgroundSize: "200% 100%",
                animation: "shimmer 2s linear infinite",
              }}
            >
              Bharat AI
            </span>
          </button>

          {/* Logo Dropdown - No Profile/Settings */}
          {showLogoMenu && (
            <div className="absolute left-1/2 -translate-x-1/2 top-12 mt-2 w-64 rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl z-50 overflow-hidden">
              {/* App Info */}
              <div className="px-4 py-4 border-b border-white/10 text-center">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-green-400 flex items-center justify-center text-sm font-bold text-black mx-auto mb-2">
                  B
                </div>
                <p className="text-white font-semibold text-sm">Bharat AI</p>
                <p className="text-zinc-500 text-xs mt-0.5">Intelligent Research Platform</p>
              </div>

              {/* Menu Items - Only non-profile options */}
              <div className="py-1">
                <button 
                  onClick={() => { setShowLogoMenu(false); setShowLearningHub(true); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                    <GraduationCap size={16} className="text-yellow-400" />
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">Learning Hub</p>
                    <p className="text-zinc-500 text-xs">AI Classroom</p>
                  </div>
                </button>

                <button 
                  onClick={() => { setShowLogoMenu(false); router.push("/chat"); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">Chat</p>
                    <p className="text-zinc-500 text-xs">Start a conversation</p>
                  </div>
                </button>

                <button 
                  onClick={() => { setShowLogoMenu(false); router.push("/viva"); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                    <Mic2 size={16} className="text-purple-400" />
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">Viva Practice</p>
                    <p className="text-zinc-500 text-xs">Oral examination</p>
                  </div>
                </button>

                <div className="mx-4 my-1 h-px bg-white/5" />

                <button 
                  onClick={() => { setShowLogoMenu(false); router.push("/upgrade"); }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                >
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500/20 to-green-500/20 flex items-center justify-center">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-orange-400"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                  </div>
                  <div>
                    <p className="text-orange-400 text-sm font-medium">Upgrade Plan</p>
                    <p className="text-zinc-500 text-xs">Unlock premium features</p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Icons - Bell + Real Avatar */}
        <div className="flex items-center gap-2.5">
          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button 
              onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs) markAllRead(); }}
              className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors relative cursor-pointer touch-manipulation"
            >
              <Bell size={20} className="text-zinc-300" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-orange-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {/* Mobile Notifications Panel */}
            {showNotifs && (
              <div className="absolute right-0 top-12 w-80 rounded-2xl border border-white/10 bg-zinc-900 shadow-xl z-50 max-h-96 overflow-y-auto">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <p className="text-white font-semibold text-sm">Notifications</p>
                  <div className="flex items-center gap-2">
                    {notifications.length > 0 && (
                      <button
                        onClick={clearAllNotifs}
                        className="text-red-400 hover:text-red-300 text-xs px-2 py-1 rounded-lg hover:bg-red-500/10 transition cursor-pointer touch-manipulation"
                      >
                        Clear all
                      </button>
                    )}
                    <button onClick={() => setShowNotifs(false)} className="text-zinc-500 hover:text-white text-xs cursor-pointer touch-manipulation">✕</button>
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

          {/* Real User Avatar + Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button 
              onClick={() => setShowProfile(!showProfile)}
              className="relative w-10 h-10 flex items-center justify-center hover:opacity-90 transition cursor-pointer touch-manipulation"
            >
              <svg
                className="absolute inset-0 animate-spin"
                style={{ animationDuration: "2s" }}
                viewBox="0 0 40 40"
                fill="none"
              >
                <circle
                  cx="20" cy="20" r="18"
                  stroke="url(#tricolorMobile)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="100 0"
                />
                <defs>
                  <linearGradient id="tricolorMobile" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f97316" />
                    <stop offset="50%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#4ade80" />
                  </linearGradient>
                </defs>
              </svg>
              {!user ? (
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
                  {userInitial}
                </div>
              )}
            </button>

            {/* Profile Dropdown */}
            {showProfile && (
              <div className="absolute right-0 top-12 w-72 rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl z-50 overflow-hidden">
                {/* User Info Header */}
                <div className="px-4 py-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="relative w-12 h-12 shrink-0">
                      <svg className="absolute inset-0 animate-spin" style={{ animationDuration: "3s" }} viewBox="0 0 48 48" fill="none">
                        <circle cx="24" cy="24" r="22" stroke="url(#tricolorDropdown)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="100 0" />
                        <defs>
                          <linearGradient id="tricolorDropdown" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#f97316" />
                            <stop offset="50%" stopColor="#ffffff" />
                            <stop offset="100%" stopColor="#4ade80" />
                          </linearGradient>
                        </defs>
                      </svg>
                      {!user ? (
                        <div className="absolute inset-0 m-[3px] rounded-full bg-zinc-700 animate-pulse" />
                      ) : user.photoURL ? (
                        <Image src={user.photoURL} alt="profile" width={38} height={38} className="absolute rounded-full object-cover" style={{ top: 5, left: 5, width: 38, height: 38 }} />
                      ) : (
                        <div className="absolute rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold text-base" style={{ top: 5, left: 5, width: 38, height: 38 }}>
                          {userInitial}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-white font-semibold text-sm truncate">{user?.displayName || "User"}</p>
                      <p className="text-zinc-500 text-xs truncate">{user?.email || "No email"}</p>
                    </div>
                  </div>
                  {/* Plan Badge */}
                  <div className="mt-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-orange-500/20 to-green-500/20 border border-orange-500/30 text-orange-400 text-[10px] font-bold tracking-wider uppercase">
                      Free Plan
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-500 text-[10px] font-medium">
                      {user?.emailVerified ? "Verified" : "Unverified"}
                    </span>
                  </div>
                </div>

                {/* Menu Items */}
                <div className="py-1">
                  <button 
                    onClick={() => { router.push("/profile"); setShowProfile(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-400"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">Profile</p>
                      <p className="text-zinc-500 text-xs">Manage your account</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => { router.push("/settings"); setShowProfile(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-400"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.1a2 2 0 0 1-1-1.72v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">Settings</p>
                      <p className="text-zinc-500 text-xs">App preferences</p>
                    </div>
                  </button>

                  <div className="mx-4 my-1 h-px bg-white/5" />

                  <button 
                    onClick={() => { router.push("/upgrade"); setShowProfile(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
                  >
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500/20 to-green-500/20 flex items-center justify-center">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-orange-400"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                    </div>
                    <div>
                      <p className="text-orange-400 text-sm font-medium">Upgrade Plan</p>
                      <p className="text-zinc-500 text-xs">Unlock premium features</p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Search Bar with Command Palette */}
      <div className="px-4 py-2 shrink-0 relative" ref={searchRef}>
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-white/10 bg-[#0f0f0f] focus-within:border-orange-500/50 transition cursor-text">
          <Search size={18} className="text-zinc-500 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setShowCommands(true); }}
            onFocus={() => setShowCommands(true)}
            placeholder="Search or type / for commands..."
            className="bg-transparent outline-none text-sm text-white placeholder-zinc-500 flex-1"
          />
          <div className="px-2 py-0.5 rounded-md bg-[#1a1a1a] border border-[#2a2a2a] text-[10px] text-zinc-500 font-mono shrink-0">
            /cmd
          </div>
        </div>

        {/* Mobile Command Palette Dropdown */}
        {showCommands && (
          <div className="absolute top-14 left-4 right-4 bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl z-50 max-h-[280px] overflow-y-auto">
            <p className="text-[10px] text-zinc-500 px-4 pt-3 pb-1 uppercase tracking-wider">
              {searchQuery.startsWith("/") ? "Commands" : searchQuery ? "Quick Actions" : "Suggestions"}
            </p>
            {[
              { cmd: "/learn", label: "Learn a Topic", agent: "teacher", emoji: "📚" },
              { cmd: "/quiz", label: "Create Quiz", agent: "exam_coach", emoji: "🧠" },
              { cmd: "/notes", label: "Generate Notes", agent: "teacher", emoji: "📝" },
              { cmd: "/research", label: "Research Topic", agent: "research_assistant", emoji: "🔬" },
              { cmd: "/project", label: "Build Project", agent: "research_assistant", emoji: "🚀" },
              { cmd: "/code", label: "Coding Practice", agent: "coding_mentor", emoji: "💻" },
              { cmd: "/career", label: "Career Advice", agent: "career_guide", emoji: "🎯" },
              { cmd: "/interview", label: "Interview Prep", agent: "exam_coach", emoji: "🎤" },
            ].filter(c => searchQuery.startsWith("/") ? c.cmd.startsWith(searchQuery.split(" ")[0]) : true).map((c, i) => (
              <button
                key={i}
                onClick={() => {
                  const topic = searchQuery.includes(" ") ? searchQuery.split(" ").slice(1).join(" ") : "";
                  const message = topic ? `${c.label} on ${topic}` : c.label;
                  setSearchQuery("");
                  setShowCommands(false);
                  setShowLearningHub(true);
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent("bharat-command", {
                      detail: { agent: c.agent, message }
                    }));
                  }, 800);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition text-left cursor-pointer touch-manipulation"
              >
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-lg">
                  {c.emoji}
                </div>
                <div>
                  <p className="text-white text-sm font-medium">{c.label}</p>
                  <p className="text-zinc-500 text-xs">{c.cmd}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Content - No Scroll */}
      <div className="flex-1 flex flex-col px-4 overflow-hidden">
        {/* Mobile Hero */}
        <div className="flex flex-col items-center gap-1 py-0.5 shrink-0">
          {/* Logo */}
          <Image
            src="/logo.png"
            alt="Bharat AI"
            width={64}
            height={64}
            priority
            style={{ width: "auto", height: "auto" }}
          />

          <h2 className="text-lg font-semibold bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent text-center">
            Bharat AI
          </h2>
          <p className="text-zinc-500 text-[10px] tracking-[0.25em] uppercase">
            INTELLIGENT RESEARCH PLATFORM
          </p>

          {/* Pills */}
          <div className="flex gap-2 mt-1 flex-wrap justify-center">
            <div className="px-3 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5"
              style={{ background: "rgba(74,222,128,0.15)", border: "1px solid rgba(74,222,128,0.3)", color: "#4ade80" }}>
              <span className="w-2 h-2 rounded-full bg-green-400" /> AI Online
            </div>
            <div className="px-3 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5"
              style={{ background: "rgba(96,165,250,0.15)", border: "1px solid rgba(96,165,250,0.3)", color: "#60a5fa" }}>
              <span className="w-2 h-2 rounded-full bg-blue-400" /> Voice Ready
            </div>
            <div className="px-3 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5"
              style={{ background: "rgba(249,115,22,0.15)", border: "1px solid rgba(249,115,22,0.3)", color: "#f97316" }}>
              <span className="w-2 h-2 rounded-full bg-orange-400" /> Research On
            </div>
          </div>
        </div>

        {/* Mobile Cards Grid */}
    {/* Mobile Cards Grid */}
<div className="flex gap-2 flex-1 min-h-0 items-center justify-center w-full">
  <div className="flex flex-col gap-2 flex-1">
    {mobileCards.slice(0, 2).map((card, index) => (
      <motion.div
        key={index}
        whileTap={{ scale: 0.96 }}
        onClick={card.action}
        className="rounded-2xl p-4 cursor-pointer flex flex-col items-center justify-center gap-2.5 text-center touch-manipulation aspect-square max-h-[140px]"
        style={{ backgroundColor: "#111111", border: "1px solid #1a1a1a" }}
      >
        <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.05)" }}>
          {card.icon}
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <h3 className="text-[13px] font-semibold text-white leading-tight">{card.title}</h3>
          <p className="text-zinc-600 text-[10px] leading-tight">{card.desc}</p>
        </div>
      </motion.div>
    ))}
  </div>
  <div className="flex flex-col gap-2 flex-1">
    {mobileCards.slice(2, 4).map((card, index) => (
      <motion.div
        key={index}
        whileTap={{ scale: 0.96 }}
        onClick={card.action}
        className="rounded-2xl p-4 cursor-pointer flex flex-col items-center justify-center gap-2.5 text-center touch-manipulation aspect-square max-h-[140px]"
        style={{ backgroundColor: "#111111", border: "1px solid #1a1a1a" }}
      >
        <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.05)" }}>
          {card.icon}
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <h3 className="text-[13px] font-semibold text-white leading-tight">{card.title}</h3>
          <p className="text-zinc-600 text-[10px] leading-tight">{card.desc}</p>
        </div>
      </motion.div>
    ))}
  </div>
</div>
        {/* Mobile CTA - with glow effect like desktop */}
        <div className="py-2 shrink-0">
          <div
            onClick={() => router.push("/chat")}
           className="flex items-center justify-between px-5 py-4 rounded-2xl cursor-pointer transition-all duration-300 hover:shadow-[0_0_20px_rgba(249,115,22,0.15)] touch-manipulation"
            style={{
              backgroundColor: "#0f0f0f",
              border: "1px solid #1e1e1e",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLDivElement).style.border = "1px solid transparent";
              (e.currentTarget as HTMLDivElement).style.backgroundImage = "linear-gradient(#0f0f0f, #0f0f0f), linear-gradient(90deg, #f97316, #ffffff, #4ade80)";
              (e.currentTarget as HTMLDivElement).style.backgroundOrigin = "border-box";
              (e.currentTarget as HTMLDivElement).style.backgroundClip = "padding-box, border-box";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLDivElement).style.backgroundImage = "none";
              (e.currentTarget as HTMLDivElement).style.border = "1px solid #1e1e1e";
            }}
          >
           <p className="text-zinc-400 text-base leading-tight">
              Chat with{" "}
              <span className="bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent font-semibold">
                Bharat AI
              </span>
            </p>
            <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 ml-3"
              style={{
                background: "linear-gradient(135deg, #f97316, #4ade80)",
              }}
            >
              <ArrowUpRight size={16} className="text-black" />
            </div>
          </div>
        </div>
      </div>
 {/* Mobile Sidebar Drawer */}
<AnimatePresence>
  {showMobileSidebar && (
    <motion.div
      className="fixed inset-0 z-50 flex"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => setShowMobileSidebar(false)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      />
      <motion.div
        className="relative w-80 h-full bg-zinc-950 z-10 overflow-y-auto overflow-x-hidden"
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        <Sidebar forceShow={true} onClose={() => setShowMobileSidebar(false)} />
      </motion.div>
    </motion.div>
  )}
</AnimatePresence>
      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}