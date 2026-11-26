import React from "react";
import { motion } from "motion/react";
import { 
  Clock, 
  MapPin, 
  User, 
  AlertOctagon, 
  CheckCircle2, 
  Calendar, 
  Mail, 
  ArrowUpRight, 
  Zap, 
  ShieldAlert,
  GraduationCap
} from "lucide-react";
import type { OverviewData } from "../api";
import { formatReceived } from "../api";
import { IndiaNewsBriefing } from "./IndiaNewsBriefing";

interface CommandCenterProps {
  data: OverviewData;
  onNavigateTab: (tab: "timetable" | "attendance" | "emails" | "settings") => void;
  onToggleEmailRead: (id: string) => void;
}

export const CommandCenter: React.FC<CommandCenterProps> = ({
  data,
  onNavigateTab,
  onToggleEmailRead,
}) => {
  const { 
    ongoing_class, 
    next_class, 
    today_classes, 
    attendance_summary, 
    urgent_emails, 
    upcoming_events 
  } = data;

  const overallPct = attendance_summary?.overall_percentage || 0;
  const isHealthy = overallPct >= 75.0;

  // Circular progress math
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (overallPct / 100) * circumference;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 pb-16"
    >
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-teal-950/40 via-amber-950/30 to-slate-900/50 border border-teal-500/20 backdrop-blur-xl shadow-2xl">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-teal-400 bg-teal-500/10 px-2.5 py-0.5 rounded-full border border-teal-500/20">
                Academic Command Center
              </span>
              <span className="text-xs text-[var(--text-muted)]">• Active Semester Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Welcome back, Student.
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
              You have <span className="text-teal-300 font-semibold">{today_classes.length} classes scheduled today</span> and{" "}
              <span className="text-pink-300 font-semibold">{urgent_emails.length} priority notifications</span> requiring attention.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigateTab("timetable")}
              className="btn-primary !py-2.5 !px-4 text-xs"
            >
              <Calendar className="w-4 h-4" />
              <span>View Timetable</span>
            </button>
            <button
              onClick={() => onNavigateTab("attendance")}
              className="btn-secondary !py-2.5 !px-4 text-xs"
            >
              <GraduationCap className="w-4 h-4 text-teal-400" />
              <span>Bunk Calculator</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* CARD 1: Class Radar (Live Ongoing / Up Next) - 7 cols */}
        <motion.div 
          whileHover={{ y: -2 }}
          className="md:col-span-7 glass-card p-6 flex flex-col justify-between relative overflow-hidden"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                  Class Radar
                </span>
                {ongoing_class ? (
                  <span className="badge badge-safe animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Live Class
                  </span>
                ) : (
                  <span className="badge badge-teal">
                    <Clock className="w-3 h-3" />
                    Up Next Today
                  </span>
                )}
              </div>
              <button 
                onClick={() => onNavigateTab("timetable")}
                className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1 font-medium"
              >
                Schedule <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {ongoing_class ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-teal-950/30 border border-teal-500/30">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono text-teal-400 font-semibold">
                        {ongoing_class.subject_code}
                      </span>
                      <h3 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">
                        {ongoing_class.subject_name}
                      </h3>
                    </div>
                    <span className="text-xs font-mono bg-teal-500/20 text-teal-300 px-2 py-1 rounded-lg border border-teal-500/30 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      Live Now • {ongoing_class.minutes_left !== undefined ? `${ongoing_class.minutes_left}m left` : "In progress"}
                    </span>
                  </div>

                  {/* Real-time Class Progress Bar */}
                  <div className="mt-3.5 space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)]">
                      <span>{ongoing_class.start_time}</span>
                      <span className="text-teal-300 font-bold">{ongoing_class.progress_pct || 0}% elapsed</span>
                      <span>{ongoing_class.end_time}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden border border-white/5">
                      <div 
                        className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-1000"
                        style={{ width: `${ongoing_class.progress_pct || 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-teal-400" />
                      <span>{ongoing_class.faculty_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-pink-400" />
                      <span>{ongoing_class.room}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : next_class ? (
              <div className="p-4 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-mono text-amber-400 font-semibold">
                      {next_class.subject_code}
                    </span>
                    <h3 className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                      {next_class.subject_name}
                    </h3>
                  </div>
                  <span className="text-xs font-mono bg-amber-500/20 text-amber-300 px-2 py-1 rounded-lg border border-amber-500/30">
                    Starts {next_class.start_time}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-teal-400" />
                    <span>{next_class.faculty_name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-pink-400" />
                    <span>{next_class.room}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-[var(--text-muted)] text-sm">
                🎉 No more lectures scheduled for today! Enjoy your evening or catch up on project assignments.
              </div>
            )}
          </div>

          {/* Today's Remaining List Mini Strip */}
          {today_classes.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
              <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-mono">
                Today's Timeline ({today_classes.length} Sessions)
              </span>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {today_classes.map((cls) => (
                  <div 
                    key={cls.id}
                    className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)] text-xs flex items-center gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cls.color_tag }} />
                    <span className="font-mono text-[var(--text-secondary)]">{cls.start_time}</span>
                    <span className="text-[var(--text-primary)] font-medium truncate max-w-[120px]">{cls.subject_code}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        {/* CARD 2: Attendance Radial Health Gauge - 5 cols */}
        <motion.div 
          whileHover={{ y: -2 }}
          className="md:col-span-5 glass-card p-6 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              Attendance Health
            </span>
            <span className={`badge ${isHealthy ? "badge-safe" : "badge-danger"}`}>
              {isHealthy ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Above 75%
                </>
              ) : (
                <>
                  <AlertOctagon className="w-3.5 h-3.5" />
                  Shortfall Alert
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-center py-3">
            <div className="relative flex items-center justify-center">
              <svg className="w-36 h-36 transform -rotate-90 overflow-visible" viewBox="0 0 144 144">
                {/* Background Ring */}
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="10"
                  fill="transparent"
                />
                {/* Progress Ring */}
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke={isHealthy ? "#10b981" : "#f43f5e"}
                  strokeWidth="10"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
                  {overallPct}%
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-mono">
                  Overall
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Attended vs Held:</span>
              <span className="font-mono text-[var(--text-primary)] font-semibold">
                {attendance_summary.total_attended} / {attendance_summary.total_classes} hrs
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Shortfall Subjects:</span>
              <span className={`font-mono font-semibold ${attendance_summary.shortfall_count > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                {attendance_summary.shortfall_count} course(s)
              </span>
            </div>
            
            <button
              onClick={() => onNavigateTab("attendance")}
              className="w-full mt-3 py-2 px-3 rounded-xl bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Simulate Safe Bunks</span>
            </button>
          </div>
        </motion.div>

        {/* CARD 3: Critical Attendance Watchlist - 6 cols */}
        <motion.div 
          whileHover={{ y: -2 }}
          className="md:col-span-6 glass-card p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                  Attendance Watchlist & Recovery
                </span>
              </div>
              <span className="text-xs text-[var(--text-muted)] font-mono">Min 75% Rule</span>
            </div>

            <div className="space-y-3">
              {attendance_summary.subjects.slice(0, 3).map((sub) => {
                const isBelow = sub.percentage < 75.0;
                return (
                  <div 
                    key={sub.id} 
                    className="p-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border-subtle)] hover:border-teal-500/30 transition-all flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">{sub.subject_code}</span>
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                          isBelow ? "bg-rose-500/20 text-rose-300" : "bg-emerald-500/20 text-emerald-300"
                        }`}>
                          {sub.percentage}%
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] truncate max-w-[200px] sm:max-w-xs mt-0.5">
                        {sub.subject_name}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      {isBelow ? (
                        <span className="text-[11px] font-medium text-rose-400 bg-rose-950/40 px-2 py-1 rounded border border-rose-500/30">
                          Need {sub.must_attend || 1} classes
                        </span>
                      ) : (
                        <span className={`text-[11px] font-medium px-2 py-1 rounded border ${
                          (sub.can_bunk || 0) > 0 
                            ? "text-emerald-400 bg-emerald-950/40 border-emerald-500/30" 
                            : "text-amber-400 bg-amber-950/40 border-amber-500/30"
                        }`}>
                          {(sub.can_bunk || 0) > 0 ? `Can bunk ${sub.can_bunk}` : "On edge (75%)"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => onNavigateTab("attendance")}
            className="mt-4 text-xs text-teal-400 hover:text-teal-300 flex items-center justify-end gap-1 font-medium"
          >
            Full Subject Analytics <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>

        {/* CARD 4: Urgent Emails & Notice Feed - 6 cols */}
        <motion.div 
          whileHover={{ y: -2 }}
          className="md:col-span-6 glass-card p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-teal-400" />
                <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                  Urgent Academic Mail Feed
                </span>
              </div>
              <button 
                onClick={() => onNavigateTab("emails")}
                className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1 font-medium"
              >
                Inbox ({urgent_emails.length}) <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {urgent_emails.slice(0, 3).map((email) => (
                <div 
                  key={email.id}
                  onClick={() => onToggleEmailRead(email.id)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    email.is_read 
                      ? "bg-[var(--surface-1)] border-[var(--border-subtle)] opacity-70"
                      : "bg-teal-950/20 border-teal-500/30 hover:border-teal-400/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate max-w-[200px]">
                      {email.sender_name}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {formatReceived(email.received_at)}
                    </span>
                  </div>
                  <h4 className="text-xs font-medium text-[var(--text-secondary)] mt-1 line-clamp-1">
                    {email.subject}
                  </h4>
                  {email.action_required && (
                    <div className="mt-2 text-[11px] text-pink-300 font-mono bg-pink-950/30 px-2 py-0.5 rounded border border-pink-500/20 flex items-center gap-1">
                      <Zap className="w-3 h-3 text-pink-400 flex-shrink-0" />
                      <span className="truncate">{email.action_required}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 text-[11px] text-[var(--text-muted)] text-right">
            Filtered using Outlook Academic Priority Parser
          </p>
        </motion.div>

        {/* CARD 5: Upcoming Deadlines & Exam Calendar Strip - 12 cols */}
        <motion.div 
          whileHover={{ y: -2 }}
          className="md:col-span-12 glass-card p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-pink-400" />
              <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                Upcoming Academic Deadlines & Examinations
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)]">Synced via Camu & Outlook</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcoming_events.map((evt) => {
              const isExam = evt.badge_type === "exam";
              const isDeadline = evt.badge_type === "deadline";

              return (
                <div 
                  key={evt.id}
                  className="p-4 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] hover:border-pink-500/30 transition-all flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`badge ${isExam ? "badge-danger" : (isDeadline ? "badge-warning" : "badge-teal")}`}>
                        {evt.badge_type.toUpperCase()}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {evt.source}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      {evt.title}
                    </h4>
                  </div>

                  <div className="text-xs text-[var(--text-secondary)] space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-teal-300">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(evt.start_time).toLocaleDateString([], { month: "short", day: "numeric", weekday: "short" })}</span>
                    </div>
                    {evt.location && (
                      <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                        <MapPin className="w-3.5 h-3.5" />
                        <span className="truncate">{evt.location}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

      </div>

      {/* India Daily Briefing & AI Executive Assistant */}
      <IndiaNewsBriefing news={data.india_news || []} />
    </motion.div>
  );
};
