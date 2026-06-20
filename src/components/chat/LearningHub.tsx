'use client';
import { useState, useRef, useEffect, useCallback } from "react";
import SyntaxHighlighter from "react-syntax-highlighter";
import { InlineMath, BlockMath } from "react-katex";
import "katex/dist/katex.min.css";

import { atomOneDark } from "react-syntax-highlighter/dist/esm/styles/hljs";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import {
  ArrowLeft, Send, BookOpen, Code, Target,
  Compass, Microscope, ChevronRight, Check, Repeat2,
  Copy, Volume2, Edit2, LucideIcon, StopCircle,
  Mic, MicOff, Timer, Trophy, BarChart2, Star,
  Zap, Flame, X, Bell, GraduationCap, School,
  Briefcase, Rocket, FileText, User, MessageCircle,
  ThumbsUp, ThumbsDown, Download, PartyPopper,
  ArrowUp, CornerDownLeft, Slash, Plus, Crown, MessageSquare,ClipboardList, HardDrive
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { db, auth } from "@/lib/firebase";
import {
  collection, addDoc, getDocs, query, orderBy,
  serverTimestamp, doc, getDoc, setDoc
} from "firebase/firestore";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, RadarChart, PolarGrid,
  PolarAngleAxis, Radar
} from "recharts";
import { jsPDF } from "jspdf";
declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
  interface SpeechRecognition extends EventTarget {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    start(): void;
    stop(): void;
    onresult: ((event: SpeechRecognitionEvent) => void) | null;
    onerror: ((event: Event) => void) | null;
    onend: (() => void) | null;
  }
  interface SpeechRecognitionEvent extends Event {
    readonly results: SpeechRecognitionResultList;
  }
}
// ── Types ─────────────────────────────────────────────────────
type AgentType = "teacher" | "coding_mentor" | "exam_coach" | "career_guide" | "research_assistant";
type Level = "school" | "college" | "competitive" | "professional";
type Step =
  | "welcome"
  | "setup"
  | "creating"
  | "loading"
  | "chat"
  | "dashboard";
type Board = "CBSE" | "SEBA" | "AHSEC" | "ICSE" | "ISC" | "State Board" | "Others";

interface Message {
  id: string;
  role: "user" | "agent";
  agentType?: AgentType;
  content: string;
  timestamp?: Date;  // ← added for timestamps
}

interface Profile {
  level: Level;
  classOrCourse: string;
  stream?: string;
  subjects: string[];
  board?: Board | string;
}

// ── Feature Types ──────────────────────────────────────────────
interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
}

interface QuizState {
  questions: QuizQuestion[];
  current: number;
  selected: number | null;
  answers: (number | null)[];
  timeLeft: number;
  phase: "loading" | "question" | "score";
  topicMsg: string;
}

interface LearningProgress {
  xp: number;
  level: number;
  streak: number;
  lastActiveDate: string;
  totalMessages: number;
  quizzesTaken: number;
  quizTotalScore: number;
  badges: string[];
  agentUsage: Record<AgentType, number>;
  subjectActivity: Record<string, number>;
  dailyActivity: { date: string; messages: number }[];
}

interface PomodoroState {
  phase: "idle" | "study" | "break";
  timeLeft: number;
  isRunning: boolean;
}

// ── XP / Level config ─────────────────────────────────────────
const LEVEL_NAMES = ["Beginner", "Scholar", "Expert", "Master", "Legend"];
const LEVEL_XP = [0, 200, 600, 1400, 3000];
const BADGE_ICONS: Record<string, LucideIcon> = {
  first_message: MessageCircle,
  ten_messages: MessageSquare,
  first_quiz: FileText,
  quiz_master: Trophy,
  streak_3: Flame,
  streak_7: Zap,
  all_agents: Compass,
  scholar: GraduationCap,
  legend: Crown,
};

// You'll need to add Crown to imports
const BADGES: { id: string; name: string; desc: string; condition: (p: LearningProgress) => boolean }[] = [
  { id: "first_message",   name: "First Step",      desc: "Sent your first message",          condition: p => p.totalMessages >= 1 },
  { id: "ten_messages",    name: "Chatterbox",       desc: "Sent 10 messages",                 condition: p => p.totalMessages >= 10 },
  { id: "first_quiz",      name: "Quiz Taker",       desc: "Completed your first quiz",        condition: p => p.quizzesTaken >= 1 },
  { id: "quiz_master",     name: "Quiz Master",      desc: "Completed 5 quizzes",              condition: p => p.quizzesTaken >= 5 },
  { id: "streak_3",        name: "On Fire",          desc: "3-day learning streak",            condition: p => p.streak >= 3 },
  { id: "streak_7",        name: "Unstoppable",      desc: "7-day learning streak",            condition: p => p.streak >= 7 },
  { id: "all_agents",      name: "Explorer",         desc: "Used all 5 agents",                condition: p => Object.keys(p.agentUsage).length >= 5 },
  { id: "scholar",         name: "Scholar",          desc: "Reached Scholar level",            condition: p => p.level >= 1 },
  { id: "legend",          name: "Legend",           desc: "Reached Legend level",             condition: p => p.level >= 4 },
];

function getLevelFromXP(xp: number): number {
  let lvl = 0;
  for (let i = LEVEL_XP.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_XP[i]) { lvl = i; break; }
  }
  return lvl;
}

function getXPForNextLevel(xp: number): { current: number; needed: number; pct: number } {
  const lvl = getLevelFromXP(xp);
  if (lvl >= LEVEL_XP.length - 1) return { current: xp, needed: xp, pct: 100 };
  const base = LEVEL_XP[lvl];
  const next = LEVEL_XP[lvl + 1];
  return { current: xp - base, needed: next - base, pct: Math.round(((xp - base) / (next - base)) * 100) };
}

// ── Agent Config ──────────────────────────────────────────────
const AGENTS: {
  id: AgentType; name: string; icon: LucideIcon;
  color: string; bg: string; desc: string;
}[] = [
  { id: "teacher",            name: "Teacher",            icon: BookOpen,   color: "text-blue-400",   bg: "bg-blue-500",   desc: "Explain concepts & notes" },
  { id: "coding_mentor",      name: "Coding Mentor",      icon: Code,       color: "text-purple-400", bg: "bg-purple-500", desc: "Programming & DSA" },
  { id: "exam_coach",         name: "Exam Coach",         icon: Target,     color: "text-orange-400", bg: "bg-orange-500", desc: "Study plans & mock tests" },
  { id: "career_guide",       name: "Career Guide",       icon: Compass,    color: "text-green-400",  bg: "bg-green-500",  desc: "Career & college advice" },
  { id: "research_assistant", name: "Research Assistant", icon: Microscope, color: "text-pink-400",   bg: "bg-pink-500",   desc: "Projects & assignments" },
];

// ── Setup Data ────────────────────────────────────────────────
const LEVEL_ICONS: Record<string, LucideIcon> = {
  school: School,
  college: GraduationCap,
  competitive: Trophy,
  professional: Briefcase,
};

const LEVELS = [
  { id: "school",       label: "School",           color: "from-blue-500 to-cyan-500" },
  { id: "college",      label: "College / Degree",  color: "from-purple-500 to-pink-500" },
  { id: "competitive",  label: "Competitive Exam",  color: "from-orange-500 to-red-500" },
  { id: "professional", label: "Professional",      color: "from-green-500 to-emerald-500" },
];

const BOARDS: Board[] = ["CBSE", "SEBA", "AHSEC", "ICSE", "ISC", "State Board", "Others"];
const SCHOOL_CLASSES = [
  "Class 1","Class 2","Class 3","Class 4","Class 5",
  "Class 6","Class 7","Class 8","Class 9","Class 10",
  "Class 11","Class 12",
];
const OPTIONS: Record<Level, string[]> = {
  school:       SCHOOL_CLASSES,
  college:      ["BCA","MCA","BTech","BSc","MSc","BBA","MBA","BA","MA","BCom","MCom","LLB","MBBS","BPharm","PhD"],
  competitive:  ["JEE","NEET","UPSC","SSC","Banking","CAT","GATE","NDA","CUET","CLAT","CTET","NET/JRF"],
  professional: ["Data Science","Web Development","AI/ML","Cloud Computing","Cybersecurity","DevOps","Digital Marketing","UI/UX Design"],
};
const STREAMS = ["Science", "Commerce", "Arts", "General"];
const AUTO_SUBJECTS: Record<string, string[]> = {
  "Class 1":  ["English","Mathematics","EVS","Hindi","Drawing"],
  "Class 2":  ["English","Mathematics","EVS","Hindi","Drawing"],
  "Class 3":  ["English","Mathematics","EVS","Hindi","General Knowledge"],
  "Class 4":  ["English","Mathematics","EVS","Hindi","General Knowledge","Computer Basics"],
  "Class 5":  ["English","Mathematics","Science","Social Studies","Hindi","Computer Basics"],
  "Class 6":  ["English","Mathematics","Science","Social Science","Hindi","Sanskrit/Assamese"],
  "Class 7":  ["English","Mathematics","Science","Social Science","Hindi","Sanskrit/Assamese"],
  "Class 8":  ["English","Mathematics","Science","Social Science","Hindi","Sanskrit/Assamese","Computer Science"],
  "Class 9":  ["English","Mathematics","Science (Physics, Chemistry, Biology)","Social Science","Hindi/Assamese","Computer Science"],
  "Class 10": ["English","Mathematics","Science (Physics, Chemistry, Biology)","Social Science","Hindi/Assamese","Computer Science"],
  "Class 11 Science":  ["Physics","Chemistry","Mathematics","Biology","English","Computer Science","Physical Education"],
  "Class 11 Commerce": ["Accountancy","Business Studies","Economics","Mathematics","English","Computer Science"],
  "Class 11 Arts":     ["History","Political Science","Geography","Sociology","Economics","English","Hindi/Assamese"],
  "Class 12 Science":  ["Physics","Chemistry","Mathematics","Biology","English","Computer Science","Physical Education"],
  "Class 12 Commerce": ["Accountancy","Business Studies","Economics","Mathematics","English","Computer Science"],
  "Class 12 Arts":     ["History","Political Science","Geography","Sociology","Economics","English","Hindi/Assamese"],
  "BCA":  ["Programming in C/C++","Data Structures","DBMS","Operating Systems","Computer Networks","Python","Web Development","Software Engineering","Mathematics"],
  "MCA":  ["Advanced Algorithms","Machine Learning","Cloud Computing","Cyber Security","Software Architecture","Research Methodology"],
  "BTech": ["Engineering Mathematics","Physics","Programming","Data Structures","Algorithms","DBMS","OS","Computer Networks","Software Engineering"],
  "BSc":  ["Physics","Chemistry","Mathematics","Biology","Statistics","Computer Science"],
  "MSc":  ["Advanced Mathematics","Research Methodology","Specialization Subjects","Statistics","Lab Work"],
  "BBA":  ["Business Communication","Marketing","Finance","Human Resource","Economics","Accounting"],
  "MBA":  ["Strategic Management","Finance","Marketing","Operations","HR","Business Analytics"],
  "BA":   ["English Literature","History","Political Science","Sociology","Economics","Geography","Philosophy"],
  "MA":   ["Advanced Literature","Research Methodology","Specialization Subjects","Dissertation"],
  "BCom": ["Accountancy","Business Law","Economics","Taxation","Auditing","Finance"],
  "MCom": ["Advanced Accountancy","Corporate Finance","Research Methods","Taxation Law"],
  "JEE":  ["Physics","Chemistry","Mathematics"],
  "NEET": ["Physics","Chemistry","Biology (Botany & Zoology)"],
  "UPSC": ["General Studies","History","Geography","Polity","Economy","Environment","Current Affairs","Essay","Optional Subject"],
  "SSC":  ["General Intelligence","English","Quantitative Aptitude","General Awareness"],
  "Banking": ["Quantitative Aptitude","Reasoning","English","General Awareness","Computer Knowledge"],
  "CAT":  ["Quantitative Aptitude","Verbal Ability","Data Interpretation & Logical Reasoning"],
  "GATE": ["Engineering Mathematics","Subject-Specific Topics","General Aptitude"],
  "NDA":  ["Mathematics","General Ability Test (English + GK)"],
  "CUET": ["English","Domain Subjects","General Test"],
  "CLAT": ["English","Legal Reasoning","Logical Reasoning","Quantitative Techniques","Current Affairs & GK"],
  "CTET": ["Child Development & Pedagogy","Language I (Hindi/Assamese)","Language II (English)","Mathematics","Environmental Studies"],
  "Data Science": ["Python","Statistics & Probability","Machine Learning","Deep Learning","SQL","Data Visualization","Big Data"],
  "Web Development": ["HTML/CSS","JavaScript","React/Next.js","Node.js","Databases (SQL/NoSQL)","REST APIs","DevOps Basics"],
  "AI/ML": ["Python","Linear Algebra","Statistics","Machine Learning","Deep Learning","NLP","Computer Vision"],
  "Cloud Computing": ["AWS/Azure/GCP","Linux","Networking","Docker & Kubernetes","Serverless","Security"],
  "Cybersecurity": ["Networking","Linux","Ethical Hacking","Cryptography","Security Protocols","Incident Response"],
  "DevOps": ["Linux","Git","Docker","Kubernetes","CI/CD","Monitoring","Cloud Platforms"],
};
const EXTRA_SUBJECTS = [
  "Mathematics","Physics","Chemistry","Biology","English",
  "Computer Science","Economics","History","Geography",
  "Political Science","Statistics","Sanskrit","Assamese","Hindi","Others",
];

// ── Markdown-bold renderer ─────────────────────────────────────
function FormattedMessage({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
  return (
    <div className="space-y-2">
      {parts.map((part, i) => {
        if (part.startsWith("$$") && part.endsWith("$$")) {
  const math = part.slice(2, -2).trim();
  return (
    <div key={i} className="my-2 p-3 bg-zinc-800/50 rounded-xl border border-white/10 overflow-x-auto">
      <BlockMath math={math} />
    </div>
  );
}

// Inline math: $...$
if (part.startsWith("$") && part.endsWith("$")) {
  const math = part.slice(1, -1).trim();
  return <InlineMath key={i} math={math} />;
}
        if (part.startsWith("```")) {
          const match = part.match(/```(\w+)?\n?([\s\S]*?)```/);
          const lang = match?.[1] || "text";
          const code = match?.[2] || part.slice(3, -3);
          return (
            <div key={i} className="rounded-xl overflow-hidden border border-white/10 text-xs">
              <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-800 border-b border-white/10">
                <span className="text-zinc-400 text-[10px] font-mono">{lang}</span>
                <button
                  onClick={() => copyToClipboard(code)}
                  className="text-zinc-500 hover:text-white text-[10px] flex items-center gap-1 transition"
                >
                  <Copy size={10} /> Copy
                </button>
              </div>
              <SyntaxHighlighter
                language={lang}
                style={atomOneDark}
                customStyle={{ margin: 0, padding: "12px", background: "#18181b", fontSize: "12px" }}
              >
                {code}
              </SyntaxHighlighter>
            </div>
          );
        }

        // Normal text with bold formatting
        const lines = part.split("\n");
        return (
          <div key={i} className="space-y-1">
          {lines.map((line, j) => {
  if (!line.trim()) return <div key={`${i}-empty-${j}`} className="h-1" />;
              const segments = line.split(/(\*\*[^*]+\*\*)/g);
              return (
                <p key={`${i}-line-${j}`} className="leading-relaxed">
                  {segments.map((seg, k) =>
                    seg.startsWith("**") && seg.endsWith("**")
                      ? <strong key={k} className="text-white font-semibold">{seg.slice(2, -2)}</strong>
                      : <span key={k}>{seg}</span>
                  )}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {});
}

function timeAgo(date: Date): string {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
  if (seconds < 60)  return "just now";
  if (seconds < 3600)  return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

let activeSpeech: SpeechSynthesisUtterance | null = null;
function speakText(text: string, onEnd: () => void) {
  if (activeSpeech) window.speechSynthesis.cancel();
  const clean = text
    .replace(/\*\*/g, "")
    .replace(/[#_`*~]/g, "")
    .replace(/\$\$[\s\S]*?\$\$/g, "math expression")
    .replace(/\$[^$\n]+\$/g, "math expression")
    .replace(/```[\s\S]*?```/g, "code block")
    .replace(/[=<>{}[\]|\\^%@&]/g, "")
    .replace(/https?:\/\/\S+/g, "link")
    .replace(/\s+/g, " ")
    .trim();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = 0.95; utterance.pitch = 1;
  utterance.onend = onEnd;
  activeSpeech = utterance;
  window.speechSynthesis.speak(utterance);
}
function stopSpeaking() {
  window.speechSynthesis.cancel();
  activeSpeech = null;
}

// ── Firestore helpers ─────────────────────────────────────────
async function saveLearningMessage(uid: string, sessionId: string, role: "user" | "assistant", content: string, agentType: string) {
  try {
    await addDoc(collection(db, "users", uid, "learning_sessions", sessionId, "messages"),
      { role, content, agentType, timestamp: serverTimestamp() });
  } catch { /* silent */ }
}
// ── Create/update session document ────────────────────────────
async function upsertLearningSession(uid: string, sessionId: string, title: string) {
  try {
    await setDoc(
      doc(db, "users", uid, "learning_sessions", sessionId),
      { title, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch { /* silent */ }
}
async function loadLearningMessages(uid: string, sessionId: string): Promise<Message[]> {
  try {
    const q = query(collection(db, "users", uid, "learning_sessions", sessionId, "messages"), orderBy("timestamp", "asc"));
    const snap = await getDocs(q);
  return snap.docs.map((d, index) => {
  const data = d.data();
  return {
    id: d.id && d.id.trim() !== "" ? d.id : `loaded-${index}-${Math.random().toString(36).slice(2)}`,
    role: data.role === "user" ? "user" : "agent",
    agentType: data.agentType,
    content: data.content,
    timestamp: data.timestamp?.toDate?.() || new Date(),
  };
});
  } catch { return []; }
}

const DEFAULT_PROGRESS: LearningProgress = {
  xp: 0, level: 0, streak: 0, lastActiveDate: "",
  totalMessages: 0, quizzesTaken: 0, quizTotalScore: 0, badges: [],
  agentUsage: {} as Record<AgentType, number>,
  subjectActivity: {}, dailyActivity: [],
};

async function loadProgress(uid: string): Promise<LearningProgress> {
  try {
    const ref = doc(db, "users", uid, "learning_progress", "main");
    const snap = await getDoc(ref);
    return snap.exists() ? { ...DEFAULT_PROGRESS, ...snap.data() as LearningProgress } : { ...DEFAULT_PROGRESS };
  } catch { return { ...DEFAULT_PROGRESS }; }
}

async function saveProgress(uid: string, progress: LearningProgress) {
  try {
    const ref = doc(db, "users", uid, "learning_progress", "main");
    await setDoc(ref, progress, { merge: true });
    // Update leaderboard
    const user = auth.currentUser;
    if (user) {
      await setDoc(doc(db, "leaderboard", uid), {
        name: user.displayName || user.email?.split("@")[0] || "Student",
        xp: progress.xp,
        level: progress.level,
        streak: progress.streak,
      }, { merge: true });
    }
  } catch { /* silent */ }
}
async function saveNotification(uid: string, title: string, message: string, type: "quiz" | "badge" | "streak" | "xp") {
  try {
    await addDoc(collection(db, "users", uid, "notifications"), {
      title,
      message,
      type,
      createdAt: serverTimestamp(),
      read: false,
    });
  } catch { /* silent */ }
}
// ── Web Audio beep ─────────────────────────────────────────────
function playBeep(freq = 440, duration = 0.3) {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(); osc.stop(ctx.currentTime + duration);
  } catch { /* silent */ }
}

// ── Toast component ────────────────────────────────────────────
function BadgeToast({ badge, onClose }: { badge: typeof BADGES[0]; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 60, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 60, scale: 0.8 }}
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[200] bg-zinc-900 border border-yellow-500/40 rounded-2xl px-5 py-3 shadow-2xl flex items-center gap-3"
    >
    {(() => {
  const Icon = BADGE_ICONS[badge.id];
  return Icon ? <Icon size={32} className="text-yellow-400" /> : null;
})()}
      <div>
        <p className="text-yellow-400 font-bold text-sm">Badge Unlocked: {badge.name}</p>
        <p className="text-zinc-400 text-xs">{badge.desc}</p>
      </div>
      <button onClick={onClose} className="ml-2 text-zinc-500 hover:text-white"><X size={14} /></button>
    </motion.div>
  );
}

// ── XP Toast ──────────────────────────────────────────────────
function XPToast({ xp, onClose }: { xp: number; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 2000); return () => clearTimeout(t); }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 60 }}
      className="fixed top-20 right-4 z-[200] bg-zinc-900 border border-orange-500/40 rounded-xl px-4 py-2 shadow-xl flex items-center gap-2"
    >
      <Zap size={14} className="text-orange-400" />
      <span className="text-orange-400 font-bold text-sm">+{xp} XP</span>
    </motion.div>
  );
}

// ── Circular SVG Timer ─────────────────────────────────────────
function CircularProgress({ pct, radius = 38, color = "#f97316" }: { pct: number; radius?: number; color?: string }) {
  const circ = 2 * Math.PI * radius;
  const offset = circ - (pct / 100) * circ;
  return (
    <svg width={radius * 2 + 12} height={radius * 2 + 12}>
      <circle cx={radius + 6} cy={radius + 6} r={radius} fill="none" stroke="#27272a" strokeWidth={6} />
      <circle cx={radius + 6} cy={radius + 6} r={radius} fill="none" stroke={color}
        strokeWidth={6} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={offset}
        transform={`rotate(-90 ${radius + 6} ${radius + 6})`}
        style={{ transition: "stroke-dashoffset 1s linear" }}
      />
    </svg>
  );
}
// ── Study Reminders ────────────────────────────────────────
function StudyReminder() {
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "default"
  );
  const [intervalMin, setIntervalMin] = useState(30);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const requestAndEnable = async () => {
    if (!("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setPermission(perm);
    if (perm === "granted") {
      setEnabled(true);
      scheduleReminder(intervalMin);
    }
  };

  const scheduleReminder = (mins: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
   new Notification("Bharat AI Study Reminder", {
        body: `Time to study! You've been away for ${mins} minutes.`,
        icon: "/logo.png",
      });
    }, mins * 60 * 1000);
  };

  const disable = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setEnabled(false);
  };

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  if (permission === "denied") return null;

  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-800/50 border border-white/10">
      <div className="flex items-center gap-2">
    <Bell size={18} className="text-orange-400" />
        <div>
          <p className="text-white text-xs font-medium">Study Reminders</p>
          <p className="text-zinc-500 text-[10px]">
            {enabled ? `Every ${intervalMin} min` : "Off"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {enabled && (
          <select
            value={intervalMin}
            onChange={e => { const v = Number(e.target.value); setIntervalMin(v); scheduleReminder(v); }}
            className="bg-zinc-900 border border-white/10 text-zinc-300 text-xs rounded-lg px-2 py-1 outline-none"
          >
            {[15, 30, 45, 60, 90].map(m => (
              <option key={m} value={m}>{m}m</option>
            ))}
          </select>
        )}
        <button
          onClick={enabled ? disable : requestAndEnable}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            enabled
              ? "bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
              : "bg-orange-500/20 text-orange-400 border border-orange-500/30 hover:bg-orange-500/30"
          }`}
        >
          {enabled ? "Disable" : "Enable"}
        </button>
      </div>
    </div>
  );
}
// ── Pomodoro Widget ────────────────────────────────────────────
function PomodoroWidget() {
  const STUDY_SECS = 25 * 60;
  const BREAK_SECS = 5 * 60;

  const [pomo, setPomo] = useState<PomodoroState>({ phase: "idle", timeLeft: STUDY_SECS, isRunning: false });
  const [expanded, setExpanded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const tick = useCallback(() => {
    setPomo(prev => {
      if (!prev.isRunning) return prev;
      if (prev.timeLeft <= 1) {
        // Phase switch
        if (prev.phase === "study") {
          playBeep(600, 0.5);
          return { phase: "break", timeLeft: BREAK_SECS, isRunning: true };
        } else {
          playBeep(880, 0.5);
          return { phase: "study", timeLeft: STUDY_SECS, isRunning: true };
        }
      }
      return { ...prev, timeLeft: prev.timeLeft - 1 };
    });
  }, []);

  useEffect(() => {
    if (pomo.isRunning) {
      timerRef.current = setInterval(tick, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [pomo.isRunning, tick]);

  const toggle = () => setPomo(p => ({
    ...p,
    phase: p.phase === "idle" ? "study" : p.phase,
    isRunning: !p.isRunning,
  }));

  const reset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setPomo({ phase: "idle", timeLeft: STUDY_SECS, isRunning: false });
  };

  const total = pomo.phase === "break" ? BREAK_SECS : STUDY_SECS;
  const pct = ((total - pomo.timeLeft) / total) * 100;
  const mins = String(Math.floor(pomo.timeLeft / 60)).padStart(2, "0");
  const secs = String(pomo.timeLeft % 60).padStart(2, "0");
  const color = pomo.phase === "break" ? "#4ade80" : "#f97316";
  const label = pomo.phase === "break" ? "Break" : "Focus";

  return (
    <div className="relative">
     <AnimatePresence>
        {expanded && (
          <motion.div
            key="pomodoro"
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
           className="fixed bottom-16 right-4 bg-zinc-900/95 border border-white/10 rounded-2xl p-4 shadow-2xl flex flex-col items-center gap-3 w-44 backdrop-blur-xl z-50">
            <p className="text-xs text-zinc-400 font-medium">{label} Session</p>
            <div className="relative flex items-center justify-center">
              <CircularProgress pct={pct} color={color} />
              <div className="absolute text-center">
                <p className="text-white font-mono font-bold text-lg leading-none">{mins}:{secs}</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">{label}</p>
              </div>
            </div>
            <div className="flex gap-2 w-full">
              <button onClick={toggle}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition ${pomo.isRunning ? "bg-red-500/20 text-red-400 hover:bg-red-500/30" : "bg-orange-500/20 text-orange-400 hover:bg-orange-500/30"}`}>
                {pomo.isRunning ? "Pause" : "Start"}
              </button>
              <button onClick={reset}
                className="px-3 py-2 rounded-xl text-xs text-zinc-500 hover:text-white hover:bg-white/10 transition">
                Reset
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button onClick={() => setExpanded(e => !e)}
        className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-xl transition border ${
          pomo.isRunning
            ? "bg-orange-500/20 border-orange-500/50 text-orange-400 animate-pulse"
            : "bg-zinc-900/90 border-white/10 text-zinc-400 hover:text-white hover:bg-zinc-800"
        }`}>
        <Timer size={20} />
      </button>
    </div>
  );
}

// ── Quiz Modal ─────────────────────────────────────────────────
function QuizModal({ quiz, onAnswer, onClose, quizTimePerQuestion, setQuizTimePerQuestion }: {
  quiz: QuizState;
  onAnswer: (idx: number) => void;
  onClose: () => void;
  quizTimePerQuestion: number;
  setQuizTimePerQuestion: (n: number) => void;
}) {
  const q = quiz.questions[quiz.current];
  const score = quiz.answers.filter((a, i) => a === quiz.questions[i]?.correct).length;
  const pct = Math.round((score / quiz.questions.length) * 100);

  if (quiz.phase === "loading") {
    return (
      <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-zinc-900 border border-white/10 rounded-3xl p-8 flex flex-col items-center gap-5 w-full max-w-sm"
        >
          <div className="w-12 h-12 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-zinc-400 text-sm">Generating quiz questions…</p>

          {/* Timer selector */}
          <div className="w-full">
            <p className="text-xs text-zinc-500 mb-3 flex items-center gap-1">
              <Timer size={12} /> Time per question
            </p>
            <div className="flex gap-2">
              {[15, 30, 45, 60].map(sec => (
                <button
                  key={sec}
                  onClick={() => setQuizTimePerQuestion(sec)}
                  className={`flex-1 py-2 rounded-xl text-xs font-medium transition ${
                    quizTimePerQuestion === sec
                      ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                      : "bg-white/5 text-zinc-400 hover:bg-white/10 border border-white/10"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (quiz.phase === "score") {
    return (
      <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          className="bg-zinc-900 border border-white/10 rounded-3xl p-6 w-full max-w-md shadow-2xl">
          <div className="text-center mb-6">
           <div className="flex justify-center mb-2">
  {pct >= 80 ? <PartyPopper size={48} className="text-green-400" /> : 
   pct >= 50 ? <ThumbsUp size={48} className="text-orange-400" /> : 
   <BookOpen size={48} className="text-zinc-400" />}
</div>
            <h3 className="text-white font-bold text-xl">Quiz Complete!</h3>
            <p className="text-zinc-400 text-sm mt-1">{score}/{quiz.questions.length} correct · {pct}%</p>
            <div className="mt-3 h-2 bg-zinc-800 rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                className={`h-full rounded-full ${pct >= 80 ? "bg-green-500" : pct >= 50 ? "bg-orange-500" : "bg-red-500"}`} />
            </div>
          </div>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {quiz.questions.map((q, i) => {
              const userAns = quiz.answers[i];
              const correct = userAns === q.correct;
              return (
                <div key={i} className={`p-3 rounded-xl border text-sm ${correct ? "border-green-500/30 bg-green-500/10" : "border-red-500/30 bg-red-500/10"}`}>
                  <p className="text-white font-medium mb-1">{i + 1}. {q.question}</p>
<p className={`text-xs ${correct ? "text-green-400" : "text-red-400"} flex items-center gap-1`}>
  {correct ? <Check size={12} /> : <X size={12} />} Your answer: {userAns !== null ? q.options[userAns] : "Timed out"}
</p>
{!correct && <p className="text-xs text-green-400 flex items-center gap-1"><Check size={12} /> Correct: {q.options[q.correct]}</p>}
                </div>
              );
            })}
          </div>

          <button onClick={onClose}
            className="mt-4 w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white font-semibold">
            Done
          </button>
        </motion.div>
      </div>
    );
  }

  // Question phase
  const timerPct = (quiz.timeLeft / quizTimePerQuestion) * 100;
  const optionLabels = ["A", "B", "C", "D"];

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div key={quiz.current} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
        className="bg-zinc-900 border border-white/10 rounded-3xl p-6 w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">Question {quiz.current + 1}/{quiz.questions.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono font-bold ${quiz.timeLeft <= 10 ? "text-red-400 bg-red-500/10" : "text-orange-400 bg-orange-500/10"}`}>
              <Timer size={12} /> {quiz.timeLeft}s
            </div>
            <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={16} /></button>
          </div>
        </div>

        {/* Timer bar */}
        <div className="h-1.5 bg-zinc-800 rounded-full mb-5 overflow-hidden">
          <motion.div
            animate={{ width: `${timerPct}%` }}
            transition={{ duration: 1, ease: "linear" }}
            className={`h-full rounded-full ${quiz.timeLeft <= 10 ? "bg-red-500" : "bg-orange-500"}`}
          />
        </div>

        <p className="text-white font-semibold text-base mb-5 leading-snug">{q.question}</p>

        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const isSelected = quiz.selected === i;
            const isCorrect = i === q.correct;
            const showResult = quiz.selected !== null;
            let cls = "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:border-white/20";
            if (showResult) {
              if (isCorrect) cls = "border-green-500 bg-green-500/20 text-green-400";
              else if (isSelected) cls = "border-red-500 bg-red-500/20 text-red-400";
              else cls = "border-white/5 bg-white/3 text-zinc-500";
            } else if (isSelected) {
              cls = "border-orange-500 bg-orange-500/20 text-orange-400";
            }
            return (
              <button key={i} onClick={() => quiz.selected === null && onAnswer(i)}
                disabled={quiz.selected !== null}
                className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition flex items-center gap-3 ${cls}`}>
                <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {optionLabels[i]}
                </span>
                <span>{opt}</span>
                {showResult && isCorrect && <Check size={14} className="ml-auto text-green-400" />}
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

// ── Progress Dashboard ─────────────────────────────────────────
function ProgressDashboard({ progress, onClose }: { progress: LearningProgress; onClose: () => void }) {
  const lvl = getLevelFromXP(progress.xp);
  const xpInfo = getXPForNextLevel(progress.xp);
const agentData = AGENTS.map(a => ({ name: a.name, uses: (progress.agentUsage as Record<string, number>)[a.id] || 0 }));
const radarData = agentData.map(a => ({ subject: a.name.split(" ")[0], value: a.uses }));
  const quizAvg = progress.quizzesTaken > 0 ? Math.round((progress.quizTotalScore / progress.quizzesTaken)) : 0;
  const last7 = progress.dailyActivity.slice(-7);

  return (
    <div className="fixed inset-0 z-[150] bg-black/90 backdrop-blur-sm overflow-y-auto">
      <div className="min-h-full p-4 pb-12">
        <div className="max-w-lg mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6 pt-2">
            <h2 className="text-white font-bold text-xl flex items-center gap-2">
              <BarChart2 size={20} className="text-orange-400" /> Progress Dashboard
            </h2>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition">
              <X size={20} />
            </button>
          </div>

          {/* Level card */}
          <div className="bg-gradient-to-r from-orange-500/20 to-green-500/20 border border-white/10 rounded-2xl p-5 mb-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs text-zinc-400 mb-0.5">Current Level</p>
                <p className="text-white font-bold text-2xl">{LEVEL_NAMES[lvl]}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-400 mb-0.5">Total XP</p>
                <p className="text-orange-400 font-bold text-2xl flex items-center gap-1">
                  <Zap size={18} /> {progress.xp}
                </p>
              </div>
            </div>
            <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${xpInfo.pct}%` }}
                transition={{ duration: 1 }}
                className="h-full bg-gradient-to-r from-orange-500 to-green-500 rounded-full" />
            </div>
            <p className="text-xs text-zinc-500 mt-1">{xpInfo.current}/{xpInfo.needed} XP to next level</p>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mb-4">
           {[
  { label: "Messages", value: progress.totalMessages, icon: MessageCircle, color: "text-blue-400" },
  { label: "Quizzes", value: progress.quizzesTaken, icon: FileText, color: "text-green-400" },
  { label: "Streak", value: `${progress.streak}d`, icon: Flame, color: "text-red-400" },
].map(s => (
  <div key={s.label} className="bg-zinc-900 border border-white/10 rounded-xl p-3 text-center">
    <div className="flex justify-center mb-1">
      <s.icon size={20} className={s.color} />
    </div>
    <p className="text-white font-bold text-xl">{s.value}</p>
    <p className="text-zinc-500 text-xs">{s.label}</p>
  </div>
))}
          </div>

          {/* Quiz avg */}
          {progress.quizzesTaken > 0 && (
            <div className="bg-zinc-900 border border-white/10 rounded-xl p-4 mb-4">
              <p className="text-xs text-zinc-400 mb-2">Avg Quiz Score</p>
              <div className="flex items-center gap-3">
                <p className="text-white font-bold text-3xl">{quizAvg}%</p>
                <div className="flex-1 h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-orange-500 to-green-500 rounded-full" style={{ width: `${quizAvg}%` }} />
                </div>
              </div>
            </div>
          )}

          {/* Daily activity chart */}
          {last7.length > 0 && (
            <div className="bg-zinc-900 border border-white/10 rounded-xl p-4 mb-4">
              <p className="text-xs text-zinc-400 mb-3">7-Day Activity</p>
              <ResponsiveContainer width="100%" height={100}>
<LineChart data={last7}>
  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#71717a" }} tickFormatter={d => d.slice(5)} axisLine={{ stroke: "#3f3f46" }} tickLine={false} />
  <YAxis tick={{ fontSize: 10, fill: "#71717a" }} axisLine={false} tickLine={false} />
  <Tooltip contentStyle={{ background: "#09090b", border: "1px solid #27272a", borderRadius: 12, fontSize: 12, color: "#f4f4f5" }} cursor={{ stroke: "#f97316", strokeWidth: 1, strokeDasharray: "4 4" }} />
  <Line type="monotone" dataKey="messages" stroke="#f97316" strokeWidth={2} dot={{ fill: "#f97316", r: 3, strokeWidth: 0 }} activeDot={{ r: 5, fill: "#f97316", stroke: "#18181b", strokeWidth: 2 }} />
</LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Agent usage chart */}
          {radarData.some(r => r.value > 0) && (
            <div className="bg-zinc-900 border border-white/10 rounded-xl p-4 mb-4">
              <p className="text-xs text-zinc-400 mb-3">Agent Usage</p>
              {/* Desktop: Radar chart */}
              <div className="hidden sm:block">
                <ResponsiveContainer width="100%" height={180}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#27272a" gridType="polygon" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: "#71717a" }} />
                    <Radar dataKey="value" stroke="#f97316" fill="#f97316" fillOpacity={0.15} strokeWidth={2} dot={{ fill: "#f97316", r: 3, strokeWidth: 0 }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              {/* Mobile: Horizontal bars */}
              <div className="sm:hidden space-y-2">
                {radarData.map((d, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400 w-16 truncate">{d.subject}</span>
                    <div className="flex-1 h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 to-green-500 rounded-full"
                        style={{ width: `${Math.max(5, (d.value / Math.max(...radarData.map(r => r.value))) * 100)}%` }}
                      />
                    </div>
                    <span className="text-xs text-zinc-500 w-8 text-right">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
{/* Study Reminders */}
          <div className="bg-zinc-900 border border-white/10 rounded-xl p-4 mb-4">
            <p className="text-xs text-zinc-400 mb-3">Study Reminders</p>
            <StudyReminder />
          </div>
          {/* Badges */}
          <div className="bg-zinc-900 border border-white/10 rounded-xl p-4">
            <p className="text-xs text-zinc-400 mb-3">Badges</p>
            <div className="grid grid-cols-3 gap-2">
              {BADGES.map(badge => {
                const unlocked = progress.badges.includes(badge.id);
                return (
<div key={badge.id} className={`p-3 rounded-xl border text-center transition ${unlocked ? "border-yellow-500/40 bg-yellow-500/10" : "border-white/5 bg-white/3 opacity-40"}`}>
  {(() => {
    const Icon = BADGE_ICONS[badge.id];
    return Icon ? (
      <div className="flex justify-center mb-1">
        <Icon size={20} className={unlocked ? "text-yellow-400" : "text-zinc-600"} />
      </div>
    ) : null;
  })()}
  <p className={`text-xs font-medium ${unlocked ? "text-yellow-400" : "text-zinc-600"}`}>{badge.name}</p>
</div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
// ── Leaderboard ───────────────────────────────────────────────
function Leaderboard({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<{ uid: string; name: string; xp: number; level: number; streak: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const snap = await getDocs(collection(db, "leaderboard"));
        const data = snap.docs.map(d => ({ uid: d.id, ...d.data() as { name: string; xp: number; level: number; streak: number } }));
        data.sort((a, b) => b.xp - a.xp);
        setEntries(data.slice(0, 20));
      } catch { /* silent */ }
      finally { setLoading(false); }
    };
    fetchLeaderboard();
  }, []);

 const MEDAL_COLORS = [
  { bg: "bg-yellow-500/20", text: "text-yellow-400", num: "1" },
  { bg: "bg-zinc-400/20", text: "text-zinc-400", num: "2" },
  { bg: "bg-orange-700/20", text: "text-orange-400", num: "3" },
];

  return (
    <div className="fixed inset-0 z-[150] bg-black/90 backdrop-blur-sm overflow-y-auto">
      <div className="min-h-full p-4 pb-12">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-6 pt-2">
           <h2 className="text-white font-bold text-xl flex items-center gap-2">
  <Trophy size={20} className="text-yellow-400" /> Leaderboard
</h2>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition">
              <X size={20} />
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12">
            <div className="mb-3 flex justify-center">
  <Trophy size={48} className="text-zinc-600" />
</div>
              <p className="text-zinc-400 text-sm">No entries yet — be the first!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {entries.map((entry, i) => (
                <motion.div
                  key={entry.uid}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`flex items-center gap-3 p-4 rounded-2xl border transition ${
                    i === 0 ? "border-yellow-500/40 bg-yellow-500/10" :
                    i === 1 ? "border-zinc-400/40 bg-zinc-400/10" :
                    i === 2 ? "border-orange-700/40 bg-orange-700/10" :
                    "border-white/10 bg-white/5"
                  }`}
                >
               {i < 3 ? (
  <div className={`w-8 h-8 rounded-lg ${MEDAL_COLORS[i].bg} flex items-center justify-center`}>
    <span className={`text-sm font-bold ${MEDAL_COLORS[i].text}`}>{MEDAL_COLORS[i].num}</span>
  </div>
) : (
  <span className="text-sm font-bold text-zinc-600 w-8 text-center">#{i + 1}</span>
)}
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm truncate">{entry.name}</p>
                 <p className="text-zinc-500 text-xs flex items-center gap-1">
  {LEVEL_NAMES[entry.level]} • <Flame size={10} className="text-red-400" /> {entry.streak} day streak
</p>
                  </div>
                  <div className="text-right">
                    <p className="text-orange-400 font-bold text-sm flex items-center gap-1">
                      <Zap size={12} /> {entry.xp}
                    </p>
                    <p className="text-zinc-600 text-xs">XP</p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
// ── Main Component ────────────────────────────────────────────
export default function LearningHub({ onBack, autoCommand }: { onBack: () => void; autoCommand?: { agent: string; message: string } | null }) {
  // Setup state
  const [setupStep, setSetupStep] = useState(1);
  const [level, setLevel] = useState<Level | "">("");
  const [classOrCourse, setClassOrCourse] = useState("");
  const [stream, setStream] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [board, setBoard] = useState<Board | string>("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("welcome");
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [showResumePopup, setShowResumePopup] = useState(false);
  const [input, setInput] = useState("");
  const [currentAgent, setCurrentAgent] = useState<AgentType>("teacher");
  const [showAgentMenu, setShowAgentMenu] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Feature state ─────────────────────────────────────────
  // Quiz
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [quizTimePerQuestion, setQuizTimePerQuestion] = useState(30);
  const quizTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Voice
  const [isListening, setIsListening] = useState(false);
const recognitionRef = useRef<SpeechRecognition | null>(null);

  // Progress & Gamification
  const [progress, setProgress] = useState<LearningProgress>({ ...DEFAULT_PROGRESS });
  const [showDashboard, setShowDashboard] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [xpToast, setXpToast] = useState<number | null>(null);
  const [badgeToast, setBadgeToast] = useState<typeof BADGES[0] | null>(null);
  const [reactions, setReactions] = useState<Record<string, "up" | "down" | null>>({});
  const [showExport, setShowExport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [sessionList, setSessionList] = useState<{ id: string; title: string; updatedAt: Date }[]>([]);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // ── Session ID ────────────────────────────────────────────
  const getLearningSessionId = () => {
    if (!user) return "anon";
    const key = `learningSessionId_${user.uid}`;
    let id = localStorage.getItem(key);
    if (!id) { id = `learn_${crypto.randomUUID()}`; localStorage.setItem(key, id); }
    return id;
  };

  // ── Load on mount ─────────────────────────────────────────
useEffect(() => {
  if (!user) return;
  loadLearningMessages(user.uid, getLearningSessionId()).then(msgs => {
   if (msgs.length > 0) { setMessages(msgs); }
  });
  loadProgress(user.uid).then(p => setProgress(p));

  // Load saved reactions
  const loadReactions = async () => {
    try {
      const snap = await getDocs(collection(db, "users", user.uid, "learning_reactions"));
      const saved: Record<string, "up" | "down" | null> = {};
      snap.docs.forEach(d => { saved[d.id] = d.data().reaction; });
      setReactions(saved);
    } catch { /* silent */ }
  };
  loadReactions();
}, [user]);





  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);
useEffect(() => {
  if (step !== "creating") return;
  const t = setTimeout(() => setStep("setup"), 2800);
  return () => clearTimeout(t);
}, [step]);
useEffect(() => {
  if (step !== "loading") return;
  const t = setTimeout(() => setStep("chat"), 2800);
  return () => clearTimeout(t);
}, [step]);
  // ── Online/Offline Indicator ─────────────────────────────
  useEffect(() => {
    const handleOnline  = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online",  handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online",  handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const key = `draft_learning_${user.uid}`;
    if (input.trim()) {
      localStorage.setItem(key, input);
    } else {
      localStorage.removeItem(key);
    }
  }, [input, user]);

  // ── Load draft on mount ─────────────────────────────────
 // ── Load draft on mount ─────────────────────────────────
useEffect(() => {
  if (!user) return;
  const key = `draft_learning_${user.uid}`;
  const saved = localStorage.getItem(key);
  if (saved) setTimeout(() => setInput(saved), 0);
}, [user]);

  // ── Keyboard Shortcuts ──────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // "/" to focus input
      if (e.key === "/" && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      // Escape to close modals
      if (e.key === "Escape") {
        setShowAgentMenu(false);
        setShowDashboard(false);
        setQuiz(null);
        setEditingId(null);
      }
      // Arrow up to fill last user message
      if (e.key === "ArrowUp" && document.activeElement !== inputRef.current) {
        const lastUserMsg = [...messages].reverse().find(m => m.role === "user");
        if (lastUserMsg) setInput(lastUserMsg.content);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [messages]);

  // ── XP / Badge award ─────────────────────────────────────
  const awardXP = useCallback(async (
    amount: number,
    updater?: (prev: LearningProgress) => Partial<LearningProgress>
  ) => {
    if (!user) return;
    setProgress(prev => {
      const today = new Date().toISOString().split("T")[0];
      const newXP = prev.xp + amount;
      const newLevel = getLevelFromXP(newXP);

      let streak = prev.streak;
      let dailyActivity = [...(prev.dailyActivity || [])];
      const lastDate = prev.lastActiveDate;
      const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
      if (lastDate === yesterday) streak += 1;
      else if (lastDate !== today) streak = lastDate === "" ? 1 : 1;

      const todayEntry = dailyActivity.find(d => d.date === today);
      if (todayEntry) todayEntry.messages += 1;
      else dailyActivity.push({ date: today, messages: 1 });
      if (dailyActivity.length > 30) dailyActivity = dailyActivity.slice(-30);

     const extraUpdates = updater ? updater({ ...prev }) : {};

      const next: LearningProgress = {
        ...prev,
        ...extraUpdates,
        xp: newXP,
        level: newLevel,
        streak,
        lastActiveDate: today,
        dailyActivity,
      };

      const newBadges = BADGES.filter(b => !prev.badges.includes(b.id) && b.condition(next));
      if (newBadges.length > 0) {
        next.badges = [...prev.badges, ...newBadges.map(b => b.id)];
        setBadgeToast(newBadges[0]);
        newBadges.forEach(b => saveNotification(user.uid, "New badge unlocked", b.name + " — " + b.desc, "badge"));
      }

      saveProgress(user.uid, next);
      return next;
    });

    setXpToast(amount);
    setTimeout(() => setXpToast(null), 2200);
  }, [user]);

  // ── Quiz logic ────────────────────────────────────────────
  const startQuiz = async (topicMsg: string) => {
    setQuiz({ questions: [], current: 0, selected: null, answers: [], timeLeft: quizTimePerQuestion, phase: "loading", topicMsg });

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topicMsg, agent: currentAgent }),
      });
      const data = await res.json();
      if (!data.questions?.length) throw new Error("No questions");

      setQuiz(prev => prev ? {
        ...prev,
        questions: data.questions,
        phase: "question",
        timeLeft: quizTimePerQuestion,
        answers: new Array(data.questions.length).fill(null),
      } : null);

      // Start question timer
      quizTimerRef.current = setInterval(() => {
        setQuiz(prev => {
          if (!prev || prev.phase !== "question") return prev;
          if (prev.timeLeft <= 1) {
            // Auto-advance on timeout
            const newAnswers = [...prev.answers];
            // keep null = timed out
            const next = prev.current + 1;
            if (next >= prev.questions.length) {
              clearInterval(quizTimerRef.current!);
              return { ...prev, phase: "score", answers: newAnswers };
            }
            return { ...prev, current: next, selected: null, timeLeft: quizTimePerQuestion, answers: newAnswers };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    } catch {
      setQuiz(null);
    }
  };

  const handleQuizAnswer = (idx: number) => {
    setQuiz(prev => {
      if (!prev || prev.phase !== "question") return prev;
      const newAnswers = [...prev.answers];
      newAnswers[prev.current] = idx;
      // Show result for 1.2s then advance
      setTimeout(() => {
        setQuiz(p => {
          if (!p) return p;
          const next = p.current + 1;
          if (next >= p.questions.length) {
            if (quizTimerRef.current) clearInterval(quizTimerRef.current);
            // Award XP
            const correctCount = newAnswers.filter((a, i) => a === p.questions[i]?.correct).length;
            const quizScore = Math.round((correctCount / p.questions.length) * 100);
awardXP(50, (p) => ({
  quizzesTaken: p.quizzesTaken + 1,
  quizTotalScore: p.quizTotalScore + quizScore,
}));
            return { ...p, phase: "score", answers: newAnswers };
          }
          return { ...p, current: next, selected: null, timeLeft: quizTimePerQuestion, answers: newAnswers };
        });
      }, 1200);
      return { ...prev, selected: idx, answers: newAnswers };
    });
  };

  const closeQuiz = () => {
    if (quizTimerRef.current) clearInterval(quizTimerRef.current);
    setQuiz(null);
  };

  // ── Voice Input ───────────────────────────────────────────
 const toggleVoice = () => {
  if (isListening) {
    recognitionRef.current?.stop();
    setIsListening(false);
    return;
  }
  const SR = (window.SpeechRecognition || window.webkitSpeechRecognition) as new () => SpeechRecognition;
  if (!SR) return;
  const recognition = new SR();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    setIsListening(false);
    setTimeout(() => sendMessage(transcript), 300);
  };
  recognition.onerror = () => setIsListening(false);
  recognition.onend = () => setIsListening(false);
  recognitionRef.current = recognition;
  recognition.start();
  setIsListening(true);
};
  // ── Setup helpers ─────────────────────────────────────────
  function toggleSubject(s: string) {
    setSubjects(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  }

  const handleStartChat = () => {
  if (!level || !classOrCourse) return;
  const p: Profile = { level: level as Level, classOrCourse, stream, subjects, board };
  setProfile(p);

  const welcome: Message = {
    id: crypto.randomUUID(),
    role: "agent",
    agentType: "teacher",
    timestamp: new Date(),
  content: `**Namaste!** I'm your **Teacher Agent**, ready to help you with **${subjects.slice(0, 3).join(", ")}${subjects.length > 3 ? " & more" : ""}** for **${classOrCourse}**${board ? ` (${board})` : ""}.\n\nYou can switch between agents anytime using the button above. What would you like to learn today?`,
  };
  setMessages([welcome]);

  if (user) {
    const sessionId = getLearningSessionId();
    saveLearningMessage(user.uid, sessionId, "assistant", welcome.content, "teacher");
    upsertLearningSession(
      user.uid,
      sessionId,
      `${classOrCourse}${stream ? ` (${stream})` : ""} — ${new Date().toLocaleDateString("en-IN")}`
    );
  }

setStep("loading");
};

  // ── Send message ──────────────────────────────────────────
  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;
    setInput("");
    setEditingId(null);

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    if (user) saveLearningMessage(user.uid, getLearningSessionId(), "user", text, currentAgent);
    setLoading(true);

    // Award XP for sending message
   awardXP(10, prev => ({
  totalMessages: prev.totalMessages + 1,
  agentUsage: {
    ...prev.agentUsage,
    [currentAgent]: ((prev.agentUsage as Record<string, number>)[currentAgent] || 0) + 1
  },
}));

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text, agent_type: currentAgent, profile,
          learning_session_id: getLearningSessionId(),
          history: messages.slice(-12).map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.reply || "Sorry, something went wrong.";
      const agentMsg: Message = { id: crypto.randomUUID(), role: "agent", agentType: currentAgent, content: reply, timestamp: new Date() };
      setMessages(prev => [...prev, agentMsg]);
    if (user) saveLearningMessage(user.uid, getLearningSessionId(), "assistant", reply, currentAgent);
    } catch {
      setMessages(prev => [...prev, { id: crypto.randomUUID(), role: "agent", agentType: currentAgent, content: "Unable to connect to Bharat AI backend.", timestamp: new Date() }]);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async (msgIndex: number) => {
    const userMsg = messages.slice(0, msgIndex).reverse().find(m => m.role === "user");
    if (!userMsg || loading) return;
    setMessages(prev => prev.slice(0, msgIndex));
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg.content, agent_type: currentAgent, profile,
          learning_session_id: getLearningSessionId(),
          history: messages.slice(0, msgIndex - 1).slice(-12).map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.reply || "Sorry, something went wrong.";
      setMessages(prev => [...prev, { id: crypto.randomUUID(), role: "agent", agentType: currentAgent, content: reply, timestamp: new Date() }]);
      if (user) saveLearningMessage(user.uid, getLearningSessionId(), "assistant", reply, currentAgent);
    } catch {
      setMessages(prev => [...prev, { id: crypto.randomUUID(), role: "agent", agentType: currentAgent, content: "Unable to connect.", timestamp: new Date() }]);
    } finally {
      setLoading(false);
    }
  };
const autoHandled = useRef(false);

useEffect(() => {
  if (!autoCommand || autoHandled.current) return;
  autoHandled.current = true;

  const agentType = autoCommand.agent as AgentType;

  if (step === "chat") {
    setTimeout(() => {
      sendMessage(autoCommand.message);
    }, 800);
  } else {
    const p: Profile = {
      level: "college",
      classOrCourse: "General",
      subjects: ["General"],
    };

    const agentData = AGENTS.find(a => a.id === agentType);
    if (!agentData) return;

    const welcome: Message = {
      id: crypto.randomUUID(),
      role: "agent",
      agentType,
      timestamp: new Date(),
     content: `Hi! I'm your **${agentData.name}**. ${agentData.desc}. Let me help you with that!`,
    };

    setTimeout(() => {
  setProfile(p);
  setStep("chat");
  setMessages([welcome]);
  sendMessage(autoCommand.message);
}, 0);
  }
}, [autoCommand]); // eslint-disable-line react-hooks/exhaustive-deps
  const handleCopy = (id: string, content: string) => {
    copyToClipboard(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeak = (id: string, content: string) => {
    if (speakingId === id) { stopSpeaking(); setSpeakingId(null); return; }
    setSpeakingId(id);
    speakText(content, () => setSpeakingId(null));
  };

  const handleReaction = async (msgId: string, type: "up" | "down") => {
  const newReaction = reactions[msgId] === type ? null : type;
  setReactions(prev => ({ ...prev, [msgId]: newReaction }));

  if (!user) return;
  try {
    await setDoc(
      doc(db, "users", user.uid, "learning_reactions", msgId),
      { reaction: newReaction, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch { /* silent */ }
};

  // ── Export Chat Functions ────────────────────────────────
  const exportAsText = () => {
    const text = messages.map(m => {
      const who = m.role === "user" ? "You" : m.agentType || "Agent";
      return `[${who.toUpperCase()}]\n${m.content}\n`;
  }).join("\n---\n\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `bharat-ai-chat-${new Date().toLocaleDateString("en-IN").replace(/\//g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExport(false);
  };

  const exportAsPDF = () => {
    const pdf  = new jsPDF();
    const pageW = pdf.internal.pageSize.getWidth();

    // Header
    pdf.setFillColor(249, 115, 22);
    pdf.rect(0, 0, pageW, 20, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text("Bharat AI — Learning Hub", 10, 13);

    // Subtitle
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");
    pdf.text(`${profile?.classOrCourse || ""} • ${new Date().toLocaleDateString("en-IN")}`, pageW - 10, 13, { align: "right" });

    let y = 30;
    pdf.setTextColor(30, 30, 30);

    messages.forEach(msg => {
      const who     = msg.role === "user" ? "You" : (msg.agentType || "Agent").replace("_", " ").toUpperCase();
      const content = msg.content.replace(/\*\*/g, "").replace(/[#_`]/g, "");
      const lines   = pdf.splitTextToSize(content, pageW - 20);

      // Role label
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(msg.role === "user" ? 249 : 100, msg.role === "user" ? 115 : 100, msg.role === "user" ? 22 : 100);
      pdf.text(who, 10, y);
      y += 5;

      // Message content
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(30, 30, 30);
      lines.forEach((line: string) => {
        if (y > 270) { pdf.addPage(); y = 20; }
        pdf.text(line, 10, y);
        y += 5;
      });
      y += 5;
    });

    pdf.save(`bharat-ai-chat-${new Date().toLocaleDateString("en-IN").replace(/\//g, "-")}.pdf`);
    setShowExport(false);
  };

  const exportAsJSON = () => {
    const data = { profile, messages, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `bharat-ai-chat-${new Date().toLocaleDateString("en-IN").replace(/\//g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExport(false);
  };

  // ── Session History ────────────────────────────────────────
  const loadSessionHistory = async () => {
    if (!user) return;
    try {
      const sessionsRef = collection(db, "users", user.uid, "learning_sessions");
      const q = query(sessionsRef, orderBy("updatedAt", "desc"));
      const snap = await getDocs(q);
      const sessions = snap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          title: data.title || `Session ${d.id.slice(0, 6)}`,
          updatedAt: data.updatedAt?.toDate() || new Date(),
        };
      });
      setSessionList(sessions);
    } catch { /* silent */ }
  };

  const loadSession = async (sessionId: string) => {
    if (!user) return;
    const msgs = await loadLearningMessages(user.uid, sessionId);
    setMessages(msgs);
    localStorage.setItem(`learningSessionId_${user.uid}`, sessionId);
    setShowHistory(false);
  };

  const switchAgent = (newAgent: AgentType) => {
    if (newAgent === currentAgent) { setShowAgentMenu(false); return; }
    setShowAgentMenu(false);
    setCurrentAgent(newAgent);
    const agentData = AGENTS.find(a => a.id === newAgent)!;
    setMessages(prev => [...prev, {
      id: crypto.randomUUID(), role: "agent", agentType: newAgent, timestamp: new Date(),
      content: `Hi! I'm your **${agentData.name}**. ${agentData.desc}. How can I help you?`,
    }]);
  };

  const currentAgentData = AGENTS.find(a => a.id === currentAgent)!;
  const lvl = getLevelFromXP(progress.xp);

  // ── WELCOME ───────────────────────────────────────────────
  if (step === "welcome") {
    return (
      <div className="flex flex-col h-full w-full bg-black text-white overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-20 left-20 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />
          <div className="absolute bottom-20 right-20 h-96 w-96 rounded-full bg-green-500/10 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-3xl" />
        </div>
        <button onClick={onBack} className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition text-sm">
          <ArrowLeft size={16} /> Back to Chat
        </button>
        <div className="relative z-10 flex flex-col items-center justify-center flex-1 px-4">
          <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
        <Image src="/logo.png" alt="Bharat AI" width={180} height={180} style={{ width: 180, height: 'auto' }} priority />
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-4xl font-bold mt-6 bg-gradient-to-r from-orange-400 via-white to-green-400 bg-clip-text text-transparent text-center">
            Bharat Educational Hub
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
            className="text-zinc-400 mt-3 text-center max-w-md">
            Your personal AI-powered learning companion — built for every Indian student, Class 1 to Professional.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
            className="flex flex-wrap justify-center gap-3 mt-8 max-w-xl">
            {AGENTS.map((agent, i) => (
              <motion.div key={agent.id} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.08 }}
                className="flex items-center gap-2 px-3 py-2 rounded-full border border-white/10 bg-white/5 text-sm text-zinc-300">
                <span className={`w-5 h-5 rounded-full ${agent.bg} flex items-center justify-center`}>
                  <agent.icon size={11} className="text-white" />
                </span>
                {agent.name}
              </motion.div>
            ))}
          </motion.div>
          <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}
           onClick={() => setStep("creating")}
            className="mt-10 flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-green-500 text-white font-semibold text-lg hover:scale-105 transition shadow-xl shadow-orange-500/20">
            Start Learning Journey <ChevronRight size={20} />
          </motion.button>
        </div>
      </div>
    );
  }

  // ── SETUP ─────────────────────────────────────────────────
  if (step === "setup") {
    const classKey = stream ? `${classOrCourse} ${stream}` : classOrCourse;
    const autoSubs = AUTO_SUBJECTS[classKey] || AUTO_SUBJECTS[classOrCourse] || [];
    const extraSubs = EXTRA_SUBJECTS.filter(s => !autoSubs.includes(s));
    const isHighSchool = classOrCourse === "Class 11" || classOrCourse === "Class 12";
    const showStream = level === "school" && isHighSchool;
    const showBoard = level === "school" || level === "college";

    return (
      <div className="flex flex-col h-full w-full bg-black text-white overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-10 right-10 h-72 w-72 rounded-full bg-orange-500/10 blur-3xl" />
          <div className="absolute bottom-10 left-10 h-72 w-72 rounded-full bg-green-500/10 blur-3xl" />
        </div>
        <div className="relative z-10 flex items-center gap-3 p-4 border-b border-white/10">
          <button onClick={() => setupStep === 1 ? setStep("welcome") : setSetupStep(s => s - 1)}
            className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition">
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1">
           <h2 className="text-white font-semibold flex items-center gap-1.5">
  <GraduationCap size={16} className="text-orange-400" /> Learning Hub Setup
</h2>
            <p className="text-xs text-zinc-500">Step {setupStep} of 3</p>
          </div>
          <div className="flex gap-2">
            {[1, 2, 3].map(s => (
              <div key={s} className={`h-1.5 w-8 rounded-full transition-all ${s <= setupStep ? "bg-orange-500" : "bg-white/10"}`} />
            ))}
          </div>
        </div>
        <div className="relative z-10 flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            {setupStep === 1 && (
              <motion.div key="s1" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <h3 className="text-lg font-semibold text-white mb-6">Select Your Learning Level</h3>
                <div className="grid grid-cols-2 gap-3">
                {LEVELS.map(l => {
  const LevelIcon = LEVEL_ICONS[l.id];
  return (
    <button key={l.id} onClick={() => { setLevel(l.id as Level); setSetupStep(2); }}
      className="p-5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition text-left">
      <div className={`w-12 h-12 rounded-xl bg-gradient-to-r ${l.color} flex items-center justify-center mb-3`}>
        <LevelIcon size={24} className="text-white" />
      </div>
      <p className="text-white font-medium">{l.label}</p>
    </button>
  );
})}
                </div>
              </motion.div>
            )}
            {setupStep === 2 && level && (
              <motion.div key="s2" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }} className="space-y-5">
                <h3 className="text-lg font-semibold text-white">
                  {level === "school" ? "Select Your Class" : level === "college" ? "Select Your Course" : "Select Your Track"}
                </h3>
                <div className={`grid gap-2 ${level === "school" ? "grid-cols-[repeat(auto-fill,minmax(72px,1fr))]" : "grid-cols-2"}`}>
                  {OPTIONS[level].map(opt => (
                    <button key={opt} onClick={() => {
                      setClassOrCourse(opt); setStream("");
                      const isHS = opt === "Class 11" || opt === "Class 12";
                      if (!isHS) setSubjects(AUTO_SUBJECTS[opt] || []);
                    }}
                      className={`p-3 rounded-xl border text-sm transition ${classOrCourse === opt ? "border-orange-500 bg-orange-500/10 text-orange-400" : "border-white/10 text-zinc-300 hover:bg-white/5"}`}>
                      {opt}
                    </button>
                  ))}
                </div>
                {showStream && (
                  <div>
                    <p className="text-sm text-zinc-400 mb-2">Select Stream</p>
                    <div className="flex flex-wrap gap-2">
                      {STREAMS.map(s => (
                        <button key={s} onClick={() => {
                          const ns = stream === s ? "" : s;
                          setStream(ns);
                          if (ns) setSubjects(AUTO_SUBJECTS[`${classOrCourse} ${ns}`] || []);
                        }}
                          className={`px-3 py-1.5 rounded-full text-sm transition ${stream === s ? "bg-orange-500 text-white" : "bg-white/10 text-zinc-400 hover:bg-white/20"}`}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {showBoard && (
                  <div>
                    <p className="text-sm text-zinc-400 mb-2">Select Board / Curriculum</p>
                    <div className="flex flex-wrap gap-2">
                      {BOARDS.map(b => (
                        <button key={b} onClick={() => setBoard(board === b ? "" : b)}
                          className={`px-3 py-1.5 rounded-full text-sm border transition ${board === b ? "border-green-500 bg-green-500/10 text-green-400" : "border-white/10 text-zinc-400 hover:bg-white/5"}`}>
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button onClick={() => classOrCourse && setSetupStep(3)} disabled={!classOrCourse}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white font-medium disabled:opacity-40 flex items-center justify-center gap-2">
                  Continue <ChevronRight size={16} />
                </button>
              </motion.div>
            )}
            {setupStep === 3 && (
              <motion.div key="s3" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <h3 className="text-lg font-semibold text-white mb-1">Your Subjects</h3>
                <p className="text-sm text-zinc-500 mb-4">Auto-loaded for {classOrCourse}{stream ? ` (${stream})` : ""}. Add or remove as needed.</p>
                {autoSubs.length > 0 && (
                  <div className="mb-4">
                   <p className="text-xs text-zinc-500 uppercase mb-2 flex items-center gap-1">
  <BookOpen size={12} /> Auto-detected subjects
</p>
                    <div className="flex flex-wrap gap-2">
                      {autoSubs.map(sub => (
                        <button key={sub} onClick={() => toggleSubject(sub)}
                          className={`px-3 py-2 rounded-full text-sm border transition ${subjects.includes(sub) ? "border-orange-500 bg-orange-500/20 text-orange-400" : "border-white/10 text-zinc-400 hover:bg-white/5"}`}>
                          {subjects.includes(sub) && <Check size={12} className="inline mr-1" />}{sub}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {extraSubs.length > 0 && (
                  <div className="mb-6">
<p className="text-xs text-zinc-500 uppercase mb-2 flex items-center gap-1">
  <Plus size={12} /> Add more subjects
</p>
                    <div className="flex flex-wrap gap-2">
                      {extraSubs.map(sub => (
                        <button key={sub} onClick={() => toggleSubject(sub)}
                          className={`px-3 py-2 rounded-full text-sm border transition ${subjects.includes(sub) ? "border-orange-500 bg-orange-500/20 text-orange-400" : "border-white/10 text-zinc-400 hover:bg-white/5"}`}>
                          {subjects.includes(sub) && <Check size={12} className="inline mr-1" />}{sub}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button onClick={handleStartChat} disabled={subjects.length === 0}
                  className="w-full py-4 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2 text-lg">
                 <span className="flex items-center gap-1.5">Start Learning <Rocket size={16} /></span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }
if (step === "creating") {
  return (
    <div className="flex flex-col items-center justify-center h-full bg-black text-white px-6">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-20 left-20 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute bottom-20 right-20 h-96 w-96 rounded-full bg-green-500/10 blur-3xl" />
      </div>

       <div className="relative w-16 h-16 mb-8 z-10">
        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
          {/* Background track */}
          <circle cx="32" cy="32" r="28" fill="none" stroke="#27272a" strokeWidth="4" />
          {/* Filling arc — animates from 0 to full over 2.5s (matches 5 steps × 0.45s + buffer) */}
          <motion.circle
            cx="32" cy="32" r="28"
            fill="none"
            stroke="url(#fillGrad)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 28}
            initial={{ strokeDashoffset: 2 * Math.PI * 28 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 2.5, ease: "easeInOut" }}
          />
          <defs>
            <linearGradient id="fillGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-center bg-gradient-to-r from-orange-400 to-green-400 bg-clip-text text-transparent mb-8 relative z-10">
        Creating Your AI Classroom
      </h1>
      <div className="space-y-3 w-full max-w-xs relative z-10">
        {[
  { icon: BookOpen, text: "Loading Subject Knowledge..." },
  { icon: User, text: "Preparing Teacher Agent..." },
  { icon: Target, text: "Personalizing Learning Experience..." },
  { icon: FileText, text: "Creating Study Environment..." },
  { icon: Rocket, text: "Bharat AI Classroom Ready!" },
].map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.45 }}
            className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 text-sm text-zinc-300"
          >
         <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.45 + 0.2 }}
              className="relative w-4 h-4 flex-shrink-0"
            >
              {/* Empty ring */}
              <span className="absolute inset-0 rounded-full border border-orange-500/40 bg-orange-500/10" />
              {/* Fill layer — expands after dot appears */}
              <motion.span
                className="absolute inset-0 rounded-full bg-gradient-to-br from-orange-500 to-green-500"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  delay: i * 0.45 + 0.5,
                  duration: 0.35,
                  ease: "easeOut",
                }}
              />
              {/* Checkmark tick */}
              <motion.span
                className="absolute inset-0 flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.45 + 0.75 }}
              >
                <Check size={9} className="text-white" />
              </motion.span>
            </motion.span>
            <span className="flex items-center gap-2">
  <s.icon size={14} className="text-orange-400" /> {s.text}
</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
if (step === "loading") {
  return (
    <div className="flex flex-col items-center justify-center h-full bg-black text-white px-6">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-20 left-20 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute bottom-20 right-20 h-96 w-96 rounded-full bg-green-500/10 blur-3xl" />
      </div>

      <div className="relative w-16 h-16 mb-8 z-10">
        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="28" fill="none" stroke="#27272a" strokeWidth="4" />
          <motion.circle
            cx="32" cy="32" r="28"
            fill="none"
            stroke="url(#fillGradLoading)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 28}
            initial={{ strokeDashoffset: 2 * Math.PI * 28 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 2.5, ease: "easeInOut" }}
          />
          <defs>
            <linearGradient id="fillGradLoading" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-center bg-gradient-to-r from-orange-400 to-green-400 bg-clip-text text-transparent mb-8 relative z-10">
        Creating Your AI Classroom
      </h1>
      <div className="space-y-3 w-full max-w-xs relative z-10">
      {[
  { icon: BookOpen, text: "Loading Subject Knowledge..." },
  { icon: User, text: "Preparing Teacher Agent..." },
  { icon: Target, text: "Personalizing Learning Experience..." },
  { icon: FileText, text: "Creating Study Environment..." },
  { icon: Rocket, text: "Bharat AI Classroom Ready!" },
].map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.45 }}
            className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 text-sm text-zinc-300"
          >
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.45 + 0.2 }}
              className="relative w-4 h-4 flex-shrink-0"
            >
              <span className="absolute inset-0 rounded-full border border-orange-500/40 bg-orange-500/10" />
              <motion.span
                className="absolute inset-0 rounded-full bg-gradient-to-br from-orange-500 to-green-500"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  delay: i * 0.45 + 0.5,
                  duration: 0.35,
                  ease: "easeOut",
                }}
              />
              <motion.span
                className="absolute inset-0 flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.45 + 0.75 }}
              >
                <Check size={9} className="text-white" />
              </motion.span>
            </motion.span>
           <span className="flex items-center gap-2">
  <s.icon size={14} className="text-orange-400" /> {s.text}
</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
  // ── AGENT CHAT ────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full w-full bg-black text-white overflow-hidden relative">
      {/* Offline Indicator Banner */}
    <AnimatePresence>
  {!isOnline && (
    <motion.div key="offline-banner"
      initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0,   opacity: 1 }}
            exit={{   y: -40, opacity: 0 }}
            className="fixed top-0 left-0 right-0 z-[999] flex items-center justify-center gap-2 bg-red-500/90 backdrop-blur-sm py-2 text-white text-xs font-medium"
          >
            <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
            No connection — Bharat AI is unreachable
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toasts */}
      <AnimatePresence>
        {xpToast && <XPToast key="xp-toast" xp={xpToast} onClose={() => setXpToast(null)} />}
        {badgeToast && <BadgeToast key="badge-toast" badge={badgeToast} onClose={() => setBadgeToast(null)} />}
      </AnimatePresence>

      {/* Quiz modal */}
      <AnimatePresence>
       {quiz && <QuizModal key="quiz-modal" quiz={quiz} onAnswer={handleQuizAnswer} onClose={closeQuiz} quizTimePerQuestion={quizTimePerQuestion} setQuizTimePerQuestion={setQuizTimePerQuestion} />}
      </AnimatePresence>

      {/* Progress dashboard */}
      <AnimatePresence>
        {showDashboard && <ProgressDashboard key="progress-dashboard" progress={progress} onClose={() => setShowDashboard(false)} />}
      </AnimatePresence>
{/* Leaderboard */}
      <AnimatePresence>
        {showLeaderboard && <Leaderboard key="leaderboard" onClose={() => setShowLeaderboard(false)} />}
      </AnimatePresence>
      {/* Export modal */}
      <AnimatePresence>
        {showExport && (
          <motion.div
            key="export-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowExport(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-zinc-900 border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl"
            >
              <h3 className="text-white font-bold text-lg mb-1">Export Chat</h3>
              <p className="text-zinc-500 text-sm mb-5">{messages.length} messages</p>
              <div className="space-y-3">
                <button onClick={exportAsPDF}
                  className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition text-left">
             <FileText size={24} className="text-orange-400" />
                  <div>
                    <p className="text-white font-medium text-sm">Export as PDF</p>
                    <p className="text-zinc-500 text-xs">Formatted with Bharat AI branding</p>
                  </div>
                </button>
                <button onClick={exportAsText}
                  className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition text-left">
                  <ClipboardList size={24} className="text-green-400" />
                  <div>
                    <p className="text-white font-medium text-sm">Export as Text</p>
                    <p className="text-zinc-500 text-xs">Plain text file</p>
                  </div>
                </button>
                <button onClick={exportAsJSON}
                  className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition text-left">
                <HardDrive size={24} className="text-blue-400" />
                  <div>
                    <p className="text-white font-medium text-sm">Export as JSON</p>
                    <p className="text-zinc-500 text-xs">Raw data with profile info</p>
                  </div>
                </button>
              </div>
              <button onClick={() => setShowExport(false)}
                className="w-full mt-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 text-sm transition">
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Session History Sidebar */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            key="history-sidebar"
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            className="fixed inset-y-0 left-0 z-[150] w-80 bg-zinc-950 border-r border-white/10 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between p-4 border-b border-white/10">
            <h3 className="text-white font-bold text-sm flex items-center gap-2">
  <BookOpen size={16} className="text-orange-400" /> My Learning Sessions
</h3>
              <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition">
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {sessionList.length === 0 && (
                <p className="text-zinc-500 text-xs text-center py-8">No past sessions found</p>
              )}
              {sessionList.map(session => (
                <button
                  key={session.id}
                  onClick={() => loadSession(session.id)}
                  className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
                >
                  <p className="text-white text-sm font-medium truncate">{session.title}</p>
                  <p className="text-zinc-500 text-xs mt-1">
                    {timeAgo(session.updatedAt)}
                  </p>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

     

      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-10 left-10 h-64 w-64 rounded-full bg-orange-500/5 blur-3xl" />
        <div className="absolute bottom-10 right-10 h-64 w-64 rounded-full bg-green-500/5 blur-3xl" />
      </div>

      {/* Header */}
      <div className="relative z-50 flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-zinc-950/80 backdrop-blur-xl">
        <button onClick={() => setStep("creating")} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
         <h2 className="text-white font-semibold text-sm truncate flex items-center gap-1.5">
  <GraduationCap size={14} className="text-orange-400" /> Learning Hub
</h2>
          <p className="text-xs text-zinc-500 truncate">
            {profile?.classOrCourse}{profile?.board ? ` • ${profile.board}` : ""} • {profile?.subjects.slice(0, 2).join(", ")}{(profile?.subjects.length ?? 0) > 2 ? " & more" : ""}
          </p>
        </div>

        {/* XP / Level chip */}
        <button onClick={() => setShowDashboard(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/30 hover:bg-orange-500/20 transition">
          <Star size={12} className="text-orange-400" />
          <span className="text-orange-400 text-xs font-bold">{LEVEL_NAMES[lvl]}</span>
          <span className="text-zinc-500 text-xs">·</span>
          <Zap size={11} className="text-orange-400" />
          <span className="text-orange-400 text-xs font-mono">{progress.xp}</span>
        </button>

        {/* Streak chip */}
        {progress.streak > 0 && (
          <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-red-500/10 border border-red-500/20">
            <Flame size={12} className="text-red-400" />
            <span className="text-red-400 text-xs font-bold">{progress.streak}</span>
          </div>
        )}

        {/* Desktop: individual buttons */}
        <div className="hidden md:flex items-center gap-2">
          <button onClick={() => { setShowHistory(true); loadSessionHistory(); }}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition"
            title="Session History">
            <BookOpen size={18} />
          </button>
          <button onClick={() => setShowLeaderboard(true)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition"
            title="Leaderboard">
            <Trophy size={18} />
          </button>
          <button onClick={() => setShowExport(true)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition"
            title="Export Chat">
            <Download size={18} />
          </button>
          <PomodoroWidget />
        </div>

        {/* Mobile: ⋯ MoreMenu */}
        <div className="md:hidden relative">
          <button onClick={() => setShowMoreMenu(!showMoreMenu)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition">
            <span className="text-xs font-bold">⋯</span>
          </button>
          <AnimatePresence>
            {showMoreMenu && (
              <motion.div
                key="more-menu"
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                className="absolute right-0 top-12 z-50 bg-zinc-900 border border-white/10 rounded-2xl p-2 shadow-2xl w-48"
              >
                <button onClick={() => { setShowHistory(true); loadSessionHistory(); setShowMoreMenu(false); }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition text-left">
                  <BookOpen size={16} className="text-zinc-400" />
                  <span className="text-sm text-white">History</span>
                </button>
                <button onClick={() => { setShowLeaderboard(true); setShowMoreMenu(false); }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition text-left">
                  <Trophy size={16} className="text-zinc-400" />
                  <span className="text-sm text-white">Leaderboard</span>
                </button>
                <button onClick={() => { setShowExport(true); setShowMoreMenu(false); }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition text-left">
                  <Download size={16} className="text-zinc-400" />
                  <span className="text-sm text-white">Export</span>
                </button>
                <div className="px-3 py-2">
                  <p className="text-xs text-zinc-500 mb-1">Pomodoro</p>
                  <PomodoroWidget />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>        {/* Agent switcher */}
        <div className="relative">
          <button onClick={() => setShowAgentMenu(!showAgentMenu)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition">
            <span className={`w-5 h-5 rounded-md ${currentAgentData.bg} flex items-center justify-center`}>
              <currentAgentData.icon size={12} className="text-white" />
            </span>
            <span className="text-sm text-white hidden sm:block">{currentAgentData.name}</span>
            <Repeat2 size={14} className="text-zinc-400" />
          </button>
          <AnimatePresence>
            {showAgentMenu && (
              <motion.div key="agent-menu"
                initial={{ opacity: 0, y: -8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.95 }}
                className="absolute right-0 top-12 z-50 bg-zinc-900 border border-white/10 rounded-2xl p-2 shadow-2xl w-64">
                <p className="text-xs text-zinc-500 px-3 py-1 mb-1">Switch Agent</p>
                {AGENTS.map(agent => (
                  <button key={agent.id} onClick={() => switchAgent(agent.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition ${currentAgent === agent.id ? "bg-white/10" : "hover:bg-white/5"}`}>
                    <div className={`w-8 h-8 rounded-lg ${agent.bg} flex items-center justify-center flex-shrink-0`}>
                      <agent.icon size={16} className="text-white" />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-white">{agent.name}</p>
                      <p className="text-xs text-zinc-500">{agent.desc}</p>
                    </div>
                    {currentAgent === agent.id && <Check size={14} className="text-orange-400 ml-auto" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="relative z-10 flex-1 overflow-y-auto px-4 py-4 space-y-4">
      {messages.map((msg, index) => {
  const safeKey = msg.id && msg.id.trim() !== "" ? msg.id : `msg-fallback-${index}`;
          const agentData = msg.agentType ? AGENTS.find(a => a.id === msg.agentType) : null;
          const isSpeaking = speakingId === msg.id;
          const isCopied = copiedId === msg.id;
          const isEditing = editingId === msg.id;
          const isLastAgent = msg.role === "agent" && index === messages.length - 1;

          return (
            <div key={safeKey} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "agent" && agentData && (
                <div className={`w-8 h-8 rounded-lg ${agentData.bg} flex items-center justify-center flex-shrink-0 mt-1`}>
                  <agentData.icon size={16} className="text-white" />
                </div>
              )}

              <div className="max-w-[min(82%,520px)] flex flex-col gap-1 group">
                <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-br-sm"
                    : "bg-zinc-900 border border-white/10 text-zinc-200 rounded-bl-sm"
                }`}>
                 {msg.role === "agent" && agentData && (
  <p className={`text-xs mb-1.5 ${agentData.color} font-medium flex items-center gap-1`}>
    <agentData.icon size={12} /> {agentData.name}
  </p>
)}
                  {isEditing ? (
                    <div className="flex gap-2">
                      <input value={editText} onChange={e => setEditText(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") sendMessage(editText); if (e.key === "Escape") setEditingId(null); }}
                        className="flex-1 bg-white/10 text-white px-2 py-1 rounded text-sm outline-none" autoFocus />
                      <button onClick={() => sendMessage(editText)} className="text-orange-400 hover:text-orange-300 text-xs px-2">Send</button>
                     <button onClick={() => setEditingId(null)} className="text-zinc-400 hover:text-white text-xs flex items-center justify-center">
  <X size={12} />
</button>
                    </div>
                  ) : (
                    <FormattedMessage content={msg.content} />
                  )}
                </div>

                {/* Action buttons */}
                <div className={`flex flex-wrap gap-1 ${msg.role === "user" ? "justify-end" : "justify-start"} mt-0.5`}>
                  {msg.role === "user" && (
                    <>
                      <button onClick={() => handleCopy(msg.id, msg.content)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-white transition text-[11px]">
                        {isCopied ? <Check size={11} className="text-green-400" /> : <Copy size={11} />}
                        {isCopied ? "Copied" : "Copy"}
                      </button>
                      <button onClick={() => { setEditingId(msg.id); setEditText(msg.content); }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-white transition text-[11px]">
                        <Edit2 size={11} /> Edit
                      </button>
                    </>
                  )}

                  {msg.role === "agent" && (
                    <>
                      <button onClick={() => handleCopy(msg.id, msg.content)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-white transition text-[11px]">
                        {isCopied ? <Check size={11} className="text-green-400" /> : <Copy size={11} />}
                        {isCopied ? "Copied" : "Copy"}
                      </button>
                      <button onClick={() => handleRegenerate(index)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-white transition text-[11px]">
                        <Repeat2 size={11} /> Regenerate
                      </button>
                      <button onClick={() => handleSpeak(msg.id, msg.content)}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] ${isSpeaking ? "bg-orange-500/20 text-orange-400" : "bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-white"}`}>
                        {isSpeaking ? <StopCircle size={11} /> : <Volume2 size={11} />}
                        {isSpeaking ? "Stop" : "Speak"}
                      </button>
                      {/* ── Take Quiz button (only on last agent message) ── */}
                      {isLastAgent && !loading && (
                        <button onClick={() => startQuiz(msg.content)}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 hover:text-purple-300 border border-purple-500/30 transition text-[11px]">
                          <Trophy size={11} /> Take Quiz
                        </button>
                      )}
                      {/* Reactions */}
                      <div className="flex items-center gap-1 ml-1 pl-1 border-l border-white/10">
                      <button
  onClick={() => handleReaction(msg.id, "up")}
  className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] ${
    reactions[msg.id] === "up"
      ? "bg-green-500/20 text-green-400 border border-green-500/30"
      : "bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-green-400"
  }`}
>
  <ThumbsUp size={12} />
</button>
<button
  onClick={() => handleReaction(msg.id, "down")}
  className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] ${
    reactions[msg.id] === "down"
      ? "bg-red-500/20 text-red-400 border border-red-500/30"
      : "bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-red-400"
  }`}
>
  <ThumbsDown size={12} />
</button>
                      </div>
                    </>
                  )}
                </div>

                {/* Timestamp */}
                {msg.timestamp && (
                  <p className={`text-[10px] text-zinc-600 mt-0.5 opacity-0 group-hover:opacity-100 transition-all ${msg.role === "user" ? "text-right" : "text-left"}`}>
                    {timeAgo(msg.timestamp)}
                  </p>
                )}
              </div>

       {msg.role === "user" && (
  user?.photoURL ? (
    <img
      src={user.photoURL}
      alt="User"
      referrerPolicy="no-referrer"
      className={`w-8 h-8 rounded-full flex-shrink-0 mt-1 object-cover ring-2 transition-all duration-300 ${
        loading
          ? "ring-orange-500 shadow-[0_0_8px_2px_rgba(249,115,22,0.6)]"
          : speakingId
          ? "ring-green-500 shadow-[0_0_8px_2px_rgba(74,222,128,0.6)]"
          : "ring-white"
      }`}
      onError={(e) => {
        // Fallback to initials if image fails
        (e.target as HTMLImageElement).style.display = 'none';
        (e.target as HTMLImageElement).parentElement!.innerHTML = `<div class="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0 mt-1 text-xs font-bold text-white ring-2 ring-white">${(user?.displayName || "U").charAt(0).toUpperCase()}</div>`;
      }}
    />
  ) : (
    <div className={`w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0 mt-1 text-xs font-bold text-white ring-2 transition-all duration-300 ${
      loading
        ? "ring-orange-500 shadow-[0_0_8px_2px_rgba(249,115,22,0.6)]"
        : speakingId
        ? "ring-green-500 shadow-[0_0_8px_2px_rgba(74,222,128,0.6)]"
        : "ring-white"
    }`}>
      {(user?.displayName || "U").charAt(0).toUpperCase()}
    </div>
  )
)}
        </div>
      );
    })}

        {loading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-3 items-center"
          >
            <div className={`w-8 h-8 rounded-lg ${currentAgentData.bg} flex items-center justify-center flex-shrink-0`}>
              <currentAgentData.icon size={16} className="text-white animate-pulse" />
            </div>
            <div className="bg-zinc-900 border border-white/10 px-4 py-3 rounded-2xl rounded-bl-sm">
             <p className={`text-xs mb-1.5 ${currentAgentData.color} font-medium`}>
  {currentAgentData.name} is thinking...
</p>
              <div className="flex gap-1.5">
               {[0, 150, 300].map((d, i) => (
  <span key={`dot-${i}`} className={`w-2 h-2 rounded-full animate-bounce ${currentAgentData.bg}`}
    style={{ animationDelay: `${d}ms` }} />
))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Input bar */}
      <div className="relative z-10 px-4 py-3 border-t border-white/10 bg-zinc-950/80 backdrop-blur-xl">
        {/* Draft saved indicator */}
        {input.trim() && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[10px] text-zinc-600 px-1 mb-1 flex items-center gap-1"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-green-500/60" />
            Draft saved
          </motion.p>
        )}
        <div className="flex gap-2">
          {/* Voice mic button */}
          <button onClick={toggleVoice}
            className={`flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center transition ${
              isListening
                ? "bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/40"
                : "bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white hover:bg-zinc-800"
            }`}>
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
          placeholder={isListening ? "Listening…" : `Ask ${currentAgentData.name}…`}
            className="flex-1 bg-zinc-900/80 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-zinc-500 outline-none focus:border-orange-500/50 text-sm"
          />
          <button onClick={() => sendMessage()} disabled={loading || !input.trim()}
            className="px-4 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-green-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition hover:scale-105">
            <Send size={18} />
          </button>
        </div>
        {/* Keyboard shortcuts hint */}
       <div className="hidden sm:flex items-center justify-center gap-3 mt-1">
  {[
    { icon: Slash, desc: "Focus" },
    { icon: X, desc: "Close" },
    { icon: ArrowUp, desc: "Last message" },
  ].map(s => (
    <span key={s.desc} className="flex items-center gap-1 text-[10px] text-zinc-700">
      <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-zinc-500 flex items-center justify-center w-5 h-5">
        <s.icon size={10} />
      </kbd>
      {s.desc}
    </span>
  ))}
</div>
        <p className="text-center text-[10px] text-zinc-600 mt-2">
          <span style={{ background: "linear-gradient(90deg,#f97316,#4ade80)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Bharat Educational Hub — Intelligence Built for Every Student
          </span>
        </p>
      </div>
    </div>
  );
}