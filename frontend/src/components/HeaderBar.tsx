import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Search, 
  Bell, 
  CloudSun, 
  MapPin, 
  RotateCw, 
  Command
} from "lucide-react";
import type { AccountService } from "../api";
import { ThemeToggle } from "./ThemeToggle";

interface HeaderBarProps {
  onSearchChange: (query: string) => void;
  searchQuery: string;
  urgentCount: number;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onSync: () => Promise<void>;
  isSyncing: boolean;
  accounts: AccountService[];
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  onSearchChange,
  searchQuery,
  urgentCount,
  onOpenNotifications,
  onOpenSettings,
  onSync,
  isSyncing,
  accounts,
}) => {
  const [timeStr, setTimeStr] = useState<string>("");
  const [dateStr, setDateStr] = useState<string>("");

  const camuAccount = accounts?.find(a => a.service_id === "camu");
  const rawStudent = camuAccount?.username && camuAccount.username !== "Camu Student" 
    ? camuAccount.username 
    : "Student";
  const displayName = rawStudent.split(" ")[0] || "Student";

  // Real values arrive with the first Camu sync; until then show neutral placeholders
  const rawInst = camuAccount?.extra_params?.institution;
  const universityName = (typeof rawInst === "string" && rawInst.trim()) ? rawInst.split("\n")[0].trim() : "My University";
  const shortUni = universityName.split(" ")[0];
  const initial = displayName.charAt(0).toUpperCase() || "S";

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      setDateStr(now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="w-full px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--chrome)] backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 z-20">
      
      {/* Search Bar with Ctrl K shortcut */}
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search anything... (emails, classes, files, people)"
          className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] focus:border-teal-500 focus:shadow-[0_0_0_4px_rgba(249,115,22,0.15)] rounded-2xl pl-10 pr-16 py-2.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition-all shadow-inner"
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] font-mono text-[var(--text-muted)] bg-[var(--surface-3)] px-1.5 py-0.5 rounded border border-white/10">
          <Command className="w-3 h-3" />
          <span>K</span>
        </div>
      </div>

      {/* Right Controls: Weather, Campus Banner, Notifications & Profile */}
      <div className="flex items-center gap-5">
        
        {/* Campus Weather & Live Time Widget */}
        <div className="hidden lg:flex items-center gap-3.5 px-4 py-2 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] shadow-sm">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <MapPin className="w-3 h-3 text-teal-400" />
              <span>{universityName}</span>
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              {dateStr} • {timeStr}
            </div>
          </div>

          <div className="h-7 w-[1px] bg-white/10" />

          <div className="flex items-center gap-2">
            <CloudSun className="w-6 h-6 text-amber-400" />
            <div>
              <div className="text-xs font-bold text-[var(--text-primary)] font-mono">28°C</div>
              <div className="text-[10px] text-[var(--text-muted)] leading-none">Partly Cloudy</div>
            </div>
          </div>

          <span className="handwritten text-xs text-teal-300 font-bold ml-1">
            "Good Things Ahead"
          </span>
        </div>

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Sync Trigger */}
        <motion.button
          onClick={onSync}
          disabled={isSyncing}
          whileHover={{ rotate: 180, scale: 1.08 }}
          whileTap={{ scale: 0.88 }}
          transition={{ type: "spring", stiffness: 300, damping: 16 }}
          className="p-2.5 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-4)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Sync Camu, Outlook & Gmail"
        >
          <RotateCw className={`w-4 h-4 text-teal-400 ${isSyncing ? "animate-spin" : ""}`} />
        </motion.button>

        {/* Notification Bell */}
        <motion.button 
          onClick={onOpenNotifications}
          whileHover={{ rotate: [0, -16, 14, -8, 4, 0] }}
          whileTap={{ scale: 0.88 }}
          transition={{ duration: 0.55, ease: "easeInOut" }}
          className="relative p-2.5 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-4)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {urgentCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold text-[var(--text-primary)] flex items-center justify-center shadow-[0_0_8px_#f43f5e]"
            >
              {urgentCount}
            </motion.span>
          )}
        </motion.button>

        {/* User Profile Pill */}
        <motion.div 
          onClick={onOpenSettings}
          whileHover={{ y: -3, scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 350, damping: 20 }}
          className="flex items-center gap-2.5 p-1.5 pr-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500/40 transition-colors cursor-pointer"
        >
          <motion.div
            whileHover={{ rotate: 8, scale: 1.08 }}
            className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-500 via-amber-500 to-pink-500 p-0.5 shadow-md shadow-teal-500/20"
          >
            <div className="w-full h-full rounded-[10px] bg-slate-900 flex items-center justify-center text-xs font-bold text-[var(--text-primary)]">
              {initial}
            </div>
          </motion.div>
          <div className="text-left hidden sm:block">
            <div className="text-xs font-bold text-[var(--text-primary)] leading-tight">{displayName}</div>
            <div className="text-[10px] text-teal-300 font-mono">Student • {shortUni}</div>
          </div>
        </motion.div>

      </div>

    </header>
  );
};
