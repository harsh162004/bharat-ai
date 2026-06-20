"use client";

import { useRouter, usePathname } from "next/navigation";
import { Home, GraduationCap, Mic2, User } from "lucide-react";
import { motion } from "framer-motion";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { getAuth, signOut } from "firebase/auth";
import Image from "next/image";

interface BottomNavProps {
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

const tabs = [
  { id: "home", label: "Home", icon: Home, href: "/" },
  { id: "learning", label: "Learning", icon: GraduationCap, href: "/learning" },
  { id: "viva", label: "Viva", icon: Mic2, href: "/viva" },
];

export default function BottomNav({ activeTab = "home", onTabChange }: BottomNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const [showProfile, setShowProfile] = useState(false);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const userInitial = (user?.displayName || user?.email || "U").charAt(0).toUpperCase();

  // Click outside to close profile dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside as EventListener);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside as EventListener);
    };
  }, []);

  const handleClick = (tab: typeof tabs[0]) => {
    if (onTabChange) onTabChange(tab.id);

    if (tab.id === "learning") {
      const event = new CustomEvent("bharat-command", {
        detail: { agent: "teacher", message: "Open learning hub" },
      });
      window.dispatchEvent(event);
      return;
    }

    router.push(tab.href);
  };

  const handleLogout = async () => {
    try {
      const auth = getAuth();
      await signOut(auth);
      setShowProfile(false);
      router.push("/login");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const isProfileActive = pathname === "/profile" || activeTab === "profile";

  return (
    <nav
      className="flex md:hidden items-center justify-around h-16 bg-[#080808] border-t border-[#1a1a1a] z-50 shrink-0"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {tabs.map((tab) => {
        const isActive = pathname === tab.href || activeTab === tab.id;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            onClick={() => handleClick(tab)}
            className="flex flex-col items-center justify-center gap-1 h-full flex-1 bg-transparent border-none outline-none cursor-pointer transition-colors relative"
            style={{
              color: isActive ? "#f97316" : "#444",
            }}
          >
            <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
            <span
              className="text-[10px] font-medium"
              style={{
                whiteSpace: "nowrap",
                display: "block",
              }}
            >
              {tab.label}
            </span>
            {isActive && (
              <motion.div
                layoutId="bottomNavIndicator"
                className="absolute bottom-1.5 w-1 h-1 rounded-full"
                style={{ background: "#f97316" }}
              />
            )}
          </button>
        );
      })}

      {/* Profile Button with Dropdown */}
      <div className="relative flex-1" ref={profileRef}>
        <button
          onClick={() => setShowProfile(!showProfile)}
          className="flex flex-col items-center justify-center gap-1 h-full w-full bg-transparent border-none outline-none cursor-pointer transition-colors relative"
          style={{
            color: isProfileActive ? "#f97316" : "#444",
          }}
        >
          <User size={22} strokeWidth={isProfileActive ? 2.5 : 2} />
          <span
            className="text-[10px] font-medium"
            style={{
              whiteSpace: "nowrap",
              display: "block",
            }}
          >
            Profile
          </span>
          {isProfileActive && (
            <motion.div
              layoutId="bottomNavIndicator"
              className="absolute bottom-1.5 w-1 h-1 rounded-full"
              style={{ background: "#f97316" }}
            />
          )}
        </button>

        {/* Profile Dropdown */}
        {showProfile && (
          <div className="absolute right-0 bottom-16 mb-2 w-72 rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl z-50 overflow-hidden">
            {/* User Info Header */}
            <div className="px-4 py-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 shrink-0">
                  <svg className="absolute inset-0 animate-spin" style={{ animationDuration: "3s" }} viewBox="0 0 48 48" fill="none">
                    <circle cx="24" cy="24" r="22" stroke="url(#tricolorBottomNav)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="100 0" />
                    <defs>
                      <linearGradient id="tricolorBottomNav" x1="0%" y1="0%" x2="100%" y2="0%">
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
                onClick={() => { setShowComingSoon(true); setShowProfile(false); }}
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

              <div className="mx-4 my-1 h-px bg-white/5" />

              {/* Logout Button */}
              <button 
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-500/10 transition text-left cursor-pointer touch-manipulation"
              >
                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-400"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                </div>
                <div>
                  <p className="text-red-400 text-sm font-medium">Logout</p>
                  <p className="text-zinc-500 text-xs">Sign out of your account</p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Coming Soon Popup */}
      {showComingSoon && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div 
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setShowComingSoon(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="relative mx-4 w-full max-w-sm rounded-3xl border border-white/10 bg-zinc-900 p-8 text-center shadow-2xl"
          >
            {/* Close button */}
            <button
              onClick={() => setShowComingSoon(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-400">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            {/* Icon */}
            <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500/20 to-green-500/20 border border-orange-500/20 flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-orange-400">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </div>

            {/* Title */}
            <h3 className="text-white text-lg font-bold mb-2">Coming Soon</h3>
            <p className="text-zinc-400 text-sm leading-relaxed">
              More models to upgrade<br />are on the way. Stay tuned!
            </p>

            {/* Decorative line */}
            <div className="mt-6 h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-orange-400 to-green-400"
                initial={{ width: "0%" }}
                animate={{ width: "60%" }}
                transition={{ duration: 1.5, ease: "easeOut" }}
              />
            </div>
            <p className="text-zinc-600 text-[10px] mt-2">Premium features in development</p>
          </motion.div>
        </div>
      )}
    </nav>
  );
}