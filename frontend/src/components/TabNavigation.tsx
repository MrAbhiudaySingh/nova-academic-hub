import React from "react";
import { motion } from "motion/react";
import { 
  LayoutDashboard, 
  CalendarDays, 
  GraduationCap, 
  Mail, 
  ShieldCheck,
  Globe
} from "lucide-react";

export type TabType = "overview" | "timetable" | "attendance" | "emails" | "news" | "settings";

interface TabNavigationProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  urgentCount?: number;
  shortfallCount?: number;
}

export const TabNavigation: React.FC<TabNavigationProps> = ({
  activeTab,
  onChangeTab,
  urgentCount = 0,
  shortfallCount = 0,
}) => {
  const tabs = [
    { id: "overview" as TabType, label: "Command Center", icon: LayoutDashboard },
    { id: "timetable" as TabType, label: "Timetable", icon: CalendarDays },
    { 
      id: "attendance" as TabType, 
      label: "Attendance & Bunk Lab", 
      icon: GraduationCap,
      badge: shortfallCount > 0 ? `${shortfallCount} alert` : undefined,
      badgeColor: "bg-rose-500/20 text-rose-300 border-rose-500/30"
    },
    { 
      id: "emails" as TabType, 
      label: "Urgent Emails", 
      icon: Mail,
      badge: urgentCount > 0 ? `${urgentCount} urgent` : undefined,
      badgeColor: "bg-teal-500/20 text-teal-300 border-teal-500/30"
    },
    { 
      id: "news" as TabType, 
      label: "India News & AI", 
      icon: Globe,
      badge: "🇮🇳 Live",
      badgeColor: "bg-teal-500/20 text-teal-300 border-teal-500/30"
    },
    { id: "settings" as TabType, label: "Account Vault", icon: ShieldCheck },
  ];

  return (
    <div className="w-full flex items-center justify-center my-6 px-4">
      <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-[var(--surface-2)] backdrop-blur-xl border border-[var(--border-subtle)] shadow-2xl overflow-x-auto max-w-full">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-colors whitespace-nowrap cursor-pointer z-10 ${
                isActive ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeTabPill"
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-teal-600/90 to-amber-600/90 shadow-lg shadow-teal-500/25 border border-teal-400/30 -z-10"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                />
              )}
              
              <Icon className={`w-4 h-4 ${isActive ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`} />
              <span>{tab.label}</span>

              {tab.badge && (
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full border ${tab.badgeColor}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
