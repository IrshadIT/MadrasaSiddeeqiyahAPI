import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  Copy,
  Check,
  GraduationCap,
  HelpCircle,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Navbar } from '../components/Navbar';
import { AiNurOrb3D } from '../components/three/AiNurOrb3D';
import { IslamicGeometricDome3D } from '../components/three/IslamicGeometricDome3D';
import { TiltCard3D } from '../components/three/TiltCard3D';
import { FALLBACK_CURRICULUM, islamicAiService } from '../services/islamicAiService';
import type {
  IslamicAiAnswer,
  IslamicAiTurn,
  IslamicCurriculumModule,
  IslamicQuizQuestion,
} from '../types/islamicAi';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  structured?: IslamicAiAnswer;
}

const TOPICS = [
  'All Topics',
  'Quran',
  'Tajweed',
  'Fiqh & Salah',
  'Hadith',
  'Seerah',
  'Duas & Arabic',
  'Hifz',
  'Madrasa Courses',
];

const LEVELS: Array<'Beginner' | 'Intermediate' | 'Scholar'> = [
  'Beginner',
  'Intermediate',
  'Scholar',
];

const STARTER_PROMPTS = [
  'Explain Tajweed Noon Sakinah rules (Izhar, Idgham, Iqlab, Ikhfa)',
  'Teach me Ayat al-Kursi with Arabic text, meaning & virtues',
  'How do I perform Wudu and the 5 daily Salah step by step?',
  'Give me a daily Hifz-ul-Quran memorization & revision schedule',
  'What are the best Masnoon Duas for students and Arabic roots?',
  'Which courses can I join at Madrasa Siddeeqiyah?',
];

const FALLBACK_QUIZ: IslamicQuizQuestion[] = [
  {
    id: 'local-1',
    topic: 'Tajweed',
    level: 'Beginner',
    question: 'Which 5 Arabic letters belong to Qalqalah (echoing bounce when carrying a Sukoon)?',
    options: [
      'ق ط ب ج د (Qutub Jadd)',
      'ي ر م ل و ن (Yarmaloon)',
      'ء هـ ع ح غ خ (Throat letters)',
      'ا و ي (Madd letters)',
    ],
    correctIndex: 0,
    explanation: 'Qalqalah occurs on ق ط ب ج د whenever they carry a Sukoon or when stopping on them.',
    citation: 'Al-Muqaddimah Al-Jazariyyah',
  },
  {
    id: 'local-2',
    topic: 'Quran',
    level: 'Beginner',
    question: 'Which verse did Prophet Muhammad ﷺ identify as the greatest verse in the Quran?',
    options: [
      'Surah Al-Ikhlas (112:1)',
      'Ayat al-Kursi (Surah Al-Baqarah 2:255)',
      'Surah Al-Kawthar (108:1)',
      'Surah Al-Asr (103:1)',
    ],
    correctIndex: 1,
    explanation: 'Reported in Sahih Muslim 810, Ayat al-Kursi (2:255) is the greatest verse in the Noble Quran.',
    citation: 'Sahih Muslim 810',
  },
];

const IslamicAiAcademy: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tutor' | 'curriculum' | 'quiz'>('tutor');
  const [topic, setTopic] = useState('All Topics');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate' | 'Scholar'>('Beginner');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh! Welcome to Madrasa Siddeeqiyah’s AI Islamic Tutor. Please log in to ask questions about the Noble Quran, Tajweed, Hifz methodology, Wudu & Salah, Hadith, Seerah, Duas, and Arabic.',
      structured: {
        answer:
          'Assalamu Alaikum wa Rahmatullahi wa Barakatuh! Welcome to Madrasa Siddeeqiyah’s AI Islamic Tutor. Please log in to ask questions about the Noble Quran, Tajweed, Hifz methodology, Wudu & Salah, Hadith, Seerah, Duas, and Arabic.',
        topic: 'Islamic Education',
        level: 'Beginner',
        providerMode: 'Built-in Islamic Scholar Engine (Free · Offline Ready)',
        usedExternalAi: false,
        safetyFiltered: false,
        scriptBlock: {
          arabic: 'رَبِّ زِدْنِي عِلْمًا',
          transliteration: "Rabbi zidni 'ilma",
          translation: 'My Lord, increase me in knowledge.',
          reference: 'Surah Ta-Ha (20:114)',
        },
        citations: ['Quran 20:114'],
        studyTips: ['Please log in to start using the AI tutor.'],
        followUpSuggestions: STARTER_PROMPTS.slice(0, 3),
        disclaimer:
          'Educational guidance from Quran and Sunnah sources. For personal jurisprudential rulings (Fatwa), consult a qualified Mufti or Madrasa scholar.',
      },
    },
  ]);

  const [curriculum, setCurriculum] = useState<IslamicCurriculumModule[]>(FALLBACK_CURRICULUM);
  const [quizQuestions, setQuizQuestions] = useState<IslamicQuizQuestion[]>(FALLBACK_QUIZ);
  const [quizLoading, setQuizLoading] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [xpPoints, setXpPoints] = useState<number>(() => {
    const saved = Number(localStorage.getItem('ms_islamic_xp') || '0');
    return Number.isFinite(saved) ? saved : 0;
  });

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef(1);

  useEffect(() => {
    let active = true;
    void islamicAiService
      .getCurriculum()
      .then((modules) => {
        if (active && Array.isArray(modules) && modules.length > 0) {
          setCurriculum(modules);
        }
      })
      .catch(() => {
        // Keep FALLBACK_CURRICULUM cleanly
      });

    return () => {
      active = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const handleAsk = async (questionOverride?: string) => {
    const rawQuestion = (questionOverride ?? input).trim();
    if (rawQuestion.length < 2 || loading) return;

    setErrorMsg('');
    if (!questionOverride) setInput('');
    setActiveTab('tutor');

    const userSeq = msgSeqRef.current++;
    const userMsg: ChatMessage = {
      id: `u-${userSeq}`,
      role: 'user',
      text: rawQuestion,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setLoading(true);

    const history: IslamicAiTurn[] = nextMessages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.text.slice(0, 1400),
      }));

    try {
      const result = await islamicAiService.askQuestion({
        question: rawQuestion.slice(0, 1200),
        topic: topic === 'All Topics' ? undefined : topic,
        level,
        history,
      });

      const assistantSeq = msgSeqRef.current++;
      const assistantMsg: ChatMessage = {
        id: `a-${assistantSeq}`,
        role: 'assistant',
        text: result.answer,
        structured: result,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 401) {
          setErrorMsg('Session expired. Please log in again.');
          setTimeout(() => { window.location.href = '/login'; }, 1000);
        } else if (status === 403) {
          setErrorMsg('Access denied. Your account does not have permission to use the AI tutor.');
        } else if (status === 429) {
          setErrorMsg('Too many AI questions in a short burst. Please wait a few seconds and try again.');
        } else {
          setErrorMsg('Unable to reach the AI Tutor service right now. Please try again shortly.');
        }
      } else {
        setErrorMsg('Unable to reach the AI Tutor service right now. Please try again shortly.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoadQuiz = async (quizTopic = topic) => {
    setQuizLoading(true);
    setSelectedAnswers({});
    try {
      const res = await islamicAiService.generateQuiz(
        quizTopic === 'All Topics' ? '' : quizTopic,
        level,
        4
      );
      if (Array.isArray(res.questions) && res.questions.length > 0) {
        setQuizQuestions(res.questions);
      }
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 401) {
          setErrorMsg('Session expired. Please log in again.');
          setTimeout(() => { window.location.href = '/login'; }, 1000);
        } else if (status === 403) {
          setErrorMsg('Access denied. Your account does not have permission to use the AI quiz.');
        } else if (status === 429) {
          setErrorMsg('Too many quiz requests in a short burst. Please wait a few seconds and try again.');
        } else {
          setQuizQuestions(FALLBACK_QUIZ);
        }
      } else {
        setQuizQuestions(FALLBACK_QUIZ);
      }
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSelectQuizOption = (questionId: string, optionIdx: number, correctIdx: number) => {
    if (selectedAnswers[questionId] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (optionIdx === correctIdx) {
      setXpPoints((prev) => {
        const next = prev + 25;
        localStorage.setItem('ms_islamic_xp', String(next));
        return next;
      });
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  const handleToggleSpeak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const quizScore = quizQuestions.reduce((sum, q) => {
    return sum + (selectedAnswers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);

  return (
    <div className="min-h-screen bg-[#041318] text-slate-100 flex flex-col antialiased selection:bg-emerald-500 selection:text-white">
      <Navbar />

      {/* 3D Celestial Hero Banner */}
      <section className="relative overflow-hidden border-b border-emerald-500/20 bg-gradient-to-br from-[#041816] via-[#06222c] to-[#04101a]">
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-1 text-xs font-bold text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> AI Tutor For Authenticated Students
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-400/30 px-3 py-1 text-xs font-bold text-sky-300">
                <ShieldCheck className="w-3.5 h-3.5" /> High-Security & Prompt-Guarded
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-300">
                <Award className="w-3.5 h-3.5" /> Study XP: {xpPoints}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
              Madrasa Siddeeqiyah{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-amber-200 to-sky-300 bg-clip-text text-transparent">
                3D Islamic AI Academy
              </span>
            </h1>

            <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
              An interactive 3D learning hub built for every student, parent, and seeker of sacred knowledge.
              Ask questions in Quran, Tajweed, Hifz, Salah, Hadith, Seerah, Duas, and Arabic with authentic references—free forever inside the web app.
            </p>

            {/* Primary Mode Tabs */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              {[
                { id: 'tutor' as const, label: 'AI Islamic Tutor', icon: Brain },
                { id: 'curriculum' as const, label: '3D Curriculum Modules', icon: BookOpen },
                { id: 'quiz' as const, label: 'Islamic Quiz Arena', icon: HelpCircle },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === 'quiz' && quizQuestions.length <= 2) {
                        void handleLoadQuiz();
                      }
                    }}
                    className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
                      active
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15 border border-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold bg-amber-400/15 text-amber-200 border border-amber-400/30 hover:bg-amber-400/25 transition"
              >
                <GraduationCap className="w-4 h-4" /> Apply for Admission
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <TiltCard3D className="rounded-3xl border border-emerald-400/25 bg-white/5 backdrop-blur-xl p-3 shadow-2xl">
              <div className="h-64 sm:h-72 w-full rounded-2xl overflow-hidden bg-gradient-to-b from-emerald-950/70 to-slate-950/90 relative">
                <IslamicGeometricDome3D className="w-full h-full" />
                <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl bg-slate-950/75 px-3 py-2 text-[11px] text-emerald-200 border border-emerald-400/20 backdrop-blur-md">
                  <span className="font-bold">3D Rub-el-Hizb Knowledge Dome</span>
                  <span className="text-amber-300 font-semibold">Move pointer to explore</span>
                </div>
              </div>
            </TiltCard3D>
          </div>
        </div>
      </section>

      {/* Main Interactive Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'tutor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Sidebar: 3D AI Orb + Filters + Quick Prompts */}
            <aside className="lg:col-span-4 space-y-5">
              <TiltCard3D className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-5 shadow-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    Ustad-AI · 3D Nur Core
                  </span>
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    loading
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  }`}>
                    <span className={`h-2 w-2 rounded-full ${loading ? 'bg-amber-300 animate-ping' : 'bg-emerald-400'}`} />
                    {loading ? 'Thinking…' : 'Ready (Free)'}
                  </span>
                </div>

                <div className="h-48 rounded-2xl bg-slate-950/70 border border-emerald-500/20 overflow-hidden">
                  <AiNurOrb3D thinking={loading} className="w-full h-full" />
                </div>

                {/* Level & Topic Controls */}
                <div className="mt-4 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Learning Level
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLevel(lvl)}
                          className={`rounded-xl py-1.5 text-xs font-bold transition ${
                            level === lvl
                              ? 'bg-emerald-500 text-slate-950 shadow-sm'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ai-topic-select" className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Subject Focus
                    </label>
                    <select
                      id="ai-topic-select"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    >
                      {TOPICS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </TiltCard3D>

              {/* Starter Prompts */}
              <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-5">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300 mb-3 flex items-center gap-1.5">
                  <Compass className="w-4 h-4" /> Quick Study Prompts
                </h2>
                <div className="space-y-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={loading}
                      onClick={() => void handleAsk(prompt)}
                      className="w-full text-left text-xs font-medium text-slate-200 bg-white/5 hover:bg-emerald-500/15 hover:border-emerald-400/40 border border-white/10 rounded-xl px-3 py-2.5 transition disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            {/* Right Main Panel: AI Conversation Stream */}
            <section className="lg:col-span-8 flex flex-col rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl overflow-hidden min-h-[600px]">
              <div className="border-b border-white/10 px-5 py-3.5 bg-slate-950/50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <Lock className="w-3.5 h-3.5" /> Authenticated · Rate-Limited · Sanitized · Citations Included
                </div>
                <span className="text-[11px] text-slate-400">
                  Log in to access the AI tutor
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 max-h-[620px]">
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-4 py-3.5 ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg'
                          : 'bg-slate-900/90 border border-white/10 text-slate-100'
                      }`}
                    >
                      {msg.role === 'assistant' && msg.structured && (
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b border-white/10">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              {msg.structured.topic}
                            </span>
                            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
                              {msg.structured.providerMode}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleSpeak(msg.id, msg.text)}
                              title="Read answer aloud"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 transition"
                            >
                              {speakingId === msg.id ? <VolumeX className="w-3.5 h-3.5 text-amber-300" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.text)}
                              title="Copy answer"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 transition"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-sm leading-relaxed whitespace-pre-line">{msg.text}</p>

                      {msg.structured?.scriptBlock && (
                        <div className="mt-4 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-emerald-950/70 to-slate-950 p-4 space-y-2">
                          <p
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-xl sm:text-2xl text-amber-200 leading-loose text-right"
                          >
                            {msg.structured.scriptBlock.arabic}
                          </p>
                          <p className="text-xs italic text-emerald-300">
                            {msg.structured.scriptBlock.transliteration}
                          </p>
                          <p className="text-xs text-slate-200">
                            “{msg.structured.scriptBlock.translation}”
                          </p>
                          <p className="text-[11px] font-bold text-amber-300/90">
                            Reference: {msg.structured.scriptBlock.reference}
                          </p>
                        </div>
                      )}

                      {msg.structured && msg.structured.citations.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {msg.structured.citations.map((cite) => (
                            <span
                              key={cite}
                              className="inline-flex items-center rounded-lg bg-white/5 border border-white/10 px-2 py-0.5 text-[11px] text-slate-300"
                            >
                              {cite}
                            </span>
                          ))}
                        </div>
                      )}

                      {msg.structured && msg.structured.studyTips.length > 0 && (
                        <div className="mt-3 rounded-xl bg-sky-500/10 border border-sky-400/20 px-3 py-2 text-xs text-sky-200">
                          <span className="font-bold text-sky-300">Study Tip: </span>
                          {msg.structured.studyTips[0]}
                        </div>
                      )}

                      {msg.structured && msg.structured.followUpSuggestions.length > 0 && (
                        <div className="mt-3 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                          {msg.structured.followUpSuggestions.map((followUp) => (
                            <button
                              key={followUp}
                              type="button"
                              disabled={loading}
                              onClick={() => void handleAsk(followUp)}
                              className="text-[11px] font-semibold rounded-full bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/30 px-3 py-1 text-emerald-200 transition"
                            >
                              {followUp}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}

                {loading && (
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-300 bg-slate-900/70 border border-emerald-500/20 rounded-2xl px-4 py-3 w-fit">
                    <Loader2 className="w-4 h-4 animate-spin" /> Consulting Quran & Sunnah knowledge base…
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-200" role="alert">
                    {errorMsg}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAsk();
                }}
                className="border-t border-white/10 bg-slate-950/80 p-4 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  maxLength={1200}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything in Quran, Tajweed, Hifz, Salah, Hadith, Seerah, Duas, or Arabic..."
                  className="flex-1 rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <button
                  type="submit"
                  disabled={loading || input.trim().length < 2}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-black px-6 py-3 text-sm shadow-lg shadow-emerald-500/25 transition disabled:opacity-50"
                >
                  <Send className="w-4 h-4" /> Ask AI Free
                </button>
              </form>
            </section>
          </div>
        )}

        {activeTab === 'curriculum' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">Interactive 3D Islamic Curriculum</h2>
                <p className="text-sm text-slate-300">
                  Hover any 3D card to inspect lessons, Arabic verses, and launch an instant AI tutoring session.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className="rounded-2xl bg-amber-400 text-slate-950 font-black px-4 py-2.5 text-xs sm:text-sm hover:bg-amber-300 transition"
              >
                Test Yourself in Quiz Arena
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {curriculum.map((mod) => (
                <TiltCard3D
                  key={mod.id}
                  className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 flex flex-col justify-between shadow-xl"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-[11px] font-bold text-emerald-300">
                        {mod.category} · {mod.level}
                      </span>
                      <span className="text-[11px] font-semibold text-amber-300">{mod.duration}</span>
                    </div>

                    <p dir="rtl" lang="ar" className="font-arabic text-xl text-amber-200 text-right mb-1">
                      {mod.arabicTitle}
                    </p>
                    <h3 className="text-lg font-extrabold text-white">{mod.title}</h3>
                    <p className="mt-2 text-xs text-slate-300 leading-relaxed">{mod.summary}</p>

                    <ul className="mt-4 space-y-1.5">
                      {mod.keyPoints.map((pt) => (
                        <li key={pt} className="flex items-start gap-2 text-xs text-slate-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 rounded-2xl bg-slate-950/70 border border-amber-400/20 p-3">
                      <p dir="rtl" lang="ar" className="font-arabic text-base text-amber-200 text-right">
                        {mod.sampleScript.arabic}
                      </p>
                      <p className="text-[11px] text-slate-300 mt-1">“{mod.sampleScript.translation}”</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setTopic(mod.category);
                      void handleAsk(`Teach me ${mod.title}: ${mod.keyPoints[0]}`);
                    }}
                    className="mt-5 w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black py-2.5 text-xs transition"
                  >
                    Learn This With AI Tutor
                  </button>
                </TiltCard3D>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'quiz' && (
          <section className="max-w-4xl mx-auto space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">Islamic Knowledge Quiz Arena</h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  Earn +25 Study XP for every correct answer. Filter by subject and level!
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Quiz topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs font-bold text-white"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleLoadQuiz(topic)}
                  disabled={quizLoading}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2 text-xs transition disabled:opacity-50"
                >
                  {quizLoading ? 'Generating…' : 'New Quiz'}
                </button>
              </div>
            </div>

            <div className="text-xs font-bold text-amber-300 flex items-center justify-between px-2">
              <span>Current Quiz Score: {quizScore} / {quizQuestions.length}</span>
              <span>Total Study XP: {xpPoints}</span>
            </div>

            <div className="space-y-5">
              {quizQuestions.map((q, idx) => {
                const chosen = selectedAnswers[q.id];
                const answered = chosen !== undefined;
                return (
                  <TiltCard3D
                    key={q.id}
                    intensity={4}
                    className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
                        Q{idx + 1} · {q.topic} · {q.level}
                      </span>
                      <span className="text-[11px] text-slate-400">{q.citation}</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-white">{q.question}</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = optIdx === q.correctIndex;
                        const isPicked = chosen === optIdx;
                        let style = 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10';
                        if (answered) {
                          if (isCorrect) style = 'bg-emerald-500/25 border-emerald-400 text-emerald-100';
                          else if (isPicked) style = 'bg-rose-500/25 border-rose-400 text-rose-100';
                          else style = 'bg-white/5 border-white/5 text-slate-400';
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={answered}
                            onClick={() => handleSelectQuizOption(q.id, optIdx, q.correctIndex)}
                            className={`text-left rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold transition flex items-center justify-between gap-2 ${style}`}
                          >
                            <span>{opt}</span>
                            {answered && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                            {answered && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div className="rounded-2xl bg-slate-950/80 border border-emerald-400/20 p-3.5 text-xs text-slate-200">
                        <span className="font-bold text-emerald-300">Explanation: </span>
                        {q.explanation}
                      </div>
                    )}
                  </TiltCard3D>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-white/10 bg-slate-950/70 py-6 text-center text-xs text-slate-400">
        <p>
          &copy; 2026 Madrasa Siddeeqiyah · Free Islamic Education AI &amp; 3D Learning Portal.
          Verify personal Fiqh rulings with qualified scholars.
        </p>
      </footer>
    </div>
  );
};

export default IslamicAiAcademy;
