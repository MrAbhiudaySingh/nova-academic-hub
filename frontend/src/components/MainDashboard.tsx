import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Mail, 
  Calendar, 
  Bell, 
  CheckSquare, 
  ArrowRight, 
  ExternalLink, 
  Sparkles, 
  Send, 
  RotateCw, 
  GraduationCap, 
  Gamepad2, 
  Globe, 
  Clock, 
  ChevronRight,
  Plus,
  X,
  Pencil,
  Check,
  ImageUp,
  Paperclip,
  Star
} from "lucide-react";
import animeStudentImg from "../assets/anime_student.jpg";
import sunsetQuoteImg from "../assets/sunset_quote.jpg";
import type { OverviewData, TodoItem, AttendanceSubject, EmailItem, UpcomingEvent } from "../api";
import type { NavItem } from "./Sidebar";
import { api } from "../api";
import { WidgetGrid } from "./WidgetGrid";
import type { WidgetId } from "./widgetLayout";

interface MainDashboardProps {
  data: OverviewData;
  onNavigate: (tab: NavItem) => void;
  onToggleEmailRead: (id: string) => void;
  onOpenSync: () => void;
  /** Render just this widget (used by desktop widget windows) */
  onlyWidget?: WidgetId;
}

export const MainDashboard: React.FC<MainDashboardProps> = ({
  data,
  onNavigate,
  onToggleEmailRead,
  onlyWidget,
}) => {
  const { today_classes, attendance_summary, urgent_emails, upcoming_events, next_class } = data as any;

  const [nowTime, setNowTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const d = new Date();
      setNowTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Real Persistent Interactive Checklist State (SQLite Backend + LocalStorage Cache)
  const [tasks, setTasks] = useState<TodoItem[]>(() => {
    try {
      const saved = localStorage.getItem("nova_student_tasks");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [newTaskText, setNewTaskText] = useState<string>("");
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState<string>("");
  const [taskFilter, setTaskFilter] = useState<"all" | "active" | "completed">("all");

  // Load from backend on mount
  React.useEffect(() => {
    api.getTodos()
      .then((serverTodos) => {
        if (serverTodos && serverTodos.length > 0) {
          setTasks(serverTodos);
          localStorage.setItem("nova_student_tasks", JSON.stringify(serverTodos));
        }
      })
      .catch((err) => console.log("Using local tasks cache:", err));
  }, []);

  const handleAddTask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTaskText.trim()) return;
    const textToAdd = newTaskText.trim();
    setNewTaskText("");

    // Optimistic UI update
    const tempId = Date.now();
    const optimisticTask: TodoItem = { id: tempId, text: textToAdd, done: 0, priority: "normal", due_date: "" };
    const updated = [optimisticTask, ...tasks];
    setTasks(updated);
    try {
      localStorage.setItem("nova_student_tasks", JSON.stringify(updated));
      const savedServerTodo = await api.createTodo(textToAdd);
      setTasks((prev) => prev.map((t) => (t.id === tempId ? savedServerTodo : t)));
    } catch {}
  };

  const toggleTask = async (id: number) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const newDone = target.done ? 0 : 1;
    const updated = tasks.map((t) => (t.id === id ? { ...t, done: newDone } : t));
    setTasks(updated);
    try {
      localStorage.setItem("nova_student_tasks", JSON.stringify(updated));
      await api.updateTodo(id, { done: newDone });
    } catch {}
  };

  const startEditing = (task: TodoItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingTaskId(task.id);
    setEditingText(task.text);
  };

  const saveEdit = async (id: number, e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!editingText.trim()) {
      setEditingTaskId(null);
      return;
    }
    const updatedText = editingText.trim();
    const updated = tasks.map((t) => (t.id === id ? { ...t, text: updatedText } : t));
    setTasks(updated);
    setEditingTaskId(null);
    try {
      localStorage.setItem("nova_student_tasks", JSON.stringify(updated));
      await api.updateTodo(id, { text: updatedText });
    } catch {}
  };

  const cancelEdit = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingTaskId(null);
    setEditingText("");
  };

  const deleteTask = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = tasks.filter((t) => t.id !== id);
    setTasks(updated);
    try {
      localStorage.setItem("nova_student_tasks", JSON.stringify(updated));
      await api.deleteTodo(id);
    } catch {}
  };

  const clearCompleted = async () => {
    const updated = tasks.filter((t) => !t.done);
    setTasks(updated);
    try {
      localStorage.setItem("nova_student_tasks", JSON.stringify(updated));
      await api.clearCompletedTodos();
    } catch {}
  };

  // Interactive AI Assistant Bar State
  const [aiPrompt, setAiPrompt] = useState<string>("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);

  const handleAskAI = async (customPrompt?: string) => {
    const query = customPrompt || aiPrompt;
    if (!query.trim()) return;
    setIsAiThinking(true);
    setAiResponse(null);

    try {
      const res = await api.askAI(query);
      setAiResponse(res.response);
    } catch {
      const qLower = query.toLowerCase();
      if (qLower.includes("unread") || qLower.includes("email")) {
        setAiResponse(
          urgent_emails.length > 0
            ? `ChatGPT: You have ${urgent_emails.length} priority notice(s). Top priority from ${urgent_emails[0].sender_name}: "${urgent_emails[0].subject}".`
            : "ChatGPT: All caught up! No urgent unread notices in your inbox."
        );
      } else if (qLower.includes("next") || qLower.includes("class")) {
        const next = data.next_class || today_classes[0];
        setAiResponse(
          next
            ? `ChatGPT: Up next is ${next.subject_name} (${next.subject_code}) at ${next.start_time} in ${next.room}. Faculty: ${next.faculty_name}.`
            : "ChatGPT: No further lectures today! You are clear for the rest of the day."
        );
      } else if (qLower.includes("75") || qLower.includes("attendance") || qLower.includes("bunk")) {
        const shortfalls = attendance_summary.subjects?.filter((s: AttendanceSubject) => s.percentage < 75) || [];
        setAiResponse(
          shortfalls.length > 0
            ? `ChatGPT: Overall attendance is ${attendance_summary.overall_percentage}%. Warning: ${shortfalls.length} course(s) are below 75% (${shortfalls.map((s: AttendanceSubject) => s.subject_code).join(", ")}).`
            : `ChatGPT: Overall attendance is ${attendance_summary.overall_percentage}%. You meet all minimum thresholds!`
        );
      } else {
        setAiResponse(
          `ChatGPT: Academic hub active with ${today_classes.length} class(es) today, ${urgent_emails.length} priority notice(s), and ${attendance_summary.overall_percentage}% overall attendance.`
        );
      }
    } finally {
      setIsAiThinking(false);
    }
  };

  // Quote State
  const [quoteIndex, setQuoteIndex] = useState<number>(0);
  const quotes = [
    "A more organized you, for a better tomorrow.",
    "Discipline creates freedom.",
    "Progress over perfection, one lecture at a time.",
    "Success is the sum of small efforts repeated daily."
  ];

  // Circular gauge calculations
  const overallPct = attendance_summary?.overall_percentage || 0;
  const hasAttendance = (attendance_summary?.total_classes || 0) > 0;
  const radius = 48;
  const circ = 2 * Math.PI * radius;
  const strokeOffset = circ - (overallPct / 100) * circ;

  const widgetViews: Record<WidgetId, React.ReactNode> = {
    kpi_emails: (
        <motion.div
          onClick={() => onNavigate("emails")}
          whileHover={{ y: -6, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="clay-card px-5 py-3 cursor-pointer flex items-center group border-teal-500/20 hover:border-teal-500/40 h-full overflow-hidden overflow-x-hidden"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-600/20 text-teal-400 border border-teal-500/30 flex items-center justify-center shadow-lg shadow-teal-500/20 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-black text-[var(--text-primary)] font-mono group-hover:scale-110 transition-transform duration-300">
                {data.unread_emails_count !== undefined ? data.unread_emails_count : urgent_emails.length}
              </div>
              <div className="text-xs text-[var(--text-muted)] font-medium">Unread Emails</div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-1 transition-all" />
        </motion.div>
    ),
    kpi_classes: (
        <motion.div
          onClick={() => onNavigate("timetable")}
          whileHover={{ y: -6, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="clay-card px-5 py-3 cursor-pointer flex items-center group border-emerald-500/20 hover:border-emerald-500/40 h-full overflow-hidden overflow-x-hidden"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-black text-[var(--text-primary)] font-mono group-hover:scale-110 transition-transform duration-300">
                {today_classes.length}
              </div>
              <div className="text-xs text-[var(--text-muted)] font-medium">Classes Today</div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-1 transition-all" />
        </motion.div>
    ),
    kpi_alerts: (
        <motion.div
          onClick={() => onNavigate("emails")}
          whileHover={{ y: -6, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="clay-card px-5 py-3 cursor-pointer flex items-center group border-rose-500/20 hover:border-rose-500/40 h-full overflow-hidden overflow-x-hidden"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-600/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shadow-lg shadow-rose-500/20 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Bell className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-black text-[var(--text-primary)] font-mono group-hover:scale-110 transition-transform duration-300">
                {urgent_emails.filter((e: EmailItem) => e.is_urgent).length}
              </div>
              <div className="text-xs text-[var(--text-muted)] font-medium">Priority Alerts</div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-1 transition-all" />
        </motion.div>
    ),
    kpi_tasks: (
        <motion.div
          whileHover={{ y: -6, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="clay-card px-5 py-3 flex items-center group border-amber-500/20 hover:border-amber-500/40 h-full overflow-hidden overflow-x-hidden"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-600/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <CheckSquare className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-black text-[var(--text-primary)] font-mono group-hover:scale-110 transition-transform duration-300">
                {tasks.filter((t) => !t.done).length}
              </div>
              <div className="text-xs text-[var(--text-muted)] font-medium">Pending Tasks</div>
            </div>
          </div>
          <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
            Active
          </span>
        </motion.div>
    ),
    schedule: (
        <div className="clay-card p-6 flex flex-col relative h-full overflow-y-auto overflow-x-hidden @container">

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-extrabold text-[var(--text-primary)] whitespace-nowrap">Today's Schedule</h3>
                <span className="hidden @[30rem]:inline text-xs font-mono text-[var(--text-muted)] whitespace-nowrap">
                  • {new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onNavigate("timetable")}
                  title="Scan Schedule"
                  aria-label="Scan schedule"
                  className="text-xs font-semibold text-teal-400 hover:text-teal-300 transition-colors hidden @[21rem]:flex items-center gap-1.5 bg-teal-500/10 hover:bg-teal-500/20 px-2.5 py-1 rounded-xl border border-teal-500/30 cursor-pointer"
                >
                  <ImageUp className="w-3.5 h-3.5" />
                  <span className="hidden @[24rem]:inline">Scan Schedule</span>
                </button>
                <button
                  onClick={() => onNavigate("timetable")}
                  className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors px-2 py-1 whitespace-nowrap"
                >
                  View Full
                </button>
              </div>
            </div>

            {/* Schedule Timeline or Clean Empty State */}
            {today_classes.length > 0 ? (
              <div className="space-y-4 relative before:absolute before:left-14 before:top-3 before:bottom-3 before:w-[2px] before:bg-gradient-to-b before:from-emerald-500 before:via-teal-500 before:to-slate-700">
                {today_classes.map((cls: any, idx: number) => {
                  const [sh, sm] = (cls.start_time || "09:00").split(":").map(Number);
                  const [eh, em] = (cls.end_time || "10:00").split(":").map(Number);
                  const [nh, nm] = nowTime.split(":").map(Number);

                  const startM = sh * 60 + sm;
                  const endM = eh * 60 + em;
                  const nowM = nh * 60 + nm;

                  const isDone = nowM >= endM;
                  const isOngoing = nowM >= startM && nowM < endM;
                  const minsLeft = Math.max(0, endM - nowM);
                  const minsUntil = Math.max(0, startM - nowM);
                  const isNext = !isDone && !isOngoing && (next_class?.id === cls.id || (today_classes.find((c: any) => {
                    const [csh, csm] = (c.start_time || "09:00").split(":").map(Number);
                    return (csh * 60 + csm) > nowM;
                  })?.id === cls.id));

                  return (
                    <div key={cls.id || idx} className={`flex items-start gap-4 relative transition-opacity ${isDone ? "opacity-60 hover:opacity-100" : ""}`}>
                      <span className="text-xs font-mono font-bold text-[var(--text-secondary)] w-10 flex-shrink-0 pt-0.5">
                        {cls.start_time}
                      </span>

                      <div className={`w-3 h-3 rounded-full flex-shrink-0 mt-1 border-2 z-10 transition-all ${
                        isOngoing 
                          ? "bg-emerald-400 border-emerald-300 shadow-[0_0_12px_#34d399] ring-4 ring-emerald-500/20" 
                          : isDone 
                            ? "bg-emerald-600 border-emerald-500" 
                            : isNext 
                              ? "bg-amber-400 border-amber-300 shadow-[0_0_10px_#f59e0b]" 
                              : "bg-slate-700 border-slate-600"
                      }`} />

                      <div className={`flex-1 p-3 rounded-xl border transition-all ${
                        isOngoing 
                          ? "bg-emerald-950/30 border-emerald-500/40 shadow-lg shadow-emerald-950/20 ring-1 ring-emerald-500/30" 
                          : "bg-[var(--surface-1)] border-[var(--border-subtle)] hover:border-teal-500/40"
                      }`}>
                        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                          <div>
                            <span className="text-xs font-mono font-bold text-[var(--text-primary)]">
                              {cls.subject_code}
                            </span>
                            <h4 className="text-xs text-[var(--text-secondary)] font-medium line-clamp-1">
                              {cls.subject_name}
                            </h4>
                            <span className="text-[11px] text-[var(--text-muted)] font-mono">
                              {cls.room} • {cls.faculty_name}
                            </span>
                          </div>

                          {isOngoing ? (
                            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm animate-pulse flex items-center gap-1.5 flex-shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                              Live Now • {minsLeft}m left
                            </span>
                          ) : isDone ? (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-950/40 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 flex-shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              Done • {cls.end_time}
                            </span>
                          ) : isNext ? (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 flex-shrink-0">
                              <Clock className="w-2.5 h-2.5 text-amber-400" />
                              Next • in {minsUntil}m
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono text-[var(--text-muted)] flex-shrink-0">
                              {cls.start_time} - {cls.end_time}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center mx-auto border border-teal-500/20">
                  <Calendar className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">No Lectures Scheduled Today</p>
                  <p className="text-[11px] text-[var(--text-muted)] max-w-xs mx-auto">
                    You have no scheduled classes today. Perfect time for self-study or lab work!
                  </p>
                </div>
                <button
                  onClick={() => onNavigate("timetable")}
                  className="btn-secondary !py-1.5 !px-3 text-xs mx-auto"
                >
                  Configure Weekly Timetable
                </button>
              </div>
            )}
          </div>
        </div>
    ),
    attendance: (
        <div className="clay-card p-5 h-full overflow-y-auto overflow-x-hidden @container">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <GraduationCap className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] truncate">Attendance</h3>
            </div>
            <button
              onClick={() => onNavigate("attendance")}
              className="text-xs font-semibold text-teal-400 hover:text-teal-300 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              Details <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Gauge beside the numbers when the widget is wide, stacked when narrow */}
          <div className="flex flex-col @[17rem]:flex-row items-center gap-4">
            <div className="relative flex items-center justify-center shrink-0">
              <svg className="w-28 h-28 transform -rotate-90 overflow-visible" viewBox="0 0 144 144">
                <circle cx="72" cy="72" r={radius} stroke="rgba(255, 255, 255, 0.08)" strokeWidth="10" fill="transparent" />
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke={hasAttendance ? (overallPct >= 75 ? "#10b981" : "#f43f5e") : "rgba(255, 255, 255, 0.15)"}
                  strokeWidth="10"
                  strokeDasharray={circ}
                  strokeDashoffset={hasAttendance ? strokeOffset : circ}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-black text-[var(--text-primary)] tracking-tight font-mono">
                  {hasAttendance ? `${overallPct}%` : "—"}
                </span>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">Overall</span>
              </div>
            </div>

            <dl className="w-full space-y-2 text-xs font-mono">
              <div>
                <dt className="text-[var(--text-muted)]">Attended / held</dt>
                <dd className="text-[var(--text-primary)] font-bold">
                  {attendance_summary?.total_attended || 0} / {attendance_summary?.total_classes || 0} hrs
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Below 75%</dt>
                <dd className={(attendance_summary?.shortfall_count || 0) > 0 ? "text-rose-400 font-bold" : "text-emerald-400"}>
                  {(attendance_summary?.shortfall_count || 0) > 0
                    ? `${attendance_summary.shortfall_count} course(s)`
                    : (hasAttendance ? "None, all safe" : "No records synced")}
                </dd>
              </div>
            </dl>
          </div>
        </div>
    ),
    focus: (
        <div className="clay-card flex flex-col h-full overflow-y-auto overflow-x-hidden">
          
          {/* Top Anime Art Banner */}
          <div className="relative h-28 shrink-0 overflow-hidden">
            <img 
              src={animeStudentImg} 
              alt="Anime Student at Twilight" 
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)] via-black/40 to-transparent" />
            
            <div className="absolute top-4 left-4 right-4">
              <span className="handwritten text-xl text-[var(--text-primary)] font-bold drop-shadow-md">
                "Discipline today, A free tomorrow."
              </span>
            </div>
          </div>

          {/* Today's Focus Checklist with Add Task Input & Inline Editing */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                  Today's Focus
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-300 border border-teal-500/30 whitespace-nowrap">
                  {tasks.filter((t) => !t.done).length} left
                </span>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1">
                {(["all", "active", "completed"] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTaskFilter(filter)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold capitalize transition-all ${
                      taskFilter === filter
                        ? "bg-teal-600 text-white shadow-sm shadow-teal-500/30"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            {/* Input to Add New Focus Task */}
            <form onSubmit={handleAddTask} className="flex items-center gap-2">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="+ Add a focus goal (Press Enter)..."
                className="flex-1 bg-[var(--surface-1)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition-colors"
              />
              <button
                type="submit"
                className="p-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white transition-colors cursor-pointer"
                title="Add task"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            {/* Task List */}
            <div className="space-y-1.5 overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {tasks
                  .filter((t) => {
                    if (taskFilter === "active") return !t.done;
                    if (taskFilter === "completed") return Boolean(t.done);
                    return true;
                  })
                  .length > 0 ? (
                  tasks
                    .filter((t) => {
                      if (taskFilter === "active") return !t.done;
                      if (taskFilter === "completed") return Boolean(t.done);
                      return true;
                    })
                    .sort((a, b) => Number(a.done) - Number(b.done))
                    .map((task) => (
                      <motion.div
                        layout
                        key={task.id}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 500, damping: 32 }}
                        className={`flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] transition-colors text-xs group ${
                          editingTaskId === task.id ? "ring-1 ring-teal-500/50 bg-[var(--surface-2)]" : ""
                        }`}
                      >
                        {editingTaskId === task.id ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              autoFocus
                              type="text"
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveEdit(task.id, e);
                                if (e.key === "Escape") cancelEdit();
                              }}
                              className="flex-1 bg-[var(--surface-3)] border border-teal-500 rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none"
                            />
                            <button
                              onClick={(e) => saveEdit(task.id, e)}
                              className="p-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                              title="Save changes"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => cancelEdit(e)}
                              className="p-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div 
                              onClick={() => toggleTask(task.id)}
                              onDoubleClick={(e) => startEditing(task, e)}
                              className="flex items-center gap-2 overflow-hidden flex-1 cursor-pointer"
                              title="Click to toggle, double click to edit"
                            >
                              <motion.span
                                className="w-4 h-4 rounded-md border flex items-center justify-center shrink-0"
                                animate={{
                                  backgroundColor: task.done ? "var(--accent)" : "rgba(0,0,0,0)",
                                  borderColor: task.done ? "var(--accent)" : "var(--border-strong)",
                                }}
                                whileTap={{ scale: 0.8 }}
                                transition={{ duration: 0.2 }}
                              >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                                  <motion.path
                                    d="M4 12l6 6L20 6"
                                    stroke="#fff"
                                    strokeWidth={3}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    initial={false}
                                    animate={{ pathLength: task.done ? 1 : 0, opacity: task.done ? 1 : 0 }}
                                    transition={{ duration: 0.25, ease: "easeOut" }}
                                  />
                                </svg>
                              </motion.span>
                              <span className={`truncate ${task.done ? "line-through text-[var(--text-muted)]" : "text-[var(--text-primary)]"}`}>
                                {task.text}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => startEditing(task, e)}
                                className="p-1 text-[var(--text-muted)] hover:text-teal-400 transition-colors"
                                title="Edit task"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => deleteTask(task.id, e)}
                                className="p-1 text-[var(--text-muted)] hover:text-rose-400 transition-colors"
                                title="Delete task"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </motion.div>
                    ))
                ) : (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)] space-y-1">
                    <p className="font-semibold text-[var(--text-secondary)]">
                      {taskFilter === "completed" ? "No completed tasks yet." : "No tasks in this view."}
                    </p>
                    <p className="text-[11px]">Type above and hit Enter to add your priorities.</p>
                  </div>
                )}
              </AnimatePresence>
            </div>

            {/* Clear Completed Action */}
            {tasks.some((t) => t.done) && (
              <div className="pt-1 text-right">
                <button
                  onClick={clearCompleted}
                  className="text-[11px] text-[var(--text-muted)] hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Clear Completed Tasks
                </button>
              </div>
            )}
          </div>

        </div>
    ),
    emails: (
        <div className="clay-card p-6 flex flex-col h-full overflow-y-auto overflow-x-hidden">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                  Recent &amp; Important Emails
                </h3>
              </div>
              <button
                onClick={() => onNavigate("emails")}
                className="text-xs font-semibold text-teal-400 hover:text-teal-300"
              >
                View All
              </button>
            </div>

            {urgent_emails.length > 0 ? (
              <div className="space-y-3">
                {urgent_emails.map((email: EmailItem, idx: number) => (
                  <motion.div
                    key={email.id}
                    onClick={() => onToggleEmailRead(email.id)}
                    initial={{ rotate: idx % 2 === 0 ? -1.2 : 1.2 }}
                    whileHover={{ rotate: 0, y: -4, scale: 1.02, zIndex: 20 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 320, damping: 22 }}
                    style={{ transformOrigin: "left center", position: "relative" }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      !email.is_read 
                        ? "bg-teal-950/20 border-teal-500/30 hover:border-teal-400/60" 
                        : "bg-[var(--surface-1)] border-[var(--border-subtle)] hover:border-teal-500/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        !email.is_read 
                          ? "bg-teal-500/20 border border-teal-500/40 text-teal-300" 
                          : "bg-white/5 border border-white/10 text-[var(--text-muted)]"
                      }`}>
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="overflow-hidden">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold truncate ${!email.is_read ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>
                            {email.sender_name}
                          </span>
                          {Boolean(email.is_starred) && (
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400 flex-shrink-0" />
                          )}
                          {Boolean(email.has_attachments || (email.attachments && email.attachments.length > 0)) && (
                            <span title={`${(email.attachments || []).length || 1} attachment(s)`} className="flex items-center text-teal-400">
                              <Paperclip className="w-3 h-3 flex-shrink-0" />
                            </span>
                          )}
                          {email.is_urgent === 1 && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0 animate-ping" />
                          )}
                          {!email.is_read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 flex-shrink-0" />
                          )}
                        </div>
                        <p className={`text-xs truncate ${!email.is_read ? "text-[var(--text-primary)] font-medium" : "text-[var(--text-muted)]"}`}>
                          {email.subject}
                        </p>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {email.received_at?.includes("T") 
                          ? new Date(email.received_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : (email.received_at || "Recent")}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center mx-auto border border-teal-500/20">
                  <Mail className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[var(--text-primary)]">Inbox All Caught Up</p>
                <p className="text-[11px] text-[var(--text-muted)] max-w-xs mx-auto">
                  No unread or priority academic alerts right now.
                </p>
              </div>
            )}
          </div>
        </div>
    ),
    deadlines: (
        <div className="clay-card p-6 flex flex-col h-full overflow-y-auto overflow-x-hidden">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-pink-400" />
                <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Upcoming Deadlines</h3>
              </div>
              <button
                onClick={() => onNavigate("timetable")}
                className="text-xs font-semibold text-pink-400 hover:text-pink-300"
              >
                View All
              </button>
            </div>

            {upcoming_events.length > 0 ? (
              <div className="space-y-3">
                {upcoming_events.map((evt: UpcomingEvent, idx: number) => {
                  const daysLeft = [3, 5, 4, 8][idx] || 3;
                  const badgeColor = evt.badge_type === "exam" 
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/30" 
                    : (evt.badge_type === "deadline" ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-teal-500/20 text-teal-300 border-teal-500/30");

                  return (
                    <motion.div
                      key={evt.id}
                      initial={{ rotate: idx % 2 === 0 ? 1.2 : -1.2 }}
                      whileHover={{ rotate: 0, y: -4, scale: 1.02, zIndex: 20 }}
                      transition={{ type: "spring", stiffness: 320, damping: 22 }}
                      style={{ transformOrigin: "left center", position: "relative" }}
                      className="p-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] hover:border-pink-500/40 hover:shadow-lg transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-8 h-8 rounded-lg bg-pink-950/50 border border-pink-500/30 flex items-center justify-center text-pink-300 flex-shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                          <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {evt.title}
                          </h4>
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">
                            {new Date(evt.start_time).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border font-bold ${badgeColor}`}>
                          {evt.badge_type}
                        </span>
                        <span className="text-xs font-mono text-[var(--text-muted)]">
                          {daysLeft} days left
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center mx-auto border border-pink-500/20">
                  <Calendar className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[var(--text-primary)]">Schedule Clear</p>
                <p className="text-[11px] text-[var(--text-muted)] max-w-xs mx-auto">
                  No upcoming deadlines or exam schedules listed.
                </p>
              </div>
            )}
          </div>
        </div>
    ),
    quick_actions: (
        <div className="clay-card p-5 h-full overflow-y-auto overflow-x-hidden">
          <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-4">
            Quick Actions
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: "Compose Email", icon: Mail, action: () => onNavigate("emails"), color: "bg-blue-600/20 text-blue-400 border-blue-500/30" },
              { label: "View Timetable", icon: Calendar, action: () => onNavigate("timetable"), color: "bg-amber-600/20 text-amber-400 border-amber-500/30" },
              { label: "Check Attendance", icon: GraduationCap, action: () => onNavigate("attendance"), color: "bg-emerald-600/20 text-emerald-400 border-emerald-500/30" },
              { label: "Open Camu ERP", icon: ExternalLink, action: () => window.open("https://www.mycamu.com", "_blank"), color: "bg-amber-600/20 text-amber-400 border-amber-500/30" },
              { label: "Bunk Calculator", icon: Gamepad2, action: () => onNavigate("bunk_lab"), color: "bg-pink-600/20 text-pink-400 border-pink-500/30" },
              { label: "India News (Live)", icon: Globe, action: () => onNavigate("news"), color: "bg-rose-600/20 text-rose-400 border-rose-500/30" },
            ].map((qa, i) => {
              const Icon = qa.icon;
              return (
                <motion.button
                  key={i}
                  onClick={qa.action}
                  whileHover={{ rotate: [0, -6, 6, -3, 0], y: -3 }}
                  whileTap={{ scale: 0.92, rotate: 0 }}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                  className="p-3 rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] flex flex-col items-center justify-center text-center gap-2 group transition-colors cursor-pointer"
                >
                  <motion.div
                    className={`p-2 rounded-lg border ${qa.color}`}
                    whileHover={{ scale: 1.18, rotate: 8 }}
                    transition={{ type: "spring", stiffness: 400, damping: 12 }}
                  >
                    <Icon className="w-4 h-4" />
                  </motion.div>
                  <span className="text-[10px] text-[var(--text-secondary)] font-medium leading-tight">
                    {qa.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
    ),
    ask_nova: (
        <div className="clay-card p-5 flex flex-col h-full overflow-y-auto overflow-x-hidden">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-400" />
                <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                  Ask Nova
                </h3>
              </div>
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                ✨ Powered by your data
              </span>
            </div>

            {/* Input Bar */}
            <div className="relative">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAskAI()}
                placeholder='Ask about your timetable, emails, attendance, deadlines...'
                className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-3 pr-10 py-2.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition-all font-mono"
              />
              <button
                onClick={() => handleAskAI()}
                disabled={isAiThinking}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-teal-600 text-[var(--text-primary)] hover:bg-teal-500 transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Response Banner */}
            {isAiThinking && (
              <div className="mt-3 p-3 rounded-xl bg-teal-950/40 border border-teal-500/30 text-xs text-teal-300 flex items-center gap-2 animate-pulse">
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>Nova is synthesizing your schedule and academic records...</span>
              </div>
            )}

            {aiResponse && !isAiThinking && (
              <div className="mt-3 p-3 rounded-xl bg-teal-950/50 border border-teal-500/40 text-xs text-[var(--text-secondary)] leading-relaxed font-sans">
                {aiResponse}
              </div>
            )}
          </div>

          {/* Quick Suggestion Chips */}
          <div className="flex items-center gap-2 flex-wrap mt-3 pt-2 border-t border-[var(--border-subtle)]">
            {[
              "Summarize my unread emails",
              "What's next today?",
              "Am I below 75% anywhere?"
            ].map((chip, idx) => (
              <button
                key={idx}
                onClick={() => handleAskAI(chip)}
                className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-[var(--surface-2)] hover:bg-[var(--surface-4)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
    ),
    quote: (
        <div className="clay-card relative flex flex-col p-5 h-full overflow-hidden justify-between">
          {/* Sunset Silhouette Background */}
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-30 pointer-events-none"
            style={{ backgroundImage: `url(${sunsetQuoteImg})` }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Today's Quote
            </span>
            <button
              onClick={() => setQuoteIndex((quoteIndex + 1) % quotes.length)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              title="New Quote"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative z-10 my-auto">
            <p className="handwritten text-xl text-[var(--text-primary)] font-bold leading-snug drop-shadow-md">
              "{quotes[quoteIndex]}"
            </p>
          </div>

          <div className="relative z-10 text-[10px] font-mono text-[var(--text-muted)]">
            Aesthetic Campus Motivation
          </div>
        </div>
    ),
  };

  if (onlyWidget) return <>{widgetViews[onlyWidget]}</>;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-16">

      {/* Greeting Banner */}
      {/* Greeting Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-sheen">
            Good Morning, Student.
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 flex items-center gap-1.5 font-medium">
            <span>Same chaos. One place. You got this.</span>
            <Sparkles className="w-4 h-4 text-pink-400 inline" />
          </p>
        </div>

        <div className="hidden lg:block text-right">
          <span className="handwritten text-lg text-pink-300 font-bold">
            "Better Students Build Better Tomorrows."
          </span>
        </div>
      </div>

      <WidgetGrid views={widgetViews} />
    </div>
  );
};
