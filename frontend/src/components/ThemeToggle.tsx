import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Sun, Moon } from "lucide-react";

type Mode = "light" | "dark";

const getInitial = (): Mode => {
  try {
    const stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* ignore */
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
};

export const ThemeToggle: React.FC = () => {
  const [mode, setMode] = useState<Mode>(getInitial);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    try {
      localStorage.setItem("theme", mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  return (
    <button
      onClick={() => setMode((m) => (m === "dark" ? "light" : "dark"))}
      className="relative p-2.5 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer overflow-hidden"
      title={mode === "dark" ? "Switch to light" : "Switch to dark"}
      aria-label="Toggle color theme"
    >
      <motion.span
        key={mode}
        initial={{ y: 14, opacity: 0, rotate: -30 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 24 }}
        className="block"
      >
        {mode === "dark" ? (
          <Moon className="w-4 h-4 text-teal-400" />
        ) : (
          <Sun className="w-4 h-4 text-amber-500" />
        )}
      </motion.span>
    </button>
  );
};

export default ThemeToggle;
