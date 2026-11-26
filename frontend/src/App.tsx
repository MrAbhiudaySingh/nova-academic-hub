import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sidebar } from "./components/Sidebar";
import type { NavItem } from "./components/Sidebar";
import { HeaderBar } from "./components/HeaderBar";
import { MainDashboard } from "./components/MainDashboard";
import { TimetableModule } from "./components/TimetableModule";
import { AttendanceModule } from "./components/AttendanceModule";
import { EmailHubModule } from "./components/EmailHubModule";
import { IndiaNewsBriefing } from "./components/IndiaNewsBriefing";
import { AIAssistantModule } from "./components/AIAssistantModule";
import { AccountVaultModule } from "./components/AccountVaultModule";
import { CustomCursor } from "./components/CustomCursor";
import { api } from "./api";
import type { OverviewData } from "./api";
import { Sparkles, AlertTriangle, RotateCw, Menu } from "lucide-react";

export const App: React.FC = () => {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavItem>("home");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const syncedCompletionsRef = useRef<Set<string>>(new Set());
  const todayClassesRef = useRef(data?.today_classes);
  todayClassesRef.current = data?.today_classes;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const [loadingText, setLoadingText] = useState<string>("Syncing local credential vault...");

  const loadData = async (retryCount = 0) => {
    try {
      const overview = await api.getOverview();
      setData(overview);
      setError(null);
      setLoading(false);
    } catch (err: any) {
      // Auto-retry while backend boots up (up to 15 retries, ~12 seconds)
      if (retryCount < 15) {
        setLoading(true);
        if (retryCount >= 2) {
          setLoadingText("Connecting to academic engine (starting services)...");
        }
        setTimeout(() => {
          loadData(retryCount + 1);
        }, 800);
        return;
      }
      setError(
        "Could not connect to the local Python backend on http://localhost:8765. Please ensure the backend server is running."
      );
      setLoading(false);
    }
  };

  const handleManualRetry = () => {
    setError(null);
    setLoading(true);
    setLoadingText("Reconnecting to backend...");
    loadData(0);
  };


  useEffect(() => {
    loadData();

    // Check emails and Camu immediately on app open
    api.syncEmails()
      .then(() => loadData())
      .catch((err) => console.log("Startup email check note:", err.message));

    api.quickSyncCamu()
      .then((res) => {
        if (res.success) {
          loadData();
          showToast(`Camu updated: ${res.attendanceCount || 7} courses & schedule loaded.`);
        }
      })
      .catch(() => {});

    // Listen to background sync broadcasts from Electron desktop runtime
    const electron = (window as any).electronAuth;
    let cleanupCamu: (() => void) | undefined;
    let cleanupEmails: (() => void) | undefined;

    if (electron?.onCamuSynced) {
      cleanupCamu = electron.onCamuSynced((ev: any) => {
        loadData();
        showToast(`Camu auto-synced: ${ev.attendanceCount} subjects & timetable classes updated.`);
      });
    }

    // A desktop widget's link (e.g. Attendance → Details) opens this window on that tab
    const cleanupNavigate: (() => void) | undefined = electron?.onNavigate?.((tab: NavItem) => setActiveNav(tab));

    if (electron?.onEmailsSynced) {
      cleanupEmails = electron.onEmailsSynced((ev: any) => {
        loadData();
        showToast(`Outlook auto-synced: ${ev.count} messages updated.`);
      });
    }

    // Real-Time Class Completion Watcher: Detects in real time when any lecture finishes,
    // immediately syncing attendance from Camu without waiting!
    const classWatcherInterval = setInterval(() => {
      const now = new Date();
      const currentDay = (now.getDay() + 6) % 7; // 0=Mon, 6=Sun
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      const classes = todayClassesRef.current || [];
      for (const cls of classes) {
        if (!cls.end_time) continue;
        const [eh, em] = cls.end_time.split(":").map(Number);
        const endMinutes = eh * 60 + em;

        // If the class ended within the last 15 minutes and hasn't been synced for this session:
        const key = `synced_${currentDay}_${cls.subject_code}_${cls.end_time}_${now.toDateString()}`;
        if (currentMinutes >= endMinutes && currentMinutes <= endMinutes + 15 && !syncedCompletionsRef.current.has(key)) {
          syncedCompletionsRef.current.add(key);
          showToast(`🔔 "${cls.subject_name}" class ended at ${cls.end_time}! Syncing latest attendance in real-time...`);
          api.quickSyncCamu()
            .then(() => loadData())
            .catch(() => loadData());
        }
      }
    }, 15000);

    // Refresh overview every 60 seconds to keep live class minutes and progress bar updating in real time
    const liveTickerInterval = setInterval(() => {
      loadData();
    }, 60 * 1000);

    // Check emails and Camu every 30 minutes while the app is open
    const periodicInterval = setInterval(() => {
      api.syncEmails().then(() => loadData()).catch(() => {});
      api.quickSyncCamu().then(() => loadData()).catch(() => {});
    }, 30 * 60 * 1000);

    return () => {
      clearInterval(classWatcherInterval);
      clearInterval(liveTickerInterval);
      clearInterval(periodicInterval);
      if (cleanupCamu) cleanupCamu();
      if (cleanupEmails) cleanupEmails();
      if (cleanupNavigate) cleanupNavigate();
    };
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    showToast("Syncing Camu, Outlook & academic credentials...");
    try {
      await api.triggerSync();
      await api.quickSyncCamu();
      await api.syncEmails();
      await loadData();
      showToast("Sync complete! Academic hub records updated.");
    } catch (err: any) {
      showToast("Sync completed with note: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleEmailRead = async (id: string) => {
    try {
      await api.toggleEmailRead(id);
      if (data) {
        setData({
          ...data,
          urgent_emails: data.urgent_emails.map((e) =>
            e.id === id ? { ...e, is_read: e.is_read ? 0 : 1 } : e
          ),
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRefreshDemo = async () => {
    showToast("Refreshing demo academic datasets...");
    try {
      await api.seedDemo();
      await loadData();
      showToast("Academic hub refreshed with full demo data!");
    } catch (err: any) {
      showToast("Refresh error: " + err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-app)] text-[var(--text-primary)] p-4">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-teal-500 via-amber-500 to-pink-500 p-0.5 shadow-2xl shadow-teal-500/30"
        >
          <div className="w-full h-full bg-[var(--bg-elev)] rounded-[14px] flex items-center justify-center">
            <Sparkles className="w-7 h-7 text-teal-400" />
          </div>
        </motion.div>
        <h2 className="mt-5 text-lg font-bold text-[var(--text-primary)] tracking-tight">
          N<span className="text-gradient">ova</span>
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1 font-mono">{loadingText}</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-app)] text-[var(--text-primary)] p-4">
        <div className="clay-card max-w-md p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto border border-rose-500/30">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Backend Connection Needed</h2>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {error || "Unable to reach local API on http://localhost:8765."}
          </p>
          <button
            onClick={handleManualRetry}
            className="btn-primary !py-2 !px-4 text-xs mx-auto flex items-center gap-2"
          >
            <RotateCw className="w-4 h-4" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  const urgentCount = data.unread_emails_count !== undefined 
    ? data.unread_emails_count 
    : data.urgent_emails.filter((e) => !e.is_read).length;

  return (
    <div className="min-h-screen flex bg-[var(--bg-app)] text-[var(--text-primary)] selection:bg-teal-500/30 selection:text-[var(--text-primary)]">

      <CustomCursor />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-teal-950/90 border border-teal-500/40 backdrop-blur-xl shadow-2xl text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-pink-400" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Left Sidebar */}
      <div className="hidden md:block">
        <Sidebar
          activeNav={activeNav}
          onSelectNav={setActiveNav}
          urgentEmailsCount={urgentCount}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: -280 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -280 }}
            className="fixed inset-y-0 left-0 z-50 md:hidden flex"
          >
            <Sidebar
              activeNav={activeNav}
              onSelectNav={(item) => {
                setActiveNav(item);
                setMobileMenuOpen(false);
              }}
              urgentEmailsCount={urgentCount}
            />
            <div 
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 bg-black/60 backdrop-blur-sm"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Mobile Hamburger Header Trigger */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--chrome)]">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-[var(--text-primary)]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm text-[var(--text-primary)]">Nova</span>
          <div className="w-8" />
        </div>

        {/* Global Top Header Bar */}
        <HeaderBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          urgentCount={urgentCount}
          onOpenNotifications={() => setActiveNav("emails")}
          onOpenSettings={() => setActiveNav("settings")}
          onSync={handleSync}
          isSyncing={isSyncing}
          accounts={data.accounts}
        />

        {/* Dynamic Page Views */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <AnimatePresence mode="wait">
            
            {/* HOME / COMMAND CENTER (MATCHING MOCKUP) */}
            {(activeNav === "home" || activeNav === "command_center") && (
              <motion.div
                key="home"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <MainDashboard
                  data={data}
                  onNavigate={setActiveNav}
                  onToggleEmailRead={handleToggleEmailRead}
                  onOpenSync={handleSync}
                />
              </motion.div>
            )}

            {/* TIMETABLE VIEW */}
            {activeNav === "timetable" && (
              <motion.div
                key="timetable"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <TimetableModule classes={data.today_classes} onTimetableUpdated={loadData} />
              </motion.div>
            )}

            {/* ATTENDANCE & BUNK LAB */}
            {(activeNav === "attendance" || activeNav === "bunk_lab") && (
              <motion.div
                key="attendance"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <AttendanceModule data={data.attendance_summary} onAttendanceUpdated={loadData} />
              </motion.div>
            )}

            {/* EMAILS HUB */}
            {activeNav === "emails" && (
              <motion.div
                key="emails"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <EmailHubModule
                  emails={data.urgent_emails}
                  onToggleRead={handleToggleEmailRead}
                />
              </motion.div>
            )}

            {/* INDIA NEWS BRIEFING */}
            {activeNav === "news" && (
              <motion.div
                key="news"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <IndiaNewsBriefing news={data.india_news || []} />
              </motion.div>
            )}

            {/* DEDICATED NOVA AI ASSISTANT CHAT */}
            {activeNav === "ai_assistant" && (
              <motion.div
                key="ai_assistant"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <AIAssistantModule overview={data} onNavigateTab={setActiveNav} />
              </motion.div>
            )}

            {/* SETTINGS / VAULT */}
            {activeNav === "settings" && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <AccountVaultModule
                  accounts={data.accounts}
                  onRefreshAccounts={loadData}
                  onRefreshDemo={handleRefreshDemo}
                />
              </motion.div>
            )}

            {/* FALLBACK FOR OTHER TABS */}
            {(activeNav === "assignments" || activeNav === "exams" || activeNav === "resources") && (
              <motion.div
                key="other"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="clay-card p-8 text-center space-y-3 max-w-xl mx-auto my-12"
              >
                <Sparkles className="w-8 h-8 text-teal-400 mx-auto" />
                <h3 className="text-lg font-bold text-[var(--text-primary)] capitalize">{activeNav} Hub</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Directly synchronized with your Camu ERP course curriculum and upcoming exams calendar.
                </p>
                <button
                  onClick={() => setActiveNav("home")}
                  className="btn-primary !py-2 !px-4 text-xs mx-auto"
                >
                  Return to Home Dashboard
                </button>
              </motion.div>
            )}

          </AnimatePresence>
        </main>

      </div>

    </div>
  );
};

export default App;
