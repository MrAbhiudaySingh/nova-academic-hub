import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Sparkles, 
  RotateCw, 
  KeyRound, 
  Clock, 
  CheckCircle2, 
  RefreshCw
} from "lucide-react";
import type { AccountService } from "../api";

interface NavbarProps {
  accounts: AccountService[];
  onSync: () => Promise<void>;
  isSyncing: boolean;
  onOpenSettings: () => void;
  onRefreshDemo: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  accounts,
  onSync,
  isSyncing,
  onOpenSettings,
  onRefreshDemo
}) => {
  const [time, setTime] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const camuAccount = accounts.find((a) => a.service_id === "camu");
  const outlookAccount = accounts.find((a) => a.service_id === "outlook");

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-xl border-b border-[var(--border-subtle)] bg-[var(--chrome)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
        
        {/* Brand Logo & Live Clock */}
        <div className="flex items-center gap-4">
          <motion.div 
            className="flex items-center gap-2.5 cursor-pointer"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 via-amber-500 to-pink-500 p-0.5 shadow-lg shadow-teal-500/20">
              <div className="w-full h-full bg-[var(--bg-elev)] rounded-[10px] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-teal-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight text-[var(--text-primary)]">
                  N<span className="text-gradient">ova</span>
                </span>
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  Campus OS
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">Camu & Outlook Sync Hub</p>
            </div>
          </motion.div>

          {/* Time Badge */}
          <div className="hidden md:flex items-center gap-1.5 text-xs font-mono text-[var(--text-secondary)] px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-subtle)]">
            <Clock className="w-3.5 h-3.5 text-teal-400" />
            <span>{time || "Loading..."}</span>
          </div>
        </div>

        {/* Status Indicators & Action Bar */}
        <div className="flex items-center gap-3">
          {/* Connector Pills */}
          <div className="hidden sm:flex items-center gap-2">
            {/* Camu Status Pill */}
            <div 
              onClick={onOpenSettings}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)]"
              title={camuAccount?.is_configured ? `Camu: Connected as ${camuAccount.username}` : "Camu: Unconfigured. Click to setup."}
            >
              <div className={`w-2 h-2 rounded-full ${camuAccount?.is_configured ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400 shadow-[0_0_8px_#fbbf24]"}`} />
              <span className="text-[var(--text-secondary)]">Camu</span>
              {camuAccount?.is_configured ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <span className="text-[10px] text-amber-300 bg-amber-500/20 px-1 rounded">Setup</span>
              )}
            </div>

            {/* Outlook Status Pill */}
            <div 
              onClick={onOpenSettings}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)]"
              title={outlookAccount?.is_configured ? `Outlook: Connected as ${outlookAccount.username}` : "Outlook: Unconfigured. Click to setup."}
            >
              <div className={`w-2 h-2 rounded-full ${outlookAccount?.is_configured ? "bg-amber-400 shadow-[0_0_8px_#22d3ee]" : "bg-amber-400 shadow-[0_0_8px_#fbbf24]"}`} />
              <span className="text-[var(--text-secondary)]">Outlook</span>
              {outlookAccount?.is_configured ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <span className="text-[10px] text-amber-300 bg-amber-500/20 px-1 rounded">Setup</span>
              )}
            </div>
          </div>

          {/* Demo Refresh Button */}
          <motion.button
            onClick={onRefreshDemo}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="btn-secondary !py-2 !px-2.5"
            title="Reload Sample Academic Hub"
          >
            <RefreshCw className="w-3.5 h-3.5 text-pink-400" />
          </motion.button>

          {/* Sync Button with Spinning Spring */}
          <motion.button
            onClick={onSync}
            disabled={isSyncing}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="btn-secondary !py-2 !px-3.5"
            title="Trigger sync from Camu & Outlook"
          >
            <motion.div
              animate={{ rotate: isSyncing ? 360 : 0 }}
              transition={{ repeat: isSyncing ? Infinity : 0, duration: 1, ease: "linear" }}
            >
              <RotateCw className="w-4 h-4 text-teal-400" />
            </motion.div>
            <span className="hidden sm:inline text-xs font-semibold">
              {isSyncing ? "Syncing..." : "Sync"}
            </span>
          </motion.button>

          {/* Credentials Vault Button */}
          <motion.button
            onClick={onOpenSettings}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="btn-primary !py-2 !px-4"
          >
            <KeyRound className="w-4 h-4" />
            <span className="text-xs font-semibold">Accounts</span>
          </motion.button>

        </div>
      </div>
    </header>
  );
};
