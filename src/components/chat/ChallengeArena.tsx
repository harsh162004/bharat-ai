'use client';
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Zap,
  ChevronRight, X, Check, Target,
  Sword, Calendar, Crown,FileText,Shield,
Gauge,Trophy,ThumbsUp,
BookOpen,RotateCcw,
Flame
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import {
  collection, getDocs,
  doc, setDoc, getDoc
} from "firebase/firestore";

// ── Types ──────────────────────────────────────────────────────
type ArenaStep = "home" | "quick_setup" | "daily_setup" | "battle_setup" | "playing" | "result" | "leaderboard";
type GameMode = "quick" | "daily" | "battle";
type Difficulty = "Easy" | "Medium" | "Hard";

interface Question {
  question: string;
  options: string[];
  correct: number;
}

interface ArenaProgress {
  xp: number;
  level: number;
  streak: number;
  lastActiveDate: string;
  totalQuizzes: number;
  totalCorrect: number;
  totalQuestions: number;
  badges: string[];
  dailyCompleted: string;
  bestScore: number;
  battleWins: number;
}

const DEFAULT_PROGRESS: ArenaProgress = {
  xp: 0, level: 0, streak: 0, lastActiveDate: "",
  totalQuizzes: 0, totalCorrect: 0, totalQuestions: 0,
  badges: [], dailyCompleted: "", bestScore: 0, battleWins: 0,
};

const LEVEL_NAMES = ["Rookie", "Fighter", "Warrior", "Champion", "Legend"];
const LEVEL_XP = [0, 300, 800, 2000, 5000];

const ARENA_BADGES = [
  { id: "first_win", name: "First Victory", emoji: "🥇", desc: "Complete your first challenge", condition: (p: ArenaProgress) => p.totalQuizzes >= 1 },
  { id: "perfect", name: "Perfectionist", emoji: "💎", desc: "Score 100% on a quiz", condition: (p: ArenaProgress) => p.bestScore >= 100 },
  { id: "streak_3", name: "On Fire", emoji: "🔥", desc: "3-day challenge streak", condition: (p: ArenaProgress) => p.streak >= 3 },
  { id: "streak_7", name: "Unstoppable", emoji: "⚡", desc: "7-day challenge streak", condition: (p: ArenaProgress) => p.streak >= 7 },
  { id: "warrior", name: "Warrior", emoji: "⚔️", desc: "Win 5 battles", condition: (p: ArenaProgress) => p.battleWins >= 5 },
  { id: "champion", name: "Champion", emoji: "👑", desc: "Reach Champion level", condition: (p: ArenaProgress) => p.level >= 3 },
  { id: "centurion", name: "Centurion", emoji: "🛡️", desc: "Answer 100 questions", condition: (p: ArenaProgress) => p.totalQuestions >= 100 },
  { id: "legend", name: "Legend", emoji: "🌟", desc: "Reach Legend level", condition: (p: ArenaProgress) => p.level >= 4 },
];

const TOPICS = [
  "Data Structures", "Algorithms", "DBMS", "Operating Systems",
  "Computer Networks", "Python", "Java", "JavaScript",
  "Machine Learning", "Web Development", "SQL", "React",
  "Mathematics", "Physics", "Chemistry", "Biology",
  "History", "Geography", "Economics", "General Knowledge",
];

const DAILY_TOPICS = [
  "General Knowledge", "Science", "Mathematics", "Technology",
  "History", "Geography", "Current Affairs", "Sports",
];

function getLevelFromXP(xp: number): number {
  let lvl = 0;
  for (let i = LEVEL_XP.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_XP[i]) { lvl = i; break; }
  }
  return lvl;
}

function getXPInfo(xp: number) {
  const lvl = getLevelFromXP(xp);
  if (lvl >= LEVEL_XP.length - 1) return { current: xp, needed: xp, pct: 100 };
  const base = LEVEL_XP[lvl];
  const next = LEVEL_XP[lvl + 1];
  return { current: xp - base, needed: next - base, pct: Math.round(((xp - base) / (next - base)) * 100) };
}

function playBeep(freq = 440, duration = 0.2) {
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

// ── Firestore helpers ─────────────────────────────────────────
async function loadArenaProgress(uid: string): Promise<ArenaProgress> {
  try {
    const ref = doc(db, "users", uid, "arena_progress", "main");
    const snap = await getDoc(ref);
    return snap.exists() ? { ...DEFAULT_PROGRESS, ...snap.data() as ArenaProgress } : { ...DEFAULT_PROGRESS };
  } catch { return { ...DEFAULT_PROGRESS }; }
}

async function saveArenaProgress(uid: string, progress: ArenaProgress) {
  try {
    await setDoc(doc(db, "users", uid, "arena_progress", "main"), progress, { merge: true });
    const snap = await getDoc(doc(db, "users", uid));
    const name = snap.exists() ? snap.data()?.displayName || "Student" : "Student";
    await setDoc(doc(db, "arena_leaderboard", uid), {
      name, xp: progress.xp, level: progress.level,
      streak: progress.streak, battleWins: progress.battleWins,
    }, { merge: true });
  } catch { /* silent */ }
}

// ── XP Toast ──────────────────────────────────────────────────
function XPToast({ xp, onClose }: { xp: number; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 2000); return () => clearTimeout(t); }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }}
      className="fixed top-16 sm:top-20 right-3 sm:right-4 z-[200] bg-zinc-900 border border-orange-500/40 rounded-xl px-3 sm:px-4 py-2 shadow-xl flex items-center gap-2">
      <Zap size={14} className="text-orange-400" />
      <span className="text-orange-400 font-bold text-xs sm:text-sm">+{xp} XP</span>
    </motion.div>
  );
}

// ── Badge Toast ────────────────────────────────────────────────
function BadgeToast({ badge, onClose }: { badge: typeof ARENA_BADGES[0]; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0, y: 60, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 60, scale: 0.8 }}
      className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-[200] bg-zinc-900 border border-yellow-500/40 rounded-2xl px-4 sm:px-5 py-2.5 sm:py-3 shadow-2xl flex items-center gap-3">
      <span className="text-3xl">{badge.emoji}</span>
      <div>
        <p className="text-yellow-400 font-bold text-xs sm:text-sm">Badge Unlocked: {badge.name}</p>
        <p className="text-zinc-400 text-xs">{badge.desc}</p>
      </div>
      <button onClick={onClose} className="ml-2 text-zinc-500 hover:text-white"><X size={14} /></button>
    </motion.div>
  );
}

// ── Circular Progress ──────────────────────────────────────────
function CircularTimer({ pct, timeLeft, total }: { pct: number; timeLeft: number; total: number }) {
  const radius = 22;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (pct / 100) * circ;
  const color = timeLeft <= 5 ? "#ef4444" : timeLeft <= 10 ? "#f97316" : "#4ade80";
  return (
    <div className="relative flex items-center justify-center w-[52px] h-[52px] sm:w-20 sm:h-20">
      <svg className="w-full h-full" viewBox="0 0 52 52">
        <circle cx={26} cy={26} r={radius} fill="none" stroke="#27272a" strokeWidth={4} />
        <circle cx={26} cy={26} r={radius} fill="none" stroke={color} strokeWidth={4}
          strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset}
          transform="rotate(-90 26 26)" style={{ transition: "stroke-dashoffset 1s linear, stroke 0.3s" }} />
      </svg>
      <div className="absolute text-center">
        <p className={`font-mono font-bold text-sm sm:text-lg leading-none ${timeLeft <= 5 ? "text-red-400" : timeLeft <= 10 ? "text-orange-400" : "text-white"}`}>{timeLeft}</p>
        <p className="text-[8px] sm:text-[9px] text-zinc-600">sec</p>
      </div>
    </div>
  );
}
// ── Main Component ─────────────────────────────────────────────
export default function ChallengeArena({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();

  // ── State ────────────────────────────────────────────────────
  const [step, setStep] = useState<ArenaStep>("home");
  const [gameMode, setGameMode] = useState<GameMode>("quick");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [questionCount, setQuestionCount] = useState(5);
  const [timePerQ, setTimePerQ] = useState(20);

  // Game state
  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [timeLeft, setTimeLeft] = useState(20);
  const [loadingQ, setLoadingQ] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);

  // Progress & UI
  const [progress, setProgress] = useState<ArenaProgress>({ ...DEFAULT_PROGRESS });
  const [xpToast, setXpToast] = useState<number | null>(null);
  const [badgeToast, setBadgeToast] = useState<typeof ARENA_BADGES[0] | null>(null);
  const [leaderboard, setLeaderboard] = useState<{ uid: string; name: string; xp: number; level: number; streak: number; battleWins: number }[]>([]);
  const [loadingLB, setLoadingLB] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load progress on mount ────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    loadArenaProgress(user.uid).then(p => setProgress(p));
  }, [user]);
useEffect(() => {
  if (step !== "playing") return;
  if (timerRef.current) clearInterval(timerRef.current);
  
  timerRef.current = setInterval(() => {
    setTimeLeft(prev => {
      if (prev <= 0) {
        clearInterval(timerRef.current!);
        return 0;
      }
      return prev - 1;
    });
  }, 1000);

  return () => { if (timerRef.current) clearInterval(timerRef.current); };
}, [current, step]);





  // ── Award XP ──────────────────────────────────────────────────
  const awardXP = useCallback(async (amount: number, updater?: (prev: ArenaProgress) => Partial<ArenaProgress>) => {
    if (!user) return;
    setProgress(prev => {
      const today = new Date().toISOString().split("T")[0];
      const newXP = prev.xp + amount;
      const newLevel = getLevelFromXP(newXP);
      let streak = prev.streak;
      const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
      if (prev.lastActiveDate === yesterday) streak += 1;
      else if (prev.lastActiveDate !== today) streak = 1;

      const extraUpdates = updater ? updater(prev) : {};
      const next: ArenaProgress = {
        ...prev, ...extraUpdates,
        xp: newXP, level: newLevel, streak, lastActiveDate: today,
      };

      const newBadges = ARENA_BADGES.filter(b => !prev.badges.includes(b.id) && b.condition(next));
      if (newBadges.length > 0) {
        next.badges = [...prev.badges, ...newBadges.map(b => b.id)];
        setBadgeToast(newBadges[0]);
      }

      saveArenaProgress(user.uid, next);
      return next;
    });
    setXpToast(amount);
    setTimeout(() => setXpToast(null), 2200);
  }, [user]);


 const handleAnswer = useCallback((idx: number) => {
        if (selected !== null) return;
        if (timerRef.current) clearInterval(timerRef.current);
        setSelected(idx);

        const isCorrect = idx === questions[current]?.correct;
        if (isCorrect) playBeep(880, 0.15);
        else playBeep(220, 0.3);

        const newAnswers = [...answers];
        newAnswers[current] = idx;
        setAnswers(newAnswers);

        setTimeout(() => {
            const next = current + 1;
            if (next >= questions.length) {
                const correctCount = newAnswers.filter((a, i) => a === questions[i]?.correct).length;
                const score = Math.round((correctCount / questions.length) * 100);
                const xp = correctCount * 15 + (score === 100 ? 50 : 0);
                setXpEarned(xp);
                const todayStr = new Date().toISOString().split("T")[0];
                awardXP(xp, (prev) => ({
                    totalQuizzes: prev.totalQuizzes + 1,
                    totalCorrect: prev.totalCorrect + correctCount,
                    totalQuestions: prev.totalQuestions + questions.length,
                    bestScore: Math.max(prev.bestScore, score),
                    battleWins: gameMode === "battle" && score >= 70 ? prev.battleWins + 1 : prev.battleWins,
                    dailyCompleted: gameMode === "daily" ? todayStr : prev.dailyCompleted,
                }));
                setStep("result");
            } else {
                setCurrent(next);
                setSelected(null);
                setTimeLeft(timePerQ);
            }
        }, 1200);
    }, [selected, current, questions, answers, timePerQ, gameMode, awardXP]);



// ── Timeout Auto-Advance ──────────────────────────────────────
  useEffect(() => {
    if (timeLeft === 0 && step === "playing" && selected === null && questions.length > 0) {
      setTimeout(() => {
        const newAnswers = [...answers];
        newAnswers[current] = -1;
        setAnswers(newAnswers);
        setSelected(-1);

        setTimeout(() => {
          const next = current + 1;
          if (next >= questions.length) {
            const correctCount = newAnswers.filter((a, i) => a === questions[i]?.correct).length;
            const score = Math.round((correctCount / questions.length) * 100);
            const xp = correctCount * 15 + (score === 100 ? 50 : 0);
            setXpEarned(xp);
            const todayStr = new Date().toISOString().split("T")[0];
            awardXP(xp, (prev) => ({
              totalQuizzes: prev.totalQuizzes + 1,
              totalCorrect: prev.totalCorrect + correctCount,
              totalQuestions: prev.totalQuestions + questions.length,
              bestScore: Math.max(prev.bestScore, score),
              battleWins: gameMode === "battle" && score >= 70 ? prev.battleWins + 1 : prev.battleWins,
              dailyCompleted: gameMode === "daily" ? todayStr : prev.dailyCompleted,
            }));
            setStep("result");
          } else {
            setCurrent(next);
            setSelected(null);
            setTimeLeft(timePerQ);
          }
        }, 800);
      }, 0);
    }
  }, [timeLeft, step, selected, questions, current, answers, timePerQ, gameMode, awardXP]);
  // ── Fetch Questions ───────────────────────────────────────────
  const fetchQuestions = async (topic: string, diff: Difficulty, count: number) => {
    setLoadingQ(true);
    try {
     const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, difficulty: diff, count, agent: "exam_coach" }),
      });
      const data = await res.json();
      if (!data.questions?.length) throw new Error("No questions");
      setQuestions(data.questions);
      setAnswers(new Array(data.questions.length).fill(null));
      setTimeLeft(timePerQ);
    } catch {
      // Fallback questions
      const fallback: Question[] = Array.from({ length: count }, (_, i) => ({
        question: `Sample question ${i + 1} about ${topic}?`,
        options: ["Option A", "Option B", "Option C", "Option D"],
        correct: 0,
      }));
      setQuestions(fallback);
      setAnswers(new Array(fallback.length).fill(null));
      setTimeLeft(timePerQ);
    } finally {
      setLoadingQ(false);
    }
  };

  // ── Start Game ────────────────────────────────────────────────
 const startGame = async () => {
  const today = new Date().toISOString().split("T")[0];
  if (gameMode === "daily" && progress.dailyCompleted === today) return;
  const topic = gameMode === "daily"
    ? DAILY_TOPICS[new Date().getDay() % DAILY_TOPICS.length]
    : selectedTopic;
  setCurrent(0);
  setSelected(null);
  setXpEarned(0);
  setStep("playing");
  await fetchQuestions(topic, difficulty, questionCount);
};
       
  // ── Handle Answer ─────────────────────────────────────────────

  // ── Load Leaderboard ──────────────────────────────────────────
  const loadLeaderboard = async () => {
    setLoadingLB(true);
    try {
      const snap = await getDocs(collection(db, "arena_leaderboard"));
      const data = snap.docs.map(d => ({ uid: d.id, ...d.data() as { name: string; xp: number; level: number; streak: number; battleWins: number } }));
      data.sort((a, b) => b.xp - a.xp);
      setLeaderboard(data.slice(0, 20));
    } catch { /* silent */ }
    finally { setLoadingLB(false); }
  };

  const lvl = getLevelFromXP(progress.xp);
  const xpInfo = getXPInfo(progress.xp);
  const today = new Date().toISOString().split("T")[0];
  const dailyDone = progress.dailyCompleted === today;
  const optionLabels = ["A", "B", "C", "D"];

  // ── HOME ──────────────────────────────────────────────────────
  if (step === "home") {
    return (
      <div className="flex flex-col h-full min-h-[100dvh] sm:min-h-0 w-full bg-black text-white overflow-hidden relative">
        {/* Animated ambient background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-1/4 h-[600px] w-[600px] rounded-full bg-gradient-to-b from-yellow-500/[0.06] to-transparent blur-[120px] animate-pulse" style={{ animationDuration: "6s" }} />
          <div className="absolute bottom-0 right-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-t from-orange-500/[0.06] to-transparent blur-[100px] animate-pulse" style={{ animationDuration: "8s", animationDelay: "2s" }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[400px] w-[400px] rounded-full bg-red-500/[0.04] blur-[80px]" />
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.06] bg-zinc-950/60 backdrop-blur-xl">
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={onBack}
            className="p-2 sm:p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all">
            <ArrowLeft size={18} />
          </motion.button>
          <div>
           <h1 className="flex items-center gap-2 text-white font-bold text-base sm:text-lg tracking-tight">
  <Trophy size={20} className="text-yellow-400" />
  Challenge Arena
</h1>
            <p className="text-zinc-500 text-[10px] sm:text-xs font-medium tracking-wide uppercase">Quiz • Daily • Battle</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { setStep("leaderboard"); loadLeaderboard(); }}
              className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-br from-yellow-500/20 to-orange-500/10 border border-yellow-500/30 text-yellow-400 hover:text-yellow-300 hover:border-yellow-500/50 transition-all shadow-lg shadow-yellow-500/10"
            >
              <Crown size={16} />
            </motion.button>
          </div>
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 pb-20 sm:pb-5 space-y-4 sm:space-y-5">

          {/* Level Card */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="bg-gradient-to-br from-yellow-500/12 via-orange-500/8 to-red-500/5 border border-white/[0.06] rounded-2xl sm:rounded-3xl p-4 sm:p-6 relative overflow-hidden">
            {/* Decorative elements */}
            <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-yellow-500/5 blur-2xl" />
            <div className="absolute bottom-0 left-0 w-24 h-24 rounded-full bg-orange-500/5 blur-xl" />

            <div className="relative flex items-center justify-between mb-4">
              <div>
                <p className="text-[9px] sm:text-[10px] text-zinc-500 font-bold uppercase tracking-[0.2em] mb-1">Arena Rank</p>
                <p className="text-white font-bold text-2xl sm:text-3xl tracking-tight">{LEVEL_NAMES[lvl]}</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] sm:text-[10px] text-zinc-500 font-bold uppercase tracking-[0.2em] mb-1">Total XP</p>
                <p className="text-yellow-400 font-bold text-2xl sm:text-3xl flex items-center gap-1.5 tabular-nums">
                  <Zap size={20} className="text-yellow-500" /> {progress.xp}
                </p>
              </div>
            </div>

            <div className="relative">
              <div className="h-2.5 bg-zinc-900/80 rounded-full overflow-hidden mb-2">
                <motion.div initial={{ width: 0 }} animate={{ width: `${xpInfo.pct}%` }} transition={{ duration: 1.2, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-yellow-400 via-orange-400 to-orange-500 rounded-full shadow-[0_0_10px_rgba(249,115,22,0.3)]" />
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[9px] sm:text-[10px] text-zinc-600 font-medium">{xpInfo.current}/{xpInfo.needed} XP to next rank</p>
                <p className="text-[9px] sm:text-[10px] text-orange-400/70 font-medium">{xpInfo.pct}%</p>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-4 sm:mt-5">
              {[
               { label: "Streak", value: `${progress.streak}d`, icon: Flame, color: "from-orange-400 to-red-500" },
{ label: "Quizzes", value: progress.totalQuizzes, icon: FileText, color: "from-blue-400 to-blue-600" },
{ label: "Battles Won", value: progress.battleWins, icon: Sword, color: "from-purple-400 to-purple-600" },
              ].map((s, i) => (
                <motion.div 
                  key={s.label} 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.1 }}
                  className="bg-black/20 rounded-xl p-2 sm:p-3 text-center border border-white/[0.04]"
                >
                 <div className="flex justify-center mb-1">
  <s.icon size={20} className="text-white" />
</div>
                  <p className="text-white font-bold text-base sm:text-xl tabular-nums">{s.value}</p>
                  <p className="text-zinc-500 text-[10px] sm:text-xs font-medium mt-0.5">{s.label}</p>
                  <div className="h-0.5 bg-zinc-800 rounded-full mt-2 overflow-hidden">
                    <div className={`h-full bg-gradient-to-r ${s.color} rounded-full`} style={{ width: '60%' }} />
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Mode Cards */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-1 mb-1">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="text-xs text-zinc-500 uppercase tracking-[0.15em] font-bold">Choose Your Challenge</p>
            </div>

            {/* Quick Quiz */}
            <motion.button initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
              whileHover={{ scale: 1.01, x: 4 }} whileTap={{ scale: 0.99 }}
              onClick={() => { setGameMode("quick"); setStep("quick_setup"); }}
              className="w-full flex items-center gap-4 p-4 sm:p-5 rounded-2xl border border-white/[0.06] bg-gradient-to-r from-blue-500/[0.08] to-transparent hover:from-blue-500/15 transition-all text-left group relative overflow-hidden min-h-[80px]">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/30 transition-all group-hover:scale-105">
                <Target size={24} className="text-white" />
              </div>
              <div className="relative flex-1">
                <div className="flex items-center gap-2">
                <p className="flex items-center gap-2 text-white font-bold text-sm sm:text-base">
  <Target size={18} className="text-blue-400" />
  Quick Quiz
</p>
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 text-[8px] sm:text-[9px] font-bold border border-blue-500/20">POPULAR</span>
                </div>
                <p className="text-zinc-500 text-xs sm:text-sm mt-0.5">Pick any topic • Set difficulty • Beat the timer</p>
                <div className="flex items-center gap-2 mt-2.5">
                  <span className="px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-medium border border-blue-500/15">Any Topic</span>
                  <span className="px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-medium border border-blue-500/15">5-15 Questions</span>
                </div>
              </div>
              <ChevronRight size={18} className="relative text-zinc-600 group-hover:text-white group-hover:translate-x-1 transition-all" />
            </motion.button>

            {/* Daily Challenge */}
            <motion.button initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}
              whileHover={{ scale: 1.01, x: 4 }} whileTap={{ scale: 0.99 }}
              onClick={() => { setGameMode("daily"); setStep("daily_setup"); }}
              className={`w-full flex items-center gap-4 p-5 rounded-2xl border transition-all text-left group relative overflow-hidden ${dailyDone ? "border-green-500/25 bg-gradient-to-r from-green-500/8 to-transparent" : "border-white/[0.06] bg-gradient-to-r from-green-500/[0.08] to-transparent hover:from-green-500/15"}`}>
              <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className={`relative w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg transition-all group-hover:scale-105 ${dailyDone ? "bg-gradient-to-br from-green-400 to-green-600 shadow-green-500/20" : "bg-gradient-to-br from-green-500 to-emerald-700 shadow-green-500/20 group-hover:shadow-green-500/30"}`}>
                {dailyDone ? <Check size={24} className="text-white" /> : <Calendar size={24} className="text-white" />}
              </div>
              <div className="relative flex-1">
                <div className="flex items-center gap-2">
                  <p className="flex items-center gap-2 text-white font-bold text-sm sm:text-base">
  <Calendar size={18} className="text-green-400" />
  Daily Challenge
</p>
                  {dailyDone && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 text-[9px] font-bold border border-green-500/30">COMPLETED ✓</motion.span>}
                </div>
                <p className="text-zinc-500 text-xs sm:text-sm mt-0.5">Daily topic • Maintain your streak • Earn bonus XP</p>
                <div className="flex items-center gap-2 mt-2.5">
               <span className="px-2.5 py-1 rounded-full bg-green-500/10 text-green-400 text-[10px] font-medium border border-green-500/15 flex items-center gap-1">
  <Flame size={12} />
  {progress.streak} day streak
</span>
                  {dailyDone && <span className="px-2.5 py-1 rounded-full bg-green-500/10 text-green-400 text-[10px] font-medium border border-green-500/15">Come back tomorrow!</span>}
                </div>
              </div>
              <ChevronRight size={18} className="relative text-zinc-600 group-hover:text-white group-hover:translate-x-1 transition-all" />
            </motion.button>

            {/* Battle Mode */}
            <motion.button initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}
              whileHover={{ scale: 1.01, x: 4 }} whileTap={{ scale: 0.99 }}
              onClick={() => { setGameMode("battle"); setStep("battle_setup"); }}
              className="w-full flex items-center gap-4 p-4 sm:p-5 rounded-2xl border border-white/[0.06] bg-gradient-to-r from-red-500/[0.08] to-transparent hover:from-red-500/15 transition-all text-left group relative overflow-hidden min-h-[80px]">
              <div className="absolute inset-0 bg-gradient-to-r from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center flex-shrink-0 shadow-lg shadow-red-500/20 group-hover:shadow-red-500/30 transition-all group-hover:scale-105">
                <Sword size={24} className="text-white" />
              </div>
              <div className="relative flex-1">
                <div className="flex items-center gap-2">
                 <p className="flex items-center gap-2 text-white font-bold text-sm sm:text-base">
  <Sword size={18} className="text-red-400" />
  Battle Mode
</p>
                  <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 text-[8px] sm:text-[9px] font-bold border border-red-500/20">HARD</span>
                </div>
                <p className="text-zinc-500 text-xs sm:text-sm mt-0.5">Hard questions • Less time • Win XP battles</p>
                <div className="flex items-center gap-2 mt-2.5">
                  <span className="px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 text-[10px] font-medium border border-red-500/15">Hard Only</span>
                  <span className="px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 text-[10px] font-medium border border-red-500/15">⚔️ {progress.battleWins} wins</span>
                </div>
              </div>
              <ChevronRight size={18} className="relative text-zinc-600 group-hover:text-white group-hover:translate-x-1 transition-all" />
            </motion.button>
          </div>

          {/* Badges */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <div className="flex items-center gap-2 px-1 mb-3">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="text-xs text-zinc-500 uppercase tracking-[0.15em] font-bold">Your Badges</p>
              <span className="text-zinc-700 text-[10px] sm:text-xs ml-auto">{progress.badges.length}/{ARENA_BADGES.length} unlocked</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ARENA_BADGES.map((badge, i) => {
                const unlocked = progress.badges.includes(badge.id);
                return (
                  <motion.div 
                    key={badge.id} 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.5 + i * 0.03 }}
                    className={`p-2.5 sm:p-3 rounded-xl border text-center transition-all relative overflow-hidden ${unlocked ? "border-yellow-500/30 bg-gradient-to-b from-yellow-500/10 to-yellow-500/5 shadow-sm" : "border-white/[0.04] bg-white/[0.02] opacity-40"}`}
                  >
                    {unlocked && (
                      <div className="absolute top-0 right-0 w-8 h-8 bg-gradient-to-bl from-yellow-500/20 to-transparent rounded-bl-xl" />
                    )}
                    <p className={`text-xl sm:text-2xl mb-1 sm:mb-1.5 transition-transform ${unlocked ? 'grayscale-0' : 'grayscale'}`}>{badge.emoji}</p>
                    <p className={`text-[9px] sm:text-[10px] font-semibold leading-tight ${unlocked ? "text-yellow-400" : "text-zinc-600"}`}>{badge.name}</p>
                    <p className={`text-[8px] sm:text-[9px] mt-0.5 leading-tight ${unlocked ? "text-zinc-500" : "text-zinc-700"}`}>{badge.desc}</p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  // ── QUICK SETUP ───────────────────────────────────────────────
  if (step === "quick_setup" || step === "battle_setup") {
    const isBattle = step === "battle_setup";
    return (
      <div className="flex flex-col h-full min-h-[100dvh] sm:min-h-0 w-full bg-black text-white overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className={`absolute top-0 right-0 h-[500px] w-[500px] rounded-full blur-[120px] ${isBattle ? "bg-red-500/[0.05]" : "bg-blue-500/[0.05]"}`} />
          <div className={`absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full blur-[100px] ${isBattle ? "bg-orange-500/[0.04]" : "bg-green-500/[0.04]"}`} />
        </div>
        <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.06] bg-zinc-950/50 backdrop-blur-xl">
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setStep("home")}
            className="p-2 sm:p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all">
            <ArrowLeft size={18} />
          </motion.button>
          <div>
<h1 className="flex items-center gap-2 text-white font-bold text-base sm:text-lg tracking-tight">
  {isBattle ? (
    <Sword size={20} className="text-red-400" />
  ) : (
    <Zap size={20} className="text-blue-400" />
  )}
  {isBattle ? "Battle Setup" : "Quick Quiz Setup"}
</h1>
            <p className="text-zinc-500 text-xs font-medium">{isBattle ? "Hard mode — fight for XP" : "Choose your challenge"}</p>
          </div>
          <div className="ml-auto">
            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wider uppercase border ${isBattle ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
              {isBattle ? 'HARD ONLY' : 'CUSTOM'}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 pb-20 sm:pb-5 space-y-5 sm:space-y-6">

          {/* Topic */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
                <p className="text-sm font-semibold text-white tracking-wide">Select Topic</p>
              </div>
              <span className="text-zinc-600 text-xs">{selectedTopic ? '✓' : 'Required'}</span>
            </div>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-2 gap-2 max-h-[40vh] overflow-y-auto pr-1">
              {TOPICS.map((t, i) => (
                <motion.button key={t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
                  whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedTopic(t)}
                  className={`p-3 sm:p-3.5 rounded-xl border text-sm text-left transition-all relative overflow-hidden ${selectedTopic === t ? `${isBattle ? "border-red-500/50 bg-gradient-to-r from-red-500/15 to-red-600/5 text-red-300 shadow-sm" : "border-orange-500/50 bg-gradient-to-r from-orange-500/15 to-orange-600/5 text-orange-300 shadow-sm"}` : "border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.05]"}`}>
                  {selectedTopic === t && (
                    <motion.div layoutId="topic-indicator" className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-full ${isBattle ? 'bg-red-500' : 'bg-orange-500'}`} />
                  )}
                  <span className="relative">{t}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Difficulty — hidden for battle (always Hard) */}
          {!isBattle && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="flex items-center gap-2 mb-2 sm:mb-3">
                <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
                <p className="text-sm font-semibold text-white tracking-wide">Difficulty</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                {(["Easy", "Medium", "Hard"] as Difficulty[]).map(d => (
                  <motion.button 
                    key={d} 
                    whileHover={{ scale: 1.03, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setDifficulty(d)}
                    className={`py-3 sm:py-3.5 rounded-xl border text-sm font-semibold transition-all ${difficulty === d ? "border-orange-500/50 bg-gradient-to-b from-orange-500/15 to-orange-600/5 text-orange-300 shadow-sm" : "border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.05]"}`}>
                  <div className="flex justify-center mb-1">
  {d === "Easy" ? (
    <Shield size={20} className="text-green-400" />
  ) : d === "Medium" ? (
    <Gauge size={20} className="text-yellow-400" />
  ) : (
    <Flame size={20} className="text-red-400" />
  )}
</div>
                    <span>{d}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Questions */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
                <p className="text-sm font-semibold text-white tracking-wide">Questions</p>
              </div>
              <span className="text-orange-400 text-sm font-bold tabular-nums">{questionCount}</span>
            </div>
            <div className="flex gap-2">
              {[5, 8, 10, 15].map(n => (
                <motion.button 
                  key={n} 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setQuestionCount(n)}
                  className={`flex-1 py-2.5 sm:py-3 rounded-xl border text-sm font-semibold transition-all ${questionCount === n ? "border-orange-500/50 bg-gradient-to-b from-orange-500/15 to-orange-600/5 text-orange-300 shadow-sm" : "border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.05]"}`}>
                  {n}
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Time per question */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
                <p className="text-sm font-semibold text-white tracking-wide">Time per Question</p>
              </div>
              <span className="text-orange-400 text-sm font-bold tabular-nums">{timePerQ}s</span>
            </div>
            <div className="flex gap-2">
              {(isBattle ? [10, 15, 20] : [15, 20, 30, 45]).map(t => (
                <motion.button 
                  key={t} 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setTimePerQ(t)}
                  className={`flex-1 py-2.5 sm:py-3 rounded-xl border text-sm font-semibold transition-all ${timePerQ === t ? "border-orange-500/50 bg-gradient-to-b from-orange-500/15 to-orange-600/5 text-orange-300 shadow-sm" : "border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.05]"}`}>
                  {t}s
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Configuration summary */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25 }}
            className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04] space-y-2"
          >
            <p className="text-[9px] sm:text-[10px] text-zinc-600 font-bold uppercase tracking-[0.15em]">Challenge Summary</p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-500">Topic</span>
              <span className="text-white font-medium">{selectedTopic || "—"}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-500">Difficulty</span>
              <span className="text-white font-medium">{isBattle ? 'Hard' : difficulty}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-500">Questions</span>
              <span className="text-white font-medium">{questionCount}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-500">Time Limit</span>
              <span className="text-white font-medium">{timePerQ}s each</span>
            </div>
          </motion.div>

          <motion.button 
            whileHover={{ scale: 1.01 }} 
            whileTap={{ scale: 0.99 }}
            onClick={() => { if (isBattle) setDifficulty("Hard"); startGame(); }}
            disabled={!selectedTopic}
            className={`w-full py-3.5 sm:py-4 rounded-2xl text-white font-bold text-base sm:text-lg flex items-center justify-center gap-2 sm:gap-2.5 disabled:opacity-30 disabled:cursor-not-allowed shadow-xl transition-all ${isBattle ? "bg-gradient-to-r from-red-500 via-orange-500 to-orange-400 shadow-red-500/20 hover:shadow-red-500/30" : "bg-gradient-to-r from-orange-500 via-orange-400 to-green-500 shadow-orange-500/20 hover:shadow-orange-500/30"}`}>
           {isBattle ? (
  <Sword size={20} className="text-white" />
) : (
  <Zap size={20} className="text-white" />
)}
            {isBattle ? "Start Battle" : "Start Quiz"}
            <ChevronRight size={20} className="opacity-80" />
          </motion.button>
        </div>
      </div>
    );
  }

  // ── DAILY SETUP ───────────────────────────────────────────────
  if (step === "daily_setup") {
    const todayTopic = DAILY_TOPICS[new Date().getDay() % DAILY_TOPICS.length];
    const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    return (
      <div className="flex flex-col h-full min-h-[100dvh] sm:min-h-0 w-full bg-black text-white overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 right-0 h-[500px] w-[500px] rounded-full bg-green-500/[0.05] blur-[120px]" />
          <div className="absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-emerald-500/[0.04] blur-[100px]" />
        </div>
        <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.06] bg-zinc-950/50 backdrop-blur-xl">
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setStep("home")}
            className="p-2 sm:p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all">
            <ArrowLeft size={18} />
          </motion.button>
          <div>
           <h1 className="flex items-center gap-2 text-white font-bold text-base sm:text-lg tracking-tight">
  <Calendar size={20} className="text-green-400" />
  Daily Challenge
</h1>
            <p className="text-zinc-500 text-[10px] sm:text-xs font-medium">{today}</p>
          </div>
          <div className="ml-auto">
            <span className="px-2.5 py-1 rounded-lg bg-green-500/10 text-green-400 text-[10px] font-bold tracking-wider uppercase border border-green-500/20">DAILY</span>
          </div>
        </div>
        <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 pb-20 sm:pb-5 flex flex-col items-center justify-center">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring" }}
            className="w-full max-w-sm bg-gradient-to-br from-green-500/12 via-emerald-500/8 to-transparent border border-green-500/20 rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-green-500/10 to-transparent rounded-bl-full" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-emerald-500/10 to-transparent rounded-tr-full" />

            <motion.div
  initial={{ scale: 0 }}
  animate={{ scale: 1 }}
  transition={{ delay: 0.2, type: "spring" }}
  className="flex justify-center mb-3 relative"
>
  <Calendar size={64} className="text-green-400" />
</motion.div>
            <p className="text-zinc-500 text-sm mb-1 relative">{"Today's Challenge"}</p>
            <p className="text-white font-bold text-2xl sm:text-3xl mb-4 sm:mb-5 relative tracking-tight">{todayTopic}</p>

            <div className="flex items-center justify-center gap-3 mb-6 relative">
              <span className="px-3 py-1.5 rounded-full bg-green-500/12 text-green-400 text-xs font-medium border border-green-500/20">10 Questions</span>
              <span className="px-3 py-1.5 rounded-full bg-green-500/12 text-green-400 text-xs font-medium border border-green-500/20">🔥 {progress.streak} streak</span>
            </div>

            {dailyDone ? (
              <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="p-4 sm:p-5 rounded-2xl bg-green-500/10 border border-green-500/20 relative">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-2 sm:mb-3">
                  <Check size={24} className="text-green-400" />
                </div>
                <p className="text-green-400 font-bold text-base sm:text-lg">Completed Today!</p>
                <p className="text-zinc-500 text-xs sm:text-sm mt-1">Come back tomorrow for a new challenge</p>
              </motion.div>
            ) : (
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
onClick={async () => {
  setQuestionCount(10);
  setDifficulty("Medium");
  setSelectedTopic(todayTopic);
  // startGame reads selectedTopic from state which isn't updated yet,
  // so call fetchQuestions directly with the known topic
  setCurrent(0);
  setSelected(null);
  setXpEarned(0);
  setStep("playing");
  await fetchQuestions(todayTopic, "Medium", 10);
}}
  className="w-full py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500 text-white font-bold text-base sm:text-lg shadow-xl shadow-green-500/20 hover:shadow-green-500/30 transition-all relative flex items-center justify-center gap-2">
  <Trophy size={20} className="text-white" />
  <span>Accept Challenge</span>
</motion.button>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // ── PLAYING ───────────────────────────────────────────────────
  if (step === "playing") {
    const q = questions[current];
    const timerPct = (timeLeft / timePerQ) * 100;
    const isBattle = gameMode === "battle";

    if (loadingQ || !q) {
      return (
        <div className="flex flex-col items-center justify-center h-full bg-black text-white gap-4 sm:gap-5">
          <div className="w-12 h-12 sm:w-16 sm:h-16 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-zinc-400 text-xs sm:text-sm">Preparing your challenge…</p>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full min-h-[100dvh] sm:min-h-0 w-full bg-black text-white overflow-hidden relative">
<AnimatePresence>
  {xpToast && <XPToast key="xp-toast" xp={xpToast} onClose={() => setXpToast(null)} />}
  {badgeToast && <BadgeToast key="badge-toast" badge={badgeToast} onClose={() => setBadgeToast(null)} />}
</AnimatePresence>

        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className={`absolute top-0 right-0 h-[400px] w-[400px] rounded-full blur-[100px] ${isBattle ? "bg-red-500/[0.04]" : "bg-orange-500/[0.04]"}`} />
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3 sm:py-3 border-b border-white/[0.06] bg-zinc-950/80 backdrop-blur-xl">
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setStep("home")} className="p-2 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all">
            <X size={18} />
          </motion.button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] sm:text-xs text-zinc-500 font-medium">Question {current + 1}/{questions.length}</span>
              {isBattle && 
<span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 text-[9px] sm:text-[10px] font-bold border border-red-500/20 tracking-wider flex items-center gap-1">
  <Sword size={10} />
  BATTLE
</span>
              }
              {gameMode === "daily" && 
             <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-green-500/15 text-green-400 text-[9px] sm:text-[10px] font-bold border border-green-500/20 tracking-wider flex items-center gap-1">
  <Calendar size={10} />
  DAILY
</span>
              }
            </div>
            <div className="h-1 sm:h-1.5 bg-zinc-900 rounded-full overflow-hidden">
              <motion.div 
                animate={{ width: `${((current + 1) / questions.length) * 100}%` }}
                transition={{ duration: 0.5 }}
                className={`h-full rounded-full ${isBattle ? "bg-gradient-to-r from-red-500 to-orange-500" : "bg-gradient-to-r from-orange-500 to-green-500"}`} 
              />
            </div>
          </div>
          <CircularTimer pct={timerPct} timeLeft={timeLeft} total={timePerQ} />
        </div>

        {/* Question */}
        <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-5 py-4 sm:py-6 pb-20 sm:pb-5 flex flex-col gap-4 sm:gap-5">
          <motion.div 
            key={current} 
            initial={{ x: 30, opacity: 0, scale: 0.98 }} 
            animate={{ x: 0, opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className={`p-4 sm:p-5 rounded-2xl border relative overflow-hidden ${isBattle ? "border-red-500/15 bg-gradient-to-br from-red-500/8 to-transparent" : "border-white/[0.06] bg-white/[0.03]"}`}>
            <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-orange-500/30 to-transparent" />
            <p className="text-white font-semibold text-sm sm:text-base leading-relaxed">{q.question}</p>
          </motion.div>

          <div className="space-y-2.5">
            {q.options.map((opt, i) => {
              const isSelected = selected === i;
              const isCorrect = i === q.correct;
              const showResult = selected !== null;
              let cls = "border-white/[0.06] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06] hover:border-white/15 hover:translate-x-1";
              if (showResult) {
                if (isCorrect) cls = "border-green-500/50 bg-gradient-to-r from-green-500/15 to-green-600/5 text-green-300";
                else if (isSelected) cls = "border-red-500/50 bg-gradient-to-r from-red-500/15 to-red-600/5 text-red-300";
                else cls = "border-white/[0.04] bg-white/[0.02] text-zinc-600 opacity-60";
              }
             return (
                <motion.button
                  key={`option-${current}-${i}`}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }} 
                  animate={{ opacity: 1, y: 0, scale: 1 }} 
                  transition={{ delay: i * 0.08, duration: 0.3 }}
                  whileHover={selected === null ? { scale: 1.01, x: 4 } : {}}
                  whileTap={selected === null ? { scale: 0.98 } : {}}
                  onClick={() => selected === null && handleAnswer(i)}
                  disabled={selected !== null}
                  className={`w-full text-left px-4 py-4 sm:py-4 rounded-xl border text-sm transition-all flex items-center gap-3 min-h-[56px] ${cls}`}
                >
                  <span className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all ${showResult && isCorrect ? 'border-green-500 bg-green-500/20 text-green-400' : showResult && isSelected && !isCorrect ? 'border-red-500 bg-red-500/20 text-red-400' : 'border-current'}`}>
                    {optionLabels[i]}
                  </span>
                  <span className="flex-1 font-medium">{opt}</span>
                  {showResult && isCorrect && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}><Check size={18} className="text-green-400 flex-shrink-0" /></motion.div>}
                  {showResult && isSelected && !isCorrect && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}><X size={18} className="text-red-400 flex-shrink-0" /></motion.div>}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── RESULT ────────────────────────────────────────────────────
  if (step === "result") {
    const correct = answers.filter((a, i) => a === questions[i]?.correct).length;
    const score = Math.round((correct / questions.length) * 100);
   
   
    const scoreBg = score >= 80 ? "from-green-500/15 via-emerald-500/10 to-transparent" : score >= 60 ? "from-orange-500/15 via-yellow-500/10 to-transparent" : "from-red-500/15 via-orange-500/10 to-transparent";
    const scoreLabel = score >= 80 ? "Outstanding" : score >= 60 ? "Good Job" : "Keep Practicing";

    return (
      <div className="flex flex-col h-full min-h-[100dvh] sm:min-h-0 w-full bg-black text-white overflow-hidden relative">
       <AnimatePresence>
  {xpToast && <XPToast key="xp-toast" xp={xpToast} onClose={() => setXpToast(null)} />}
  {badgeToast && <BadgeToast key="badge-toast" badge={badgeToast} onClose={() => setBadgeToast(null)} />}
</AnimatePresence>
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[500px] rounded-full bg-gradient-to-b from-orange-500/[0.06] to-transparent blur-[100px]" />
          <div className="absolute bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-gradient-to-t from-green-500/[0.04] to-transparent blur-[80px]" />
        </div>

        <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.06] bg-zinc-950/50 backdrop-blur-xl">
          <h1 className="text-white font-bold text-base sm:text-lg tracking-tight">🏁 Challenge Complete!</h1>
          <div className="ml-auto">
            <span className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold tracking-wider uppercase border ${score >= 80 ? 'bg-green-500/10 text-green-400 border-green-500/20' : score >= 60 ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
              {scoreLabel}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 pb-20 sm:pb-5 space-y-5 sm:space-y-6">

          {/* Score */}
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }} 
            animate={{ scale: 1, opacity: 1, y: 0 }} 
            transition={{ type: "spring", duration: 0.6 }}
            className={`bg-gradient-to-br ${scoreBg} border border-white/[0.06] rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-center relative overflow-hidden`}
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-0.5 bg-gradient-to-r from-transparent via-orange-500/30 to-transparent" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border border-white/[0.03]" />

          
           <div className="flex flex-col items-center justify-center gap-2 relative">
  <motion.div
    initial={{ scale: 0 }}
    animate={{ scale: 1 }}
    transition={{ delay: 0.2, type: "spring" }}
    className="flex justify-center mb-1"
  >
    {score >= 80 ? (
      <Trophy size={40} className="sm:w-12 sm:h-12 text-yellow-400" />
    ) : score >= 60 ? (
      <ThumbsUp size={40} className="sm:w-12 sm:h-12 text-orange-400" />
    ) : (
      <BookOpen size={40} className="sm:w-12 sm:h-12 text-blue-400" />
    )}
  </motion.div>
  <div className="flex items-baseline gap-1">
    <span className={`font-bold text-4xl sm:text-5xl tabular-nums ${score >= 80 ? "text-green-400" : score >= 60 ? "text-orange-400" : "text-red-400"}`}>
      {score}
    </span>
    <span className="text-xl text-zinc-600 font-medium">/100</span>
  </div>
</div>



            <p className="text-zinc-500 text-sm mt-2 relative">{correct}/{questions.length} correct answers</p>
            <div className="mt-4 sm:mt-5 h-2 sm:h-2.5 bg-zinc-900/80 rounded-full overflow-hidden max-w-xs mx-auto relative">
              <motion.div 
                initial={{ width: 0 }} 
                animate={{ width: `${score}%` }} 
                transition={{ delay: 0.4, duration: 1.2, ease: "easeOut" }}
                className={`h-full rounded-full ${score >= 80 ? "bg-gradient-to-r from-green-400 to-emerald-500 shadow-[0_0_10px_rgba(74,222,128,0.3)]" : score >= 60 ? "bg-gradient-to-r from-orange-400 to-yellow-500 shadow-[0_0_10px_rgba(249,115,22,0.3)]" : "bg-gradient-to-r from-red-400 to-orange-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]"}`} 
              />
            </div>
            <div className="flex items-center justify-center gap-3 mt-5 relative">
              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-yellow-500/15 text-yellow-400 text-xs sm:text-sm font-bold border border-yellow-500/20 flex items-center gap-1.5">
                <Zap size={14} /> +{xpEarned} XP
              </span>
              {score === 100 && (
                <motion.span 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.6, type: "spring" }}
                  className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-purple-500/15 text-purple-400 text-xs sm:text-sm font-bold border border-purple-500/20"
                >
              <div className="flex items-center gap-1.5">
  <Trophy size={14} />
  Perfect Score!
</div>
                </motion.span>
              )}
            </div>
          </motion.div>

          {/* Answer review */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-2 sm:mb-3">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-[0.15em] font-bold">Answer Review</p>
            </div>
            {questions.map((q, i) => {
              const userAns = answers[i];
              const correct2 = userAns === q.correct;
              return (
               <motion.div 
  key={`review-${i}`}
                  initial={{ opacity: 0, y: 10, x: -10 }} 
                  animate={{ opacity: 1, y: 0, x: 0 }} 
                  transition={{ delay: 0.5 + i * 0.05, duration: 0.3 }}
                  className={`p-3 sm:p-4 rounded-xl border text-sm ${correct2 ? "border-green-500/20 bg-gradient-to-r from-green-500/8 to-transparent" : "border-red-500/20 bg-gradient-to-r from-red-500/8 to-transparent"}`}
                >
                  <div className="flex items-start gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${correct2 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      {correct2 ? (
  <Check size={12} />
) : (
  <X size={12} />
)}
                    </span>
                    <div className="flex-1">
                      <p className="text-white font-medium text-sm sm:text-base mb-1.5">{i + 1}. {q.question}</p>
                      <p className={`text-xs ${correct2 ? "text-green-400" : "text-red-400"}`}>
                        Your answer: {userAns !== null && userAns !== -1 ? q.options[userAns] : "Timed out"}
                      </p>
                      {!correct2 && <p className="text-xs text-green-400 mt-0.5">✓ Correct: {q.options[q.correct]}</p>}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 pt-2 pb-4">
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => { setCurrent(0); setSelected(null); setStep("home"); }}
              className="flex-1 py-3 sm:py-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] text-white font-medium hover:bg-white/[0.08] transition-all text-sm">
              <div className="flex items-center justify-center gap-2">
  <ArrowLeft size={18} />
  <span>Home</span>
</div>
            </motion.button>
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => { setCurrent(0); setSelected(null); setAnswers([]); startGame(); }}
              className="flex-1 py-3 sm:py-3.5 rounded-2xl bg-gradient-to-r from-orange-500 via-orange-400 to-green-500 text-white font-medium shadow-lg shadow-orange-500/20 hover:shadow-orange-500/30 transition-all text-sm">
             <div className="flex items-center justify-center gap-2">
  <RotateCcw size={18} />
  <span>Play Again</span>
</div>
            </motion.button>
          </div>
        </div>
      </div>
    );
  }

  // ── LEADERBOARD ───────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full min-h-[100dvh] sm:min-h-0 w-full bg-black text-white overflow-hidden relative">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[400px] w-[400px] rounded-full bg-yellow-500/[0.04] blur-[100px]" />
      </div>
      <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.06] bg-zinc-950/50 backdrop-blur-xl">
        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setStep("home")}
          className="p-2 sm:p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all">
          <ArrowLeft size={18} />
        </motion.button>
        <div>
         <h1 className="flex items-center gap-2 text-white font-bold text-base sm:text-lg tracking-tight">
  <Crown size={20} className="text-yellow-400" />
  Arena Leaderboard
</h1>
          <p className="text-zinc-500 text-[10px] sm:text-xs font-medium">Top challengers ranked by XP</p>
        </div>
        <div className="ml-auto">
          <span className="px-2 py-1 rounded-lg bg-yellow-500/10 text-yellow-400 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase border border-yellow-500/20">LIVE</span>
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 pb-20 sm:pb-5">
        {loadingLB ? (
          <div className="flex flex-col items-center justify-center py-12 sm:py-16 gap-3 sm:gap-4">
            <div className="w-8 h-8 sm:w-10 sm:h-10 border-3 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
            <p className="text-zinc-500 text-xs sm:text-sm">Loading rankings...</p>
          </div>
        ) : leaderboard.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16">
            <p className="text-5xl sm:text-6xl mb-3 sm:mb-4">🏆</p>
            <p className="text-white font-semibold text-base sm:text-lg mb-1">No challengers yet</p>
            <p className="text-zinc-500 text-xs sm:text-sm">Be the first to claim the top spot!</p>
          </motion.div>
        ) : (
          <div className="space-y-2">
            {/* Top 3 podium highlight */}
            {leaderboard.slice(0, 3).map((entry, i) => (
              <motion.div 
                key={entry.uid} 
                initial={{ opacity: 0, y: -20, scale: 0.95 }} 
                animate={{ opacity: 1, y: 0, scale: 1 }} 
                transition={{ delay: i * 0.1, type: "spring" }}
                className={`flex items-center gap-2.5 sm:gap-3 p-3 sm:p-4 rounded-2xl border transition-all relative overflow-hidden ${i === 0 ? "border-yellow-500/30 bg-gradient-to-r from-yellow-500/12 to-yellow-600/5 shadow-lg shadow-yellow-500/10" : i === 1 ? "border-zinc-400/30 bg-gradient-to-r from-zinc-400/10 to-zinc-500/5" : "border-orange-700/30 bg-gradient-to-r from-orange-700/10 to-orange-800/5"}`}>
                {i === 0 && <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-bl from-yellow-500/10 to-transparent rounded-bl-full" />}
                <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-lg sm:text-xl ${i === 0 ? 'bg-yellow-500/20' : i === 1 ? 'bg-zinc-400/20' : 'bg-orange-700/20'}`}>
                  {["🥇", "🥈", "🥉"][i]}
                </div>
                <div className="flex-1 min-w-0 relative">
                  <p className="text-white font-bold text-sm truncate">{entry.name}</p>
                  <p className="text-zinc-500 text-[10px] sm:text-xs">{LEVEL_NAMES[entry.level]} • 🔥 {entry.streak}d streak</p>
                </div>
                <div className="text-right relative">
                  <p className="text-yellow-400 font-bold text-sm sm:text-base flex items-center gap-1 tabular-nums"><Zap size={14} /> {entry.xp}</p>
                  <p className="text-zinc-600 text-[10px]">XP</p>
                </div>
              </motion.div>
            ))}

            {/* Rest of leaderboard */}
            {leaderboard.slice(3).map((entry, i) => (
              <motion.div 
                key={entry.uid} 
                initial={{ opacity: 0, x: -20 }} 
                animate={{ opacity: 1, x: 0 }} 
                transition={{ delay: 0.3 + i * 0.05 }}
                className="flex items-center gap-2.5 sm:gap-3 p-3 sm:p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] transition-all"
              >
                <span className="text-xs sm:text-sm font-bold text-zinc-600 w-7 sm:w-8 text-center tabular-nums">#{i + 4}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium text-sm truncate">{entry.name}</p>
                  <p className="text-zinc-600 text-[10px] sm:text-xs">{LEVEL_NAMES[entry.level]} • ⚔️ {entry.battleWins} wins</p>
                </div>
                <div className="text-right">
                  <p className="text-zinc-400 font-bold text-xs sm:text-sm flex items-center gap-1 tabular-nums"><Zap size={12} className="text-yellow-500/60" /> {entry.xp}</p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}