"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Mic, MicOff, Send, Trophy, BarChart2,
  Zap, ChevronRight, X, Volume2, StopCircle, BookOpen,
  Flame,
  GraduationCap,
  Coffee,
  Database,
  Monitor,
  Network,
  GitBranch,
  FileCode2,
  BarChart3,
  Sparkles,
  ThumbsUp,
  Brain,
  MessageCircle,
  Target,
  Lightbulb,
  Repeat2,
  CheckCircle,
  Keyboard,
  Cpu,
Code2,
Table2,
Shield,
Gauge
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

type SpeechRecognitionType = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type Subject =
  | "DBMS" | "Operating System" | "Computer Networks"
  | "Data Structures" | "Java" | "Python" | "SQL"
  | "MCA Interview" | "Custom Topic";

type Difficulty = "Easy" | "Medium" | "Hard";
type Mode = "Text Viva" | "Voice Viva";
type Step = "setup" | "viva" | "report";

interface Message {
  id: string;
  role: "examiner" | "student";
  content: string;
  feedback?: Feedback;
  timestamp: Date;
}

interface Feedback {
  accuracy: number;
  confidence: number;
  communication: number;
  suggestion: string;
}

interface Report {
  totalScore: number;
  technical: number;
  communication: number;
  confidence: number;
  strongAreas: string[];
  weakAreas: string[];
  totalQuestions: number;
}

interface DifficultyConfig {
  label: Difficulty;
  desc: string;
  color: string;
}

const SUBJECTS: Subject[] = [
  "DBMS", "Operating System", "Computer Networks",
  "Data Structures", "Java", "Python", "SQL",
  "MCA Interview", "Custom Topic",
];

const SUBJECT_ICONS: Record<Subject, React.ReactNode> = {
  "DBMS": <Database size={20} className="text-blue-400" />,
  "Operating System": <Cpu size={20} className="text-cyan-400" />,
  "Computer Networks": <Network size={20} className="text-green-400" />,
  "Data Structures": <GitBranch size={20} className="text-purple-400" />,
  "Java": <Coffee size={20} className="text-orange-400" />,
  "Python": <Code2 size={20} className="text-yellow-400" />,
  "SQL": <Table2 size={20} className="text-pink-400" />,
  "MCA Interview": <GraduationCap size={20} className="text-indigo-400" />,
  "Custom Topic": <Sparkles size={20} className="text-amber-400" />,
};

const DIFFICULTIES: (DifficultyConfig & { icon: React.ElementType })[] = [
  {
    label: "Easy",
    desc: "Basic concepts",
    color: "from-green-500 to-emerald-500",
    icon: Shield,
  },
  {
    label: "Medium",
    desc: "Intermediate level",
    color: "from-orange-500 to-amber-500",
    icon: Gauge,
  },
  {
    label: "Hard",
    desc: "Advanced & tricky",
    color: "from-red-500 to-pink-500",
    icon: Flame,
  },
];

let activeSpeech: SpeechSynthesisUtterance | null = null;

function speakText(text: string, onEnd: () => void): void {
  if (activeSpeech) window.speechSynthesis.cancel();
  const clean = text.replace(/\*\*/g, "").replace(/[#_`*~]/g, "").replace(/\s+/g, " ").trim();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = 0.95;
  utterance.pitch = 1;
  utterance.onend = onEnd;
  activeSpeech = utterance;
  window.speechSynthesis.speak(utterance);
}

function stopSpeaking(): void {
  window.speechSynthesis.cancel();
  activeSpeech = null;
}

function FormattedText({ content }: { content: string }): React.ReactElement {
  const lines = content.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const segments = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="leading-relaxed text-sm">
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
}

export default function VivaPractice({ onBack }: { onBack: () => void }): React.ReactElement {
  const { user } = useAuth();

  const [step, setStep] = useState<Step>("setup");
 const [subject, setSubject] = useState<Subject | "">("");
  const [customTopic, setCustomTopic] = useState<string>("");
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
 const [mode, setMode] = useState<Mode | "">("");
  const [pressureMode, setPressureMode] = useState<boolean>(false);
  const [rapidFire, setRapidFire] = useState<boolean>(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [questionCount, setQuestionCount] = useState<number>(0);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [rapidTimeLeft, setRapidTimeLeft] = useState<number>(60);
  const [rapidActive, setRapidActive] = useState<boolean>(false);

  const scrollRef = useRef<HTMLDivElement>(null);
 const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionType | null>(null);
  const rapidTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const MAX_QUESTIONS = useMemo(() => (rapidFire ? 10 : 8), [rapidFire]);

  const configProgress = useMemo(() => {
    return [subject, difficulty, mode].filter(Boolean).length;
  }, [subject, difficulty, mode]);

  const isReadyToStart = useMemo(() => {
    return Boolean(subject && difficulty && mode && !(subject === "Custom Topic" && !customTopic.trim()));
  }, [subject, difficulty, mode, customTopic]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const getSystemPrompt = useCallback((): string => {
    const topic = subject === "Custom Topic" ? customTopic : subject;
    const pressure = pressureMode
      ? "You are a VERY STRICT external examiner. If the answer is incomplete, challenge the student. Say things like 'That is not completely correct. Justify your answer.' or 'Can you elaborate further?'"
      : "You are a friendly but professional university examiner.";

    return `${pressure}

Subject: ${topic}
Difficulty: ${difficulty}
Mode: ${rapidFire ? "Rapid Fire - Ask short quick questions only" : "Standard Viva"}

RULES:
- Ask ONE question at a time
- Wait for student's answer
- After each answer, give brief feedback in this exact format:
  FEEDBACK:
  Technical Accuracy: X/10
  Confidence: X/10  
  Communication: X/10
  Suggestion: [one line tip]
  ---
- Then ask the NEXT question
- After ${MAX_QUESTIONS} questions total, generate a FINAL REPORT in this exact format:
  FINAL_REPORT:
  Total Score: XX/100
  Technical Knowledge: XX%
  Communication: XX%
  Confidence: XX%
  Strong Areas: [area1], [area2]
  Weak Areas: [area1], [area2]
  END_REPORT
- Start immediately by greeting the student and asking the first question.`;
  }, [subject, customTopic, difficulty, pressureMode, rapidFire, MAX_QUESTIONS]);

  const startViva = useCallback(async (): Promise<void> => {
    if (!isReadyToStart) return;

    setStep("viva");
    setLoading(true);
    if (rapidFire) setRapidActive(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Start the viva examination now.",
          agent_type: "exam_coach",
          profile: { 
            level: "college", 
            classOrCourse: subject === "Custom Topic" ? customTopic : subject, 
            subjects: [subject === "Custom Topic" ? customTopic : subject] 
          },
          learning_session_id: `viva_${Date.now()}`,
          history: [],
          system_override: getSystemPrompt(),
        }),
      });
      const data = await res.json();
      const reply = data.reply || "Hello! Let's begin your viva. Are you ready?";

      const msg: Message = {
        id: crypto.randomUUID(),
        role: "examiner",
        content: reply,
        timestamp: new Date(),
      };
      setMessages([msg]);
      setQuestionCount(1);

      if (mode === "Voice Viva") {
        speakText(reply, () => setSpeakingId(null));
        setSpeakingId(msg.id);
      }
    } catch {
      setMessages([{
        id: crypto.randomUUID(),
        role: "examiner",
        content: "Hello! I'm your examiner today. Let's begin the viva. Please tell me, what do you understand by the term database?",
        timestamp: new Date(),
      }]);
      setQuestionCount(1);
    } finally {
      setLoading(false);
    }
  }, [isReadyToStart, rapidFire, subject, customTopic, getSystemPrompt, mode]);

  const parseFeedback = useCallback((text: string): { content: string; feedback?: Feedback } => {
    if (!text.includes("FEEDBACK:")) return { content: text };

    const parts = text.split("FEEDBACK:");
    const mainContent = parts[0].trim();
    const feedbackSection = parts[1] || "";

    const getNum = (label: string): number => {
      const match = feedbackSection.match(new RegExp(`${label}:\\s*(\\d+)`));
      return match ? parseInt(match[1]) : 7;
    };
    const suggMatch = feedbackSection.match(/Suggestion:\s*(.+)/);

    return {
      content: mainContent,
      feedback: {
        accuracy: getNum("Technical Accuracy"),
        confidence: getNum("Confidence"),
        communication: getNum("Communication"),
        suggestion: suggMatch?.[1]?.replace("---", "").trim() || "Keep practicing!",
      }
    };
  }, []);

  const parseReport = useCallback((text: string): Report | null => {
    if (!text.includes("FINAL_REPORT:")) return null;
    const section = text.split("FINAL_REPORT:")[1]?.split("END_REPORT")[0] || "";

    const getNum = (label: string): number => {
      const match = section.match(new RegExp(`${label}:\\s*(\\d+)`));
      return match ? parseInt(match[1]) : 75;
    };
    const getList = (label: string): string[] => {
      const match = section.match(new RegExp(`${label}:\\s*(.+)`));
      return match ? match[1].split(",").map(s => s.trim()).filter(Boolean) : [];
    };

    return {
      totalScore: getNum("Total Score"),
      technical: getNum("Technical Knowledge"),
      communication: getNum("Communication"),
      confidence: getNum("Confidence"),
      strongAreas: getList("Strong Areas"),
      weakAreas: getList("Weak Areas"),
      totalQuestions: MAX_QUESTIONS,
    };
  }, [MAX_QUESTIONS]);

  const generateReport = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const history = messages.map(m => ({
        role: m.role === "examiner" ? "assistant" : "user",
        content: m.content,
      }));

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Generate the final viva report now based on all my answers.",
          agent_type: "exam_coach",
          profile: { level: "college", classOrCourse: subject, subjects: [subject] },
          learning_session_id: `viva_${Date.now()}`,
          history,
          system_override: getSystemPrompt(),
        }),
      });
      const data = await res.json();
      const parsedReport = parseReport(data.reply || "");
      if (parsedReport) {
        setReport(parsedReport);
        setStep("report");
      }
    } catch {
      setReport({
        totalScore: 75,
        technical: 78,
        communication: 72,
        confidence: 74,
        strongAreas: ["Basic Concepts", "Definitions"],
        weakAreas: ["Advanced Topics"],
        totalQuestions: MAX_QUESTIONS,
      });
      setStep("report");
    } finally {
      setLoading(false);
    }
  }, [messages, subject, getSystemPrompt, parseReport, MAX_QUESTIONS]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "/" && document.activeElement !== inputRef.current && step === "viva") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (step === "viva") setStep("setup");
        else if (step === "report") onBack();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [step, onBack]);

  useEffect(() => {
    if (rapidActive && rapidFire) {
      rapidTimerRef.current = setInterval(() => {
        setRapidTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(rapidTimerRef.current!);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { 
      if (rapidTimerRef.current) clearInterval(rapidTimerRef.current); 
    };
  }, [rapidActive, rapidFire]);

  useEffect(() => {
    if (rapidTimeLeft === 0 && rapidActive) {
      const timer = setTimeout(() => {
        generateReport();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [rapidTimeLeft, rapidActive, generateReport]);

  const sendAnswer = useCallback(async (): Promise<void> => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");

    const studentMsg: Message = {
      id: crypto.randomUUID(),
      role: "student",
      content: text,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, studentMsg]);
    setLoading(true);

    const newCount = questionCount + 1;

    try {
      const history = [...messages, studentMsg].map(m => ({
        role: m.role === "examiner" ? "assistant" : "user",
        content: m.content,
      }));

      const isLast = newCount > MAX_QUESTIONS;
      const msg = isLast
        ? "That was the last answer. Now generate the FINAL REPORT."
        : "Evaluate my answer, give feedback, then ask the next question.";

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/learning/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: msg,
          agent_type: "exam_coach",
          profile: { level: "college", classOrCourse: subject, subjects: [subject] },
          learning_session_id: `viva_${Date.now()}`,
          history,
          system_override: getSystemPrompt(),
        }),
      });

      const data = await res.json();
      const reply = data.reply || "Good answer. Let's continue.";

      if (reply.includes("FINAL_REPORT:")) {
        const parsedReport = parseReport(reply);
        if (parsedReport) {
          setReport(parsedReport);
          setStep("report");
          return;
        }
      }

      const { content, feedback } = parseFeedback(reply);
      const examinerMsg: Message = {
        id: crypto.randomUUID(),
        role: "examiner",
        content: content,
        feedback,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, examinerMsg]);
      setQuestionCount(newCount);

      if (mode === "Voice Viva") {
        speakText(content, () => setSpeakingId(null));
        setSpeakingId(examinerMsg.id);
      }

      if (newCount > MAX_QUESTIONS) {
        await generateReport();
      }
    } catch {
      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: "examiner",
        content: "Good. Let's continue with the next question.",
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, questionCount, MAX_QUESTIONS, subject, mode, getSystemPrompt, parseFeedback, parseReport, generateReport]);

  const toggleVoice = useCallback((): void => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SR = (window as unknown as { 
      SpeechRecognition: new () => SpeechRecognitionType; 
      webkitSpeechRecognition: new () => SpeechRecognitionType 
    }).SpeechRecognition || (window as unknown as { 
      webkitSpeechRecognition: new () => SpeechRecognitionType 
    }).webkitSpeechRecognition;
    
    if (!SR) return;
    const recognition = new SR();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.onresult = (e) => {
      setInput(e.results[0][0].transcript);
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [isListening]);

  const handleSpeak = useCallback((id: string, content: string): void => {
    if (speakingId === id) { 
      stopSpeaking(); 
      setSpeakingId(null); 
      return; 
    }
    setSpeakingId(id);
    speakText(content, () => setSpeakingId(null));
  }, [speakingId]);

  const handleReset = useCallback((): void => {
    setStep("setup");
    setMessages([]);
    setQuestionCount(0);
    setReport(null);
    setRapidTimeLeft(60);
    setRapidActive(false);
    setInput("");
    stopSpeaking();
    setSpeakingId(null);
    if (rapidTimerRef.current) clearInterval(rapidTimerRef.current);
  }, []);

  if (step === "setup") {
    return (
      <div className="flex flex-col h-dvh sm:h-full w-full bg-black text-white overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-10 left-10 h-[500px] w-[500px] rounded-full bg-orange-500/[0.07] blur-[100px] animate-pulse" style={{ animationDuration: '4s' }} />
          <div className="absolute bottom-10 right-10 h-[500px] w-[500px] rounded-full bg-green-500/[0.07] blur-[100px] animate-pulse" style={{ animationDuration: '5s', animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.05] blur-[100px]" />
        </div>

        <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.08] bg-zinc-950/50 backdrop-blur-xl">
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onBack} 
            className="p-2 sm:p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all"
          >
            <ArrowLeft size={18} />
          </motion.button>
          <div>
            <h1 className="flex items-center gap-2 text-white font-bold text-base sm:text-lg tracking-tight">
              <Mic size={18} className="text-orange-400" />
              Viva Practice
            </h1>
            <p className="text-zinc-500 text-[10px] sm:text-xs font-medium tracking-wide uppercase">AI-Powered Oral Examination</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-bold tracking-wider uppercase">Pro</span>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex-grow overflow-y-auto scrollbar-none scrollbar-none scrollbar-none scrollbar-none p-4 sm:p-6 space-y-6 sm:space-y-8">

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="flex items-center gap-2 text-white font-semibold text-sm tracking-wide">
                <BookOpen size={18} className="text-blue-400" />
                Select Subject
              </p>
              <span className="text-zinc-600 text-[10px] sm:text-xs ml-auto">{subject ? '1/4 configured' : 'Step 1 of 4'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SUBJECTS.map((s, i) => (
                <motion.button
                  key={s}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i }}
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSubject(s)}
                  className={`flex items-center gap-2 sm:gap-3 p-3 sm:p-3.5 rounded-xl border text-sm transition-all text-left group ${
                    subject === s
                      ? "border-orange-500/60 bg-gradient-to-r from-orange-500/15 to-orange-600/5 text-orange-300 shadow-lg shadow-orange-500/10"
                      : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06] hover:border-white/20"
                  }`}
                >
                  <span className={`text-lg sm:text-xl transition-transform group-hover:scale-110 ${subject === s ? 'grayscale-0' : 'grayscale-[0.3]'}`}>{SUBJECT_ICONS[s]}</span>
                  <span className="font-medium text-xs sm:text-sm">{s}</span>
                  {subject === s && (
                    <motion.span 
                      initial={{ scale: 0 }} 
                      animate={{ scale: 1 }}
                      className="ml-auto w-5 h-5 rounded-full bg-orange-500/20 flex items-center justify-center"
                    >
                      <CheckCircle size={14} className="text-orange-400" />
                    </motion.span>
                  )}
                </motion.button>
              ))}
            </div>

            <AnimatePresence>
              {subject === "Custom Topic" && (
                <motion.div 
                  initial={{ opacity: 0, height: 0, y: -10 }} 
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  className="mt-3 overflow-hidden"
                >
                  <div className="relative">
                    <input
                      value={customTopic}
                      onChange={e => setCustomTopic(e.target.value)}
                      placeholder="Enter your custom topic (e.g. Machine Learning, React.js...)"
                      className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-4 py-3.5 text-white placeholder-zinc-600 outline-none focus:border-orange-500/40 focus:ring-1 focus:ring-orange-500/20 text-sm transition-all"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {customTopic.length > 0 && (
                        <CheckCircle size={14} className="text-green-400" />
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="flex items-center gap-2 text-white font-semibold text-sm tracking-wide">
                <Zap size={18} className="text-yellow-400" />
                Difficulty Level
              </p>
              <span className="text-zinc-600 text-[10px] sm:text-xs ml-auto">{difficulty ? '2/4 configured' : 'Step 2 of 4'}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
             {DIFFICULTIES.map((d, i) => {
  const Icon = d.icon;

  return (
                <motion.button
                  key={d.label}
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  onClick={() => setDifficulty(d.label)}
                  className={`p-3 sm:p-4 rounded-xl border transition-all text-center relative overflow-hidden group ${
                    difficulty === d.label
                      ? "border-orange-500/50 bg-gradient-to-b from-orange-500/15 to-transparent shadow-lg shadow-orange-500/10"
                      : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/15"
                  }`}
                >
                  {difficulty === d.label && (
                    <motion.div 
                      layoutId="difficulty-glow"
                      className="absolute inset-0 bg-gradient-to-t from-orange-500/10 to-transparent"
                    />
                  )}
                 <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br ${d.color} flex items-center justify-center mx-auto mb-2 sm:mb-2.5 shadow-lg`}>
  <Icon size={18} className="text-white" />
</div>
                  <p className={`text-xs sm:text-sm font-semibold ${difficulty === d.label ? "text-orange-300" : "text-white"}`}>{d.label}</p>
                  <p className="text-zinc-500 text-[10px] sm:text-[11px] mt-1 leading-relaxed">{d.desc}</p>
               </motion.button>
  );
})}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="flex items-center gap-2 text-white font-semibold text-sm tracking-wide">
                <Mic size={18} className="text-orange-400" />
                Viva Mode
              </p>
              <span className="text-zinc-600 text-[10px] sm:text-xs ml-auto">{mode ? '3/4 configured' : 'Step 3 of 4'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["Text Viva", "Voice Viva"] as Mode[]).map((m, i) => (
                <motion.button
                  key={m}
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  initial={{ opacity: 0, x: i === 0 ? -10 : 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + i * 0.1 }}
                  onClick={() => setMode(m)}
                  className={`p-3 sm:p-4 rounded-xl border transition-all flex items-center gap-2.5 sm:gap-3.5 group ${
                    mode === m
                      ? "border-orange-500/50 bg-gradient-to-r from-orange-500/12 to-orange-600/5 text-orange-300 shadow-lg shadow-orange-500/10"
                      : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06] hover:border-white/15"
                  }`}
                >
                  <span className={`text-xl sm:text-2xl transition-transform group-hover:scale-110 ${mode === m ? '' : 'grayscale-[0.3]'}`}>
                    {m === "Text Viva" ? (
                      <Keyboard size={22} className="text-blue-400" />
                    ) : (
                      <Mic size={22} className="text-orange-400" />
                    )}
                  </span>
                  <div className="text-left">
                    <p className="font-semibold text-xs sm:text-sm">{m}</p>
                    <p className="text-zinc-500 text-[10px] sm:text-[11px] mt-0.5">{m === "Text Viva" ? "Type your answers" : "Speak your answers"}</p>
                  </div>
                  {mode === m && (
                    <motion.span 
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="ml-auto w-5 h-5 rounded-full bg-orange-500/20 flex items-center justify-center"
                    >
                      <CheckCircle size={14} className="text-orange-400" />
                    </motion.span>
                  )}
                </motion.button>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-1 h-5 rounded-full bg-gradient-to-b from-orange-400 to-orange-600" />
              <p className="flex items-center gap-2 text-white font-semibold text-sm tracking-wide">
                <Flame size={18} className="text-red-400" />
                Special Modes
              </p>
              <span className="text-zinc-600 text-[10px] sm:text-xs ml-auto">Optional</span>
            </div>
            <div className="space-y-2.5">
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setPressureMode(!pressureMode)}
                className={`w-full flex items-center justify-between p-3 sm:p-4 rounded-xl border transition-all ${
                  pressureMode 
                    ? "border-red-500/40 bg-gradient-to-r from-red-500/10 to-transparent shadow-lg shadow-red-500/10" 
                    : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Flame size={24} className="text-red-400" />
                  <div className="text-left">
                    <p className="text-white font-semibold text-xs sm:text-sm">Pressure Mode</p>
                    <p className="text-zinc-500 text-[10px] sm:text-[11px] mt-0.5">Strict examiner — challenges every answer</p>
                  </div>
                </div>
                <div className={`w-10 sm:w-11 h-5 sm:h-6 rounded-full transition-all duration-300 ${pressureMode ? "bg-red-500 shadow-lg shadow-red-500/30" : "bg-zinc-800"} relative`}>
                  <motion.div 
                    layout
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className={`absolute top-0.5 sm:top-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-white shadow-md ${pressureMode ? "left-5 sm:left-6" : "left-1"}`} 
                  />
                </div>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setRapidFire(!rapidFire)}
                className={`w-full flex items-center justify-between p-3 sm:p-4 rounded-xl border transition-all ${
                  rapidFire 
                    ? "border-yellow-500/40 bg-gradient-to-r from-yellow-500/10 to-transparent shadow-lg shadow-yellow-500/10" 
                    : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Zap size={24} className="text-yellow-400" />
                  <div className="text-left">
                    <p className="text-white font-semibold text-xs sm:text-sm">Rapid Fire Round</p>
                    <p className="text-zinc-500 text-[10px] sm:text-[11px] mt-0.5">10 questions in 60 seconds</p>
                  </div>
                </div>
                <div className={`w-10 sm:w-11 h-5 sm:h-6 rounded-full transition-all duration-300 ${rapidFire ? "bg-yellow-500 shadow-lg shadow-yellow-500/30" : "bg-zinc-800"} relative`}>
                  <motion.div 
                    layout
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className={`absolute top-0.5 sm:top-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-white shadow-md ${rapidFire ? "left-5 sm:left-6" : "left-1"}`} 
                  />
                </div>
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="space-y-2.5 sm:space-y-3"
          >
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="text-zinc-500">Configuration Progress</span>
              <span className="text-orange-400 font-medium">
                {configProgress}/3 required
              </span>
            </div>
            <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-gradient-to-r from-orange-500 to-green-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${(configProgress / 3) * 100}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </motion.div>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={startViva}
            disabled={!isReadyToStart}
            className="w-full py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-orange-500 via-orange-400 to-green-500 text-white font-bold text-base sm:text-lg flex items-center justify-center gap-2 sm:gap-2.5 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all shadow-xl shadow-orange-500/20 hover:shadow-orange-500/30"
          >
            <Mic size={20} />
            Start Viva Examination
            <ChevronRight size={20} className="opacity-80" />
          </motion.button>

          <p className="text-center text-[9px] sm:text-[10px] text-zinc-700 mt-0.5 sm:mt-1">
            Bharat AI Viva Practice — Professional Oral Assessment
          </p>
        </div>
      </div>
    );
  }

  if (step === "report" && report) {
    const scoreColor = report.totalScore >= 80 ? "text-green-400" : report.totalScore >= 60 ? "text-orange-400" : "text-red-400";
    const scoreBg = report.totalScore >= 80 ? "from-green-500/20 to-emerald-500/10" : report.totalScore >= 60 ? "from-orange-500/20 to-yellow-500/10" : "from-red-500/20 to-orange-500/10";
    const scoreIcon =
      report.totalScore >= 80 ? <Trophy size={20} className="text-amber-400" /> :
      report.totalScore >= 60 ? <ThumbsUp size={20} className="text-green-400" /> :
      <BookOpen size={20} className="text-blue-400" />;
    const scoreLabel = report.totalScore >= 80 ? "Outstanding" : report.totalScore >= 60 ? "Good Performance" : "Needs Improvement";

    return (
      <div className="flex flex-col h-dvh sm:h-full w-full bg-black text-white overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[500px] rounded-full bg-gradient-to-b from-orange-500/[0.08] to-transparent blur-[100px]" />
          <div className="absolute bottom-0 right-0 h-[400px] w-[400px] rounded-full bg-gradient-to-t from-green-500/[0.06] to-transparent blur-[100px]" />
        </div>

        <div className="relative z-10 flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-white/[0.08] bg-zinc-950/50 backdrop-blur-xl">
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onBack} 
            className="p-2 sm:p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all"
          >
            <ArrowLeft size={18} />
          </motion.button>
          <div>
            <h1 className="text-white font-bold text-lg tracking-tight flex items-center gap-2">
              <BarChart3 size={18} className="text-orange-400" />
              Viva Report
            </h1> 
            <p className="text-zinc-500 text-[10px] sm:text-xs">{subject} • {difficulty} • {MAX_QUESTIONS} Questions</p>
          </div>
          <div className="ml-auto">
            <span className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold tracking-wider uppercase border ${
              report.totalScore >= 80 ? 'bg-green-500/10 text-green-400 border-green-500/20' :
              report.totalScore >= 60 ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' :
              'bg-red-500/10 text-red-400 border-red-500/20'
            }`}>
              {scoreLabel}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex-grow overflow-y-auto scrollbar-none scrollbar-none scrollbar-none scrollbar-none p-4 sm:p-6 space-y-4 sm:space-y-6">

          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.5, type: "spring" }}
            className={`bg-gradient-to-br ${scoreBg} border border-white/[0.08] rounded-3xl p-8 text-center relative overflow-hidden`}
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-white/[0.03]" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border border-white/[0.05]" />

            <motion.p 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring" }}
              className="text-5xl sm:text-6xl mb-3"
            >
              {scoreIcon}
            </motion.p>
            <div className="flex items-baseline justify-center gap-1">
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className={`text-5xl sm:text-6xl font-bold ${scoreColor} tabular-nums`}
              >
                {report.totalScore}
              </motion.p>
              <span className="text-xl text-zinc-600 font-medium">/100</span>
            </div>
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-zinc-500 text-xs sm:text-sm mt-2 sm:mt-3 font-medium"
            >
              {scoreLabel} Performance
            </motion.p>
            <div className="mt-3 sm:mt-4 h-2 bg-zinc-900/80 rounded-full overflow-hidden max-w-xs mx-auto">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${report.totalScore}%` }}
                transition={{ delay: 0.5, duration: 1, ease: "easeOut" }}
                className={`h-full rounded-full ${
                  report.totalScore >= 80 ? 'bg-gradient-to-r from-green-400 to-emerald-500' :
                  report.totalScore >= 60 ? 'bg-gradient-to-r from-orange-400 to-yellow-500' :
                  'bg-gradient-to-r from-red-400 to-orange-500'
                }`}
              />
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                label: "Technical",
                value: report.technical,
                color: "from-blue-400 to-blue-600",
                icon: <Brain size={20} className="text-blue-400" />,
              },
              {
                label: "Communication",
                value: report.communication,
                color: "from-purple-400 to-purple-600",
                icon: <MessageCircle size={20} className="text-purple-400" />,
              },
              {
                label: "Confidence",
                value: report.confidence,
                color: "from-orange-400 to-orange-600",
                icon: <Target size={20} className="text-orange-400" />,
              },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.1 }}
                className="bg-zinc-900/80 border border-white/[0.06] rounded-2xl p-4 text-center backdrop-blur-sm"
              >
                <div className="flex justify-center mb-1">
                  {stat.icon}
                </div>
                <p className="text-white font-bold text-xl sm:text-2xl tabular-nums">{stat.value}<span className="text-zinc-600 text-sm">%</span></p>
                <div className="h-1.5 bg-zinc-800/80 rounded-full mt-3 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stat.value}%` }}
                    transition={{ delay: 0.6 + i * 0.1, duration: 0.8, ease: "easeOut" }}
                    className={`h-full rounded-full bg-gradient-to-r ${stat.color}`}
                  />
                </div>
                <p className="text-zinc-500 text-[11px] mt-2 font-medium">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          <AnimatePresence>
            {report.strongAreas.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 }}
                className="bg-gradient-to-r from-green-500/[0.08] to-transparent border border-green-500/20 rounded-2xl p-5"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-6 h-6 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <CheckCircle size={14} className="text-green-400" />
                  </div>
                  <p className="text-green-400 font-semibold text-xs sm:text-sm tracking-wide">Strong Areas</p>
                </div>
                <div className="space-y-2">
                  {report.strongAreas.map((area, i) => (
                    <motion.div 
                      key={i} 
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.6 + i * 0.05 }}
                      className="flex items-center gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                      <p className="text-zinc-300 text-xs sm:text-sm">{area}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {report.weakAreas.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 }}
                className="bg-gradient-to-r from-red-500/[0.08] to-transparent border border-red-500/20 rounded-2xl p-5"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-6 h-6 rounded-lg bg-red-500/20 flex items-center justify-center">
                    <Lightbulb size={14} className="text-red-400" />
                  </div>
                  <p className="text-red-400 font-semibold text-xs sm:text-sm tracking-wide">Areas for Improvement</p>
                </div>
                <div className="space-y-2">
                  {report.weakAreas.map((area, i) => (
                    <motion.div 
                      key={i} 
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.7 + i * 0.05 }}
                      className="flex items-center gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                      <p className="text-zinc-300 text-xs sm:text-sm">{area}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="flex gap-3 pt-2"
          >
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleReset}
              className="flex-1 flex items-center justify-center gap-2 py-3 sm:py-3.5 rounded-2xl bg-white/[0.06] border border-white/[0.08] text-white font-medium hover:bg-white/[0.1] transition-all text-xs sm:text-sm"
            >
              <Repeat2 size={18} className="text-cyan-400" /> Try Again
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onBack}
              className="flex-1 flex items-center justify-center gap-2 py-3 sm:py-3.5 rounded-2xl bg-gradient-to-r from-orange-500 via-orange-400 to-green-500 text-white font-medium transition-all shadow-lg shadow-orange-500/20 hover:shadow-orange-500/30 text-xs sm:text-sm"
            >
              <>
                <CheckCircle size={18} />
                <span>Done</span>
              </>
            </motion.button>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-dvh sm:h-full w-full bg-black text-white overflow-hidden relative">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-10 left-10 h-64 w-64 rounded-full bg-orange-500/5 blur-3xl" />
        <div className="absolute bottom-10 right-10 h-64 w-64 rounded-full bg-green-500/5 blur-3xl" />
      </div>

      <div className="relative z-10 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-white/[0.08] bg-zinc-950/80 backdrop-blur-xl">
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setStep("setup")} 
          className="p-2.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all"
        >
          <ArrowLeft size={18} />
        </motion.button>
        <div className="flex-1 min-w-0">
          <h2 className="flex items-center gap-1.5 sm:gap-2 text-white font-semibold text-xs sm:text-sm tracking-tight">
            <Mic size={16} className="text-orange-400" />
            Viva — {subject === "Custom Topic" ? customTopic : subject}
          </h2>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-md font-medium ${
              difficulty === 'Easy' ? 'bg-green-500/15 text-green-400 border border-green-500/20' :
              difficulty === 'Medium' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/20' :
              'bg-red-500/15 text-red-400 border border-red-500/20'
            }`}>{difficulty}</span>
            <span className="text-zinc-600 text-xs">•</span>
            <span className="text-zinc-500 text-[10px] sm:text-xs">{mode}</span>
            {pressureMode && <><span className="text-zinc-600 text-xs">•</span><span className="text-red-400 text-xs"><span className="flex items-center gap-1 text-red-400 text-xs">
  <Flame size={12} />
  Pressure
</span></span></>}
            {rapidFire && <><span className="text-zinc-600 text-xs">•</span><span className="text-yellow-400 text-xs"><span className="flex items-center gap-1 text-yellow-400 text-xs">
  <Zap size={12} />
  Rapid
</span></span></>}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/20">
          <BarChart2 size={12} className="text-orange-400" />
          <span className="text-orange-400 text-[10px] sm:text-xs font-bold tabular-nums">{Math.min(questionCount, MAX_QUESTIONS)}/{MAX_QUESTIONS}</span>
        </div>

        <AnimatePresence>
          {rapidFire && rapidActive && (
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className={`flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl border ${rapidTimeLeft <= 10 ? "bg-red-500/15 border-red-500/30 text-red-400 animate-pulse" : "bg-yellow-500/15 border-yellow-500/30 text-yellow-400"}`}
            >
              <Zap size={12} className={rapidTimeLeft <= 10 ? "animate-pulse" : ""} />
              <span className="text-xs font-mono font-bold tabular-nums">{rapidTimeLeft}s</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={generateReport}
          className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/[0.08] hover:border-red-500/30 text-zinc-400 hover:text-red-400 transition-all text-[10px] sm:text-xs font-medium"
        >
          End Viva
        </motion.button>
      </div>

      <div ref={scrollRef} className="relative z-10 flex-1 flex-grow overflow-y-auto scrollbar-none scrollbar-none scrollbar-none scrollbar-none px-3 sm:px-4 py-4 sm:py-5 space-y-4 sm:space-y-5">
        {messages.map((msg, index) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className={`flex gap-3 ${msg.role === "student" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "examiner" && (
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-lg shadow-blue-500/20 text-base"
              >
                <GraduationCap size={18} className="text-white" />
              </motion.div>
            )}

            <div className="max-w-[90%] sm:max-w-[82%] flex flex-col gap-1.5 group">
              <div className={`px-3.5 sm:px-4 py-3 sm:py-3.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                msg.role === "student"
                  ? "bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-br-md shadow-orange-500/10"
                  : "bg-zinc-900/90 border border-white/[0.06] text-zinc-200 rounded-bl-md backdrop-blur-sm"
              }`}>
                {msg.role === "examiner" && (
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="text-[9px] sm:text-[10px] font-bold text-blue-400 tracking-wider uppercase flex items-center gap-1">
                      <GraduationCap size={12} />
                      Examiner
                    </span>
                    <span className="text-zinc-700 text-[10px]">•</span>
                    <span className="text-zinc-600 text-[10px]">Q{Math.ceil((index + 1) / 2)}</span>
                  </div>
                )}
                {msg.role === "student" && (
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-orange-200 tracking-wider uppercase">
                      <Mic size={12} className="text-orange-400" />
                      Your Answer
                    </span>
                  </div>
                )}
                <FormattedText content={msg.content} />
              </div>

              <p className={`text-[10px] text-zinc-700 opacity-0 group-hover:opacity-100 transition-opacity ${msg.role === "student" ? "text-right pr-1" : "text-left pl-1"}`}>
                {msg.timestamp.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </p>

              {msg.feedback && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.35 }}
                  className="bg-gradient-to-b from-zinc-900/90 to-zinc-950/90 border border-white/[0.06] rounded-xl p-4 space-y-3 backdrop-blur-sm shadow-lg"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                    <p className="text-[9px] sm:text-[10px] text-zinc-400 font-bold uppercase tracking-[0.15em]">Answer Feedback</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                    {[
                      {
                        label: "Accuracy",
                        value: msg.feedback.accuracy,
                        icon: <Target size={18} className="text-orange-400" />,
                      },
                      {
                        label: "Confidence",
                        value: msg.feedback.confidence,
                        icon: <Trophy size={18} className="text-green-400" />,
                      },
                      {
                        label: "Communication",
                        value: msg.feedback.communication,
                        icon: <MessageCircle size={18} className="text-blue-400" />,
                      },
                    ].map(f => (
                      <div key={f.label} className="text-center p-2 rounded-lg bg-white/[0.02]">
                        <div className="flex justify-center mb-1">
                          {f.icon}
                        </div>
                        <p className={`text-lg font-bold tabular-nums ${f.value >= 8 ? "text-green-400" : f.value >= 6 ? "text-orange-400" : "text-red-400"}`}>
                          {f.value}<span className="text-zinc-600 text-sm">/10</span>
                        </p>
                        <p className="text-zinc-600 text-[9px] sm:text-[10px] mt-0.5">{f.label}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-start gap-2 pt-2 border-t border-white/[0.04]">
                    <span className="text-sm"><Lightbulb size={18} className="text-yellow-400" /></span>
                    <p className="text-zinc-400 text-[11px] sm:text-xs leading-relaxed">{msg.feedback.suggestion}</p>
                  </div>
                </motion.div>
              )}

              {msg.role === "examiner" && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleSpeak(msg.id, msg.content)}
                  className={`self-start flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-[11px] font-medium transition-all ${
                    speakingId === msg.id
                      ? "bg-orange-500/20 text-orange-400 border border-orange-500/20"
                      : "bg-white/[0.04] hover:bg-white/[0.08] text-zinc-500 hover:text-white border border-transparent"
                  }`}
                >
                  {speakingId === msg.id ? <StopCircle size={12} /> : <Volume2 size={12} />}
                  {speakingId === msg.id ? "Playing..." : "Listen"}
                </motion.button>
              )}
            </div>

            {msg.role === "student" && (
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-lg shadow-orange-500/20 text-sm font-bold text-white"
              >
                {(user?.displayName || "U").charAt(0).toUpperCase()}
              </motion.div>
            )}
          </motion.div>
        ))}

        {loading && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="flex gap-3 items-start"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-500/20">
              <GraduationCap size={18} className="text-white" />
            </div>
            <div className="bg-zinc-900/90 border border-white/[0.06] px-4 sm:px-5 py-3 sm:py-4 rounded-2xl rounded-bl-md backdrop-blur-sm shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[9px] sm:text-[10px] font-bold text-blue-400 tracking-wider uppercase flex items-center gap-1">
                  <GraduationCap size={12} />
                  Examiner
                </span>
                <span className="text-zinc-700 text-[10px]">•</span>
                <span className="text-zinc-600 text-[10px]">Evaluating...</span>
              </div>
              <div className="flex gap-1.5">
                {[0, 150, 300].map(d => (
                  <motion.span 
                    key={d} 
                    className="w-2 h-2 rounded-full bg-blue-400" 
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: d / 1000, ease: "easeInOut" }}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <div className="relative z-10 px-3 sm:px-4 py-2.5 sm:py-3 border-t border-white/[0.06] bg-zinc-950/90 backdrop-blur-xl">
        <div className="flex gap-2 sm:gap-2.5">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleVoice}
            className={`flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center transition-all ${
              isListening
                ? "bg-red-500 text-white shadow-lg shadow-red-500/40"
                : "bg-zinc-900 border border-white/[0.08] text-zinc-400 hover:text-white hover:bg-zinc-800 hover:border-white/15"
            }`}
          >
            {isListening ? <MicOff size={18} className="animate-pulse" /> : <Mic size={18} />}
          </motion.button>

          <div className="flex-1 relative">
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendAnswer()}
              placeholder={isListening ? "Listening... speak now" : "Type your answer..."}
              className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-white placeholder-zinc-600 outline-none focus:border-orange-500/40 focus:ring-1 focus:ring-orange-500/10 text-sm transition-all"
            />
            {input.trim() && (
              <motion.span 
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-700"
              >
                Press ↵
              </motion.span>
            )}
          </div>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={sendAnswer}
            disabled={loading || !input.trim()}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-orange-500 via-orange-400 to-green-500 text-white disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all shadow-lg shadow-orange-500/15 hover:shadow-orange-500/25"
          >
            <Send size={18} />
          </motion.button>
        </div>
        <div className="hidden md:flex items-center justify-center gap-4 mt-1 sm:mt-2">
          {[
            { key: "/", desc: "Focus input" },
            { key: "Esc", desc: "Exit" },
            { key: "↵", desc: "Submit" },
          ].map(s => (
            <span key={s.desc} className="flex items-center gap-1 text-[10px] text-zinc-800">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-zinc-600 text-[9px]">{s.key}</kbd>
              <span className="text-zinc-700">{s.desc}</span>
            </span>
          ))}
        </div>
        <p className="text-center text-[10px] text-zinc-700 mt-1">
          <span style={{ background: "linear-gradient(90deg,#f97316,#4ade80)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Bharat AI Viva Practice — Professional Oral Assessment
          </span>
        </p>
      </div>
    </div>
  );
}