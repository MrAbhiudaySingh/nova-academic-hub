import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Sparkles, 
  Send, 
  Bot, 
  User, 
  RotateCcw, 
  GraduationCap, 
  Calendar, 
  Mail, 
  Globe, 
  Copy, 
  Check, 
  Zap, 
  HelpCircle
} from "lucide-react";
import { api } from "../api";
import type { OverviewData } from "../api";
import type { NavItem } from "./Sidebar";

interface Message {
  id: string;
  sender: "user" | "nova";
  text: string;
  timestamp: string;
  engine?: string;
}

interface AIAssistantModuleProps {
  overview?: OverviewData | null;
  onNavigateTab?: (tab: NavItem) => void;
}

const QUICK_PROMPTS = [
  {
    label: "75% Attendance Check",
    icon: GraduationCap,
    prompt: "Am I below 75% attendance in any subject, and how many classes can I safely bunk?",
    category: "attendance"
  },
  {
    label: "Today's Schedule",
    icon: Calendar,
    prompt: "What classes do I have today and what is my next lecture room?",
    category: "timetable"
  },
  {
    label: "India News Summary",
    icon: Globe,
    prompt: "Give me a quick 3-point summary of today's top India news and education headlines.",
    category: "news"
  },
  {
    label: "Urgent Faculty Alerts",
    icon: Mail,
    prompt: "Are there any urgent unread emails or pending submission deadlines in my inbox?",
    category: "emails"
  },
  {
    label: "Study & Exam Strategy",
    icon: Zap,
    prompt: "Give me an effective study strategy for my upcoming exams and difficult subjects.",
    category: "study"
  }
];

export const AIAssistantModule: React.FC<AIAssistantModuleProps> = ({
  overview,
  onNavigateTab
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      sender: "nova",
      text: "Hello! 👋 I'm **Nova**, your unified academic copilot. I am synced with your timetable, 75% attendance records, college inboxes, and live India news.\n\nAsk me anything about your upcoming lectures, attendance threshold & safe bunks, priority faculty emails, or today's headlines!",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      engine: "Nova Copilot"
    }
  ]);
  const [inputPrompt, setInputPrompt] = useState<string>("");
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  const handleSend = async (customText?: string) => {
    const textToSend = (customText || inputPrompt).trim();
    if (!textToSend || isThinking) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInputPrompt("");
    setIsThinking(true);

    try {
      const result = await api.askAI(textToSend);
      const novaMsg: Message = {
        id: `nova-${Date.now()}`,
        sender: "nova",
        text: result.response || "I could not generate a response. Please check back in a moment.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        engine: result.engine || "Nova Engine"
      };
      setMessages((prev) => [...prev, novaMsg]);
    } catch (err: any) {
      const errorMsg: Message = {
        id: `nova-err-${Date.now()}`,
        sender: "nova",
        text: "I encountered a hiccup connecting to the local academic intelligence service. Please ensure the backend is running and try again.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        engine: "System Fallback"
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsThinking(false);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: "nova",
        text: "Chat cleared! How can I assist your studies today? You can ask about your timetable, attendance percentage, bunks, faculty emails, or news.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        engine: "Nova Copilot"
      }
    ]);
  };

  // Extract quick stats for pill row
  const overallPct = overview?.attendance_summary?.overall_percentage ?? 0;
  const shortfallCount = overview?.attendance_summary?.shortfall_count ?? 0;
  const classesToday = overview?.today_classes?.length ?? 0;
  const urgentEmails = overview?.urgent_emails?.length ?? 0;
  const ongoingClass = overview?.ongoing_class;

  return (
    <div className="space-y-4 max-w-5xl mx-auto flex flex-col h-[calc(100vh-8.5rem)] min-h-[560px]">
      
      {/* Top Academic Context Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-500 to-amber-500 p-0.5 flex items-center justify-center shadow-md shadow-teal-500/20">
            <div className="w-full h-full bg-[var(--bg-elev)] rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-teal-400" />
            </div>
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <span>Nova Academic Copilot</span>
              <span className="text-[10px] font-mono px-2 py-0.2 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                Online & Synced
              </span>
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Grounded in your timetable, attendance records, college emails, and India news
            </p>
          </div>
        </div>

        {/* Live Context Indicators */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button 
            onClick={() => onNavigateTab?.("attendance")} 
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="View Attendance details"
          >
            <GraduationCap className="w-3.5 h-3.5 text-teal-400" />
            <span className="font-mono font-semibold">{overallPct}% Overall</span>
            {shortfallCount > 0 ? (
              <span className="text-rose-400 text-[10px]">({shortfallCount} alert)</span>
            ) : (
              <span className="text-emerald-400 text-[10px]">(Safe)</span>
            )}
          </button>

          <button 
            onClick={() => onNavigateTab?.("timetable")} 
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="View Timetable"
          >
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span>{ongoingClass ? `Now: ${ongoingClass.subject_code}` : `${classesToday} classes today`}</span>
          </button>

          <button 
            onClick={() => onNavigateTab?.("emails")} 
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="View Urgent Emails"
          >
            <Mail className="w-3.5 h-3.5 text-pink-400" />
            <span>{urgentEmails} urgent mail</span>
          </button>

          <button
            onClick={handleResetChat}
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)] transition-colors ml-1 cursor-pointer"
            title="Clear Chat History"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Chat Scroll Container */}
      <div className="flex-1 overflow-y-auto rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 shadow-inner">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isUser = msg.sender === "user";

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex gap-3 max-w-[88%] sm:max-w-[80%] ${
                  isUser ? "ml-auto flex-row-reverse" : "mr-auto"
                }`}
              >
                {/* Avatar */}
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                    isUser
                      ? "bg-gradient-to-tr from-amber-500 to-teal-500 text-white"
                      : "bg-gradient-to-tr from-teal-500 to-indigo-600 text-white"
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                {/* Message Bubble */}
                <div
                  className={`relative p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? "bg-gradient-to-br from-teal-600 to-teal-700 text-white shadow-lg shadow-teal-900/30 rounded-tr-xs font-medium"
                      : "bg-[var(--surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-tl-xs shadow-sm"
                  }`}
                >
                  {/* Sender Header & Metadata */}
                  <div className="flex items-center justify-between gap-3 mb-1.5 text-[10px] opacity-75 font-mono">
                    <span className="font-bold">{isUser ? "You" : "Nova Copilot"}</span>
                    <div className="flex items-center gap-1.5">
                      <span>{msg.timestamp}</span>
                      {msg.engine && !isUser && (
                        <span className="px-1.5 py-0.2 rounded bg-black/20 text-teal-300 border border-white/10">
                          {msg.engine}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Message Content with basic Markdown formatting */}
                  <div className="space-y-1.5 whitespace-pre-wrap break-words">
                    {msg.text.split("\n").map((line, idx) => {
                      if (line.startsWith("• ") || line.startsWith("- ")) {
                        return (
                          <div key={idx} className="flex items-start gap-1.5 pl-1">
                            <span className="text-teal-400 font-bold">•</span>
                            <span>{renderFormattedText(line.slice(2))}</span>
                          </div>
                        );
                      }
                      return <p key={idx}>{renderFormattedText(line)}</p>;
                    })}
                  </div>

                  {/* Copy Action Button */}
                  {!isUser && (
                    <button
                      onClick={() => handleCopy(msg.id, msg.text)}
                      className="absolute bottom-2 right-2 p-1 rounded-md bg-black/30 hover:bg-black/50 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all opacity-0 hover:opacity-100 cursor-pointer"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Thinking / Typing Pulse */}
        {isThinking && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 mr-auto max-w-sm"
          >
            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-teal-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-3.5 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping" />
              <span className="font-mono">Nova is reasoning...</span>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Question Chips */}
      <div className="shrink-0 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <span className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1 shrink-0">
          <HelpCircle className="w-3 h-3 text-teal-400" /> Quick asks:
        </span>
        {QUICK_PROMPTS.map((item, i) => {
          const Icon = item.icon;
          return (
            <button
              key={i}
              onClick={() => handleSend(item.prompt)}
              disabled={isThinking}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500/50 hover:bg-teal-950/20 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all shrink-0 cursor-pointer"
            >
              <Icon className="w-3 h-3 text-teal-400" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Chat Input Bar */}
      <div className="shrink-0 p-2.5 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] shadow-lg flex items-end gap-2 focus-within:border-teal-500/50 transition-colors">
        <textarea
          ref={textareaRef}
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Nova about your timetable, attendance percentage, safe bunks, emails, or India news..."
          rows={1}
          disabled={isThinking}
          className="flex-1 bg-transparent border-0 outline-none text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] resize-none py-2 px-2 max-h-24"
        />

        <button
          onClick={() => handleSend()}
          disabled={!inputPrompt.trim() || isThinking}
          className={`p-2.5 rounded-xl transition-all cursor-pointer ${
            inputPrompt.trim() && !isThinking
              ? "bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-600/30"
              : "bg-[var(--surface-2)] text-[var(--text-muted)] opacity-50 cursor-not-allowed"
          }`}
          title="Send message (Enter)"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

    </div>
  );
};

// Simple helper to highlight bold (**text**) or inline code (`code`)
function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-bold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={index}
          className="px-1.5 py-0.5 rounded bg-black/25 text-teal-300 font-mono text-[11px] border border-white/10"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}
