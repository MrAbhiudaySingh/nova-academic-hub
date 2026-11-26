import React from "react";
import { motion } from "motion/react";
import { 
  Home,
  Calendar, 
  GraduationCap, 
  Mail, 
  FileText, 
  ShieldAlert, 
  Gamepad2, 
  Sliders, 
  BookOpen, 
  Globe, 
  Sparkles, 
  Settings
} from "lucide-react";

export type NavItem = 
  | "home" 
  | "timetable" 
  | "attendance" 
  | "emails" 
  | "assignments" 
  | "exams" 
  | "bunk_lab" 
  | "command_center" 
  | "resources" 
  | "news" 
  | "ai_assistant" 
  | "settings";

interface SidebarProps {
  activeNav: NavItem;
  onSelectNav: (item: NavItem) => void;
  urgentEmailsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  urgentEmailsCount = 3,
}) => {
  const navItems = [
    { id: "home" as NavItem, label: "Home", icon: Home },
    { id: "timetable" as NavItem, label: "Timetable", icon: Calendar },
    { id: "attendance" as NavItem, label: "Attendance", icon: GraduationCap },
    { 
      id: "emails" as NavItem, 
      label: "Emails", 
      icon: Mail, 
      badge: urgentEmailsCount > 0 ? `${urgentEmailsCount}` : undefined,
      badgeColor: "bg-rose-500 text-[var(--text-primary)] shadow-[0_0_10px_rgba(244,63,94,0.5)]"
    },
    { id: "assignments" as NavItem, label: "Assignments", icon: FileText },
    { id: "exams" as NavItem, label: "Exams", icon: ShieldAlert },
    { id: "bunk_lab" as NavItem, label: "Bunk Lab", icon: Gamepad2 },
    { id: "command_center" as NavItem, label: "Command Center", icon: Sliders },
    { id: "resources" as NavItem, label: "Resources", icon: BookOpen },
    { 
      id: "news" as NavItem, 
      label: "India News", 
      icon: Globe, 
      badge: "LIVE",
      badgeColor: "bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px]"
    },
    { id: "ai_assistant" as NavItem, label: "AI Assistant", icon: Sparkles },
    { id: "settings" as NavItem, label: "Settings", icon: Settings },
  ];

  return (
    <aside className="w-64 flex-shrink-0 min-h-screen bg-[var(--chrome)] border-r border-[var(--border-subtle)] flex flex-col justify-between p-4 sticky top-0 backdrop-blur-2xl z-30">
      
      {/* Brand Logo Header */}
      <div>
        <div className="flex items-center gap-3 px-2 py-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 via-amber-500 to-pink-500 p-0.5 flex items-center justify-center shadow-lg shadow-teal-500/30">
            <div className="w-full h-full bg-[var(--bg-elev)] rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-4.5 h-4.5 text-teal-400" />
            </div>
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-[var(--text-primary)] flex items-center">
              N<span className="text-gradient">ova</span>
            </h1>
            <p className="text-[10px] font-mono text-[var(--text-muted)]">
              Campus. Mail. Life. Synced.
            </p>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;

            return (
              <motion.button
                key={item.id}
                onClick={() => onSelectNav(item.id)}
                whileHover={{ x: 4 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                className={`w-full flex items-center justify-between px-3.5 py-2.2 rounded-xl text-xs font-semibold transition-colors cursor-pointer relative group ${
                  isActive
                    ? "text-[var(--text-primary)] bg-gradient-to-r from-teal-600/30 to-amber-600/20 border border-teal-500/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeNavIndicator"
                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-teal-500 shadow-[0_0_8px_#14b8a6]"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}

                <div className="flex items-center gap-3">
                  <motion.span
                    whileHover={{ rotate: [0, -12, 12, -6, 0], scale: 1.15 }}
                    transition={{ duration: 0.5 }}
                    className="inline-flex"
                  >
                    <Icon className={`w-4 h-4 ${
                      isActive ? "text-teal-400" : "text-[var(--text-muted)]"
                    }`} />
                  </motion.span>
                  <span>{item.label}</span>
                </div>

                {item.badge && (
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Mascot / Aesthetic Motivation Card */}
      <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] px-2 text-center">
        <div className="p-3.5 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] text-center space-y-2 relative overflow-hidden">
          {/* Subtle Cat Silhouette Drawing */}
          <div className="w-10 h-10 mx-auto opacity-75">
            <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full text-teal-400">
              <path d="M30 40 L20 15 L45 30 Q50 28 55 30 L80 15 L70 40 Q85 55 80 75 Q75 90 50 90 Q25 90 20 75 Q15 55 30 40 Z" stroke="currentColor" strokeWidth="3" fill="rgba(20, 184, 166, 0.15)" />
              <circle cx="40" cy="55" r="3" fill="#fcd34d" />
              <circle cx="60" cy="55" r="3" fill="#fcd34d" />
              <path d="M48 65 L52 65" stroke="#fcd34d" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider font-mono">
            Discipline Creates Freedom
          </p>
          <p className="text-[10px] text-teal-300 font-mono">
            継続は力なり
          </p>
          <p className="text-[10px] text-[var(--text-muted)] italic">
            "A more organized you, for a better tomorrow."
          </p>
        </div>
      </div>

    </aside>
  );
};
