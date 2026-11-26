import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  ShieldCheck, 
  Lock, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle, 
  RotateCw, 
  Sparkles, 
  Server,
  Globe,
  Mail,
  Bot,
  ExternalLink,
  Trash2,
  Database
} from "lucide-react";
import { api } from "../api";
import type { AccountService } from "../api";

interface AccountVaultModuleProps {
  accounts: AccountService[];
  onRefreshAccounts: () => Promise<void>;
  onRefreshDemo: () => Promise<void>;
}

export const AccountVaultModule: React.FC<AccountVaultModuleProps> = ({
  accounts,
  onRefreshAccounts,
  onRefreshDemo,
}) => {
  // Camu Form State
  const camuAccount = accounts.find((a) => a.service_id === "camu");
  const [camuUsername, setCamuUsername] = useState<string>(camuAccount?.username || "");
  const [camuPassword, setCamuPassword] = useState<string>("");
  const [camuPortalUrl, setCamuPortalUrl] = useState<string>(
    camuAccount?.extra_params?.portal_url && !camuAccount.extra_params.portal_url.includes("mycamu.com")
      ? camuAccount.extra_params.portal_url
      : "https://www.mycamu.co.in/"
  );
  const [showCamuPass, setShowCamuPass] = useState<boolean>(false);
  const [testingCamu, setTestingCamu] = useState<boolean>(false);
  const [camuTestResult, setCamuTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savingCamu, setSavingCamu] = useState<boolean>(false);

  // Outlook Form State
  const outlookAccount = accounts.find((a) => a.service_id === "outlook");
  const [outlookEmail, setOutlookEmail] = useState<string>(outlookAccount?.username || "");
  const [outlookPassword, setOutlookPassword] = useState<string>("");
  const [outlookImapHost, setOutlookImapHost] = useState<string>(
    outlookAccount?.extra_params?.imap_host || "outlook.office365.com"
  );
  const [showOutlookPass, setShowOutlookPass] = useState<boolean>(false);
  const [testingOutlook, setTestingOutlook] = useState<boolean>(false);
  const [outlookTestResult, setOutlookTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savingOutlook, setSavingOutlook] = useState<boolean>(false);

  // Gmail Form State
  const gmailAccount = accounts.find((a) => a.service_id === "gmail");
  const [gmailEmail, setGmailEmail] = useState<string>(gmailAccount?.username || "");
  const [gmailPassword, setGmailPassword] = useState<string>("");
  const [showGmailPass, setShowGmailPass] = useState<boolean>(false);
  const [testingGmail, setTestingGmail] = useState<boolean>(false);
  const [gmailTestResult, setGmailTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savingGmail, setSavingGmail] = useState<boolean>(false);

  // AI API Keys State (OpenAI for ChatGPT Vision + Gemini)
  const [openaiKey, setOpenaiKey] = useState<string>("");
  const [geminiKey, setGeminiKey] = useState<string>("");
  const [aiKeysStatus, setAiKeysStatus] = useState<{
    gemini: { is_configured: boolean; masked_key: string };
    openai: { is_configured: boolean; masked_key: string };
  }>({
    gemini: { is_configured: false, masked_key: "" },
    openai: { is_configured: false, masked_key: "" }
  });
  const [savingOpenaiKey, setSavingOpenaiKey] = useState<boolean>(false);
  const [savingGeminiKey, setSavingGeminiKey] = useState<boolean>(false);
  const [aiKeyMessage, setAiKeyMessage] = useState<string | null>(null);

  // Clearing / Seeding State
  const [clearingData, setClearingData] = useState<boolean>(false);
  const [refreshingDemo, setRefreshingDemo] = useState<boolean>(false);
  const [dbMessage, setDbMessage] = useState<string | null>(null);

  // 1-Click Desktop Internal Browser State
  const [isDesktop, setIsDesktop] = useState<boolean>(api.isDesktop());
  const [loggingCamu, setLoggingCamu] = useState<boolean>(false);
  const [camuSignInMsg, setCamuSignInMsg] = useState<string | null>(null);
  const [loggingGoogle, setLoggingGoogle] = useState<boolean>(false);
  const [googleMsg, setGoogleMsg] = useState<string | null>(null);
  const [loggingMicrosoft, setLoggingMicrosoft] = useState<boolean>(false);
  const [msMsg, setMsMsg] = useState<string | null>(null);
  const [loggingChatGPT, setLoggingChatGPT] = useState<boolean>(false);
  const [chatgptMsg, setChatgptMsg] = useState<string | null>(null);

  const handleCamuSignIn = async () => {
    setLoggingCamu(true);
    setCamuSignInMsg(null);
    try {
      const res = await api.loginWithCamu(camuPortalUrl);
      if (res.success) {
        setCamuSignInMsg(res.message || "Camu session synced! Academic records updated.");
        await onRefreshAccounts();
      } else {
        setCamuSignInMsg(res.message || "Camu sign-in cancelled or failed.");
      }
    } catch (e: any) {
      setCamuSignInMsg("Error: " + e.message);
    } finally {
      setLoggingCamu(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoggingGoogle(true);
    setGoogleMsg(null);
    try {
      const res = await api.loginWithGoogle();
      if (res.success) {
        setGoogleMsg(res.message || "Google Account connected!");
        await onRefreshAccounts();
      } else {
        setGoogleMsg(res.message || "Sign-in cancelled or failed.");
      }
    } catch (e: any) {
      setGoogleMsg("Error: " + e.message);
    } finally {
      setLoggingGoogle(false);
    }
  };

  const handleMicrosoftSignIn = async () => {
    setLoggingMicrosoft(true);
    setMsMsg(null);
    try {
      const res = await api.loginWithMicrosoft(outlookEmail);
      if (res.success) {
        setMsMsg(res.message || "Microsoft Office 365 connected!");
        await onRefreshAccounts();
      } else {
        setMsMsg(res.message || "Sign-in cancelled or failed.");
      }
    } catch (e: any) {
      setMsMsg("Error: " + e.message);
    } finally {
      setLoggingMicrosoft(false);
    }
  };

  const handleChatGPTConnect = async () => {
    setLoggingChatGPT(true);
    setChatgptMsg(null);
    try {
      const res = await api.loginWithChatGPT();
      if (res.success) {
        setChatgptMsg(res.message || "Free Web ChatGPT connected!");
        await onRefreshAccounts();
      } else {
        setChatgptMsg(res.message || "Connection cancelled or failed.");
      }
    } catch (e: any) {
      setChatgptMsg("Error: " + e.message);
    } finally {
      setLoggingChatGPT(false);
    }
  };

  const loadAIStatus = async () => {
    try {
      const status = await api.getAllAIKeysStatus();
      setAiKeysStatus(status);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    setIsDesktop(api.isDesktop());
    loadAIStatus();
  }, []);

  const handleTestCamu = async () => {
    if (!camuUsername || !camuPassword) {
      setCamuTestResult({ success: false, message: "Please enter both username and password." });
      return;
    }
    setTestingCamu(true);
    setCamuTestResult(null);
    try {
      const res = await api.testAccount("camu", {
        username: camuUsername,
        password: camuPassword,
        extra_params: { portal_url: camuPortalUrl },
      });
      setCamuTestResult(res);
    } catch (e: any) {
      setCamuTestResult({ success: false, message: e.message || "Failed to reach backend." });
    } finally {
      setTestingCamu(false);
    }
  };

  const handleSaveCamu = async () => {
    if (!camuUsername || !camuPassword) {
      setCamuTestResult({ success: false, message: "Please enter username and password before saving." });
      return;
    }
    setSavingCamu(true);
    try {
      await api.saveAccount("camu", {
        username: camuUsername,
        password: camuPassword,
        extra_params: { portal_url: camuPortalUrl },
      });
      await onRefreshAccounts();
      setCamuTestResult({ success: true, message: "Camu credentials encrypted & saved in local vault." });
      setCamuPassword("");
    } catch (e: any) {
      setCamuTestResult({ success: false, message: e.message });
    } finally {
      setSavingCamu(false);
    }
  };

  const handleTestOutlook = async () => {
    if (!outlookEmail || !outlookPassword) {
      setOutlookTestResult({ success: false, message: "Please enter your Outlook email and password." });
      return;
    }
    setTestingOutlook(true);
    setOutlookTestResult(null);
    try {
      const res = await api.testAccount("outlook", {
        username: outlookEmail,
        password: outlookPassword,
        extra_params: { imap_host: outlookImapHost },
      });
      setOutlookTestResult(res);
    } catch (e: any) {
      setOutlookTestResult({ success: false, message: e.message || "Failed to reach backend." });
    } finally {
      setTestingOutlook(false);
    }
  };

  const handleSaveOutlook = async () => {
    if (!outlookEmail || !outlookPassword) {
      setOutlookTestResult({ success: false, message: "Please enter email and password before saving." });
      return;
    }
    setSavingOutlook(true);
    try {
      await api.saveAccount("outlook", {
        username: outlookEmail,
        password: outlookPassword,
        extra_params: { imap_host: outlookImapHost },
      });
      await onRefreshAccounts();
      setOutlookTestResult({ success: true, message: "Outlook credentials encrypted & saved in local vault." });
      setOutlookPassword("");
    } catch (e: any) {
      setOutlookTestResult({ success: false, message: e.message });
    } finally {
      setSavingOutlook(false);
    }
  };

  const handleTestGmail = async () => {
    if (!gmailEmail || !gmailPassword) {
      setGmailTestResult({ success: false, message: "Please enter your Gmail address and App Password." });
      return;
    }
    setTestingGmail(true);
    setGmailTestResult(null);
    try {
      const res = await api.testAccount("gmail", {
        username: gmailEmail,
        password: gmailPassword,
      });
      setGmailTestResult(res);
    } catch (e: any) {
      setGmailTestResult({ success: false, message: e.message || "Failed to reach backend." });
    } finally {
      setTestingGmail(false);
    }
  };

  const handleSaveGmail = async () => {
    if (!gmailEmail || !gmailPassword) {
      setGmailTestResult({ success: false, message: "Please enter email and password before saving." });
      return;
    }
    setSavingGmail(true);
    try {
      await api.saveAccount("gmail", {
        username: gmailEmail,
        password: gmailPassword,
      });
      await onRefreshAccounts();
      setGmailTestResult({ success: true, message: "Gmail credentials encrypted & saved in local vault." });
      setGmailPassword("");
    } catch (e: any) {
      setGmailTestResult({ success: false, message: e.message });
    } finally {
      setSavingGmail(false);
    }
  };

  const handleSaveOpenaiKey = async () => {
    if (!openaiKey.trim()) {
      setAiKeyMessage("Please enter an OpenAI API key (starts with sk-).");
      return;
    }
    setSavingOpenaiKey(true);
    try {
      await api.saveAIKey(openaiKey.trim(), "openai");
      await loadAIStatus();
      setOpenaiKey("");
      setAiKeyMessage("OpenAI API Key (ChatGPT Vision & Reasoning) saved securely in vault.");
    } catch (e: any) {
      setAiKeyMessage("Failed to save OpenAI key: " + e.message);
    } finally {
      setSavingOpenaiKey(false);
    }
  };

  const handleSaveGeminiKey = async () => {
    if (!geminiKey.trim()) {
      setAiKeyMessage("Please enter a Google Gemini API key (starts with AIzaSy).");
      return;
    }
    setSavingGeminiKey(true);
    try {
      await api.saveAIKey(geminiKey.trim(), "gemini");
      await loadAIStatus();
      setGeminiKey("");
      setAiKeyMessage("Gemini API Key saved securely in vault.");
    } catch (e: any) {
      setAiKeyMessage("Failed to save Gemini key: " + e.message);
    } finally {
      setSavingGeminiKey(false);
    }
  };

  const [testingChatGpt, setTestingChatGpt] = useState<boolean>(false);
  const [chatGptResult, setChatGptResult] = useState<{ response: string; engine: string } | null>(null);

  const handleTestChatGpt = async () => {
    setTestingChatGpt(true);
    setChatGptResult(null);
    try {
      const res = await api.askAI("Give me a brief academic readiness check for my current student profile.");
      setChatGptResult(res);
    } catch (e: any) {
      setChatGptResult({ 
        response: "Error reaching AI: " + (e.message || "Ensure backend is running."), 
        engine: "Local Fallback" 
      });
    } finally {
      setTestingChatGpt(false);
    }
  };

  const handleClearAllData = async () => {
    if (!window.confirm("Are you sure you want to clear all data? This will empty all timetable classes, attendance records, emails, to-dos, and logs so your hub is 100% clean.")) {
      return;
    }
    setClearingData(true);
    setDbMessage(null);
    try {
      await api.clearData();
      await onRefreshAccounts();
      setDbMessage("All academic hub databases wiped clean. Ready for authentic student use.");
    } catch (e: any) {
      setDbMessage("Error wiping database: " + e.message);
    } finally {
      setClearingData(false);
    }
  };

  const handleDemoReset = async () => {
    if (!window.confirm("Load sample academic records (demo timetable, attendance, emails)?")) {
      return;
    }
    setRefreshingDemo(true);
    setDbMessage(null);
    try {
      await onRefreshDemo();
      setDbMessage("Sample academic datasets loaded.");
    } catch (e: any) {
      setDbMessage("Error seeding demo: " + e.message);
    } finally {
      setRefreshingDemo(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 pb-16"
    >
      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-teal-400" />
          <span>Local Credential Vault & Service Connectors</span>
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          Manage your login credentials for Camu, Outlook, Gmail, and AI Acceleration.
        </p>
      </div>

      {/* Security Guarantee Banner */}
      <div className="p-5 rounded-2xl bg-teal-950/30 border border-teal-500/30 flex items-start gap-4">
        <div className="p-2.5 rounded-xl bg-teal-600/20 text-teal-300 border border-teal-500/30 flex-shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-[var(--text-primary)]">
            100% Local Encrypted Vault (Fernet AES-256)
          </h4>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            All passwords, tokens, and API keys are stored solely on your machine inside <code className="text-teal-300 font-mono">backend/data/hub.db</code>. No remote cloud or server has access to your credentials.
          </p>
        </div>
      </div>

      {/* Desktop App Mode & Internal Browser Status Banner */}
      {isDesktop ? (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-teal-950/40 via-slate-900/60 to-blue-950/40 border border-teal-500/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center border border-teal-500/40">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">Desktop App Mode Active</h4>
              <p className="text-[11px] text-[var(--text-secondary)]">Internal secure browser available for 1-click Google, Microsoft &amp; ChatGPT logins.</p>
            </div>
          </div>
          <span className="badge badge-safe text-[10px]">Internal Browser Ready</span>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-slate-900/40 border border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-800 text-slate-400 flex items-center justify-center">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">Desktop Internal Browser Ready</h4>
              <p className="text-[11px] text-[var(--text-secondary)]">For 1-click Google &amp; Microsoft SSO popup windows, launch as app via <code className="text-teal-400">Launch_Nova_App.bat</code> or <code className="text-teal-400">npm run app</code>.</p>
            </div>
          </div>
        </div>
      )}

      {/* Service Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* CARD 1: CAMU PORTAL */}
        <div className="glass-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-[var(--text-primary)] font-black text-base shadow-lg shadow-emerald-500/20">
                C
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Camu Portal</h3>
                <span className="text-xs text-[var(--text-secondary)]">Timetable & Attendance ERP</span>
              </div>
            </div>

            <span className={`badge ${camuAccount?.is_configured ? "badge-safe" : "badge-warning"}`}>
              {camuAccount?.is_configured ? "Configured" : "Unconfigured"}
            </span>
          </div>

          <div className="space-y-4">
            {/* 1-Click Camu Sign-In Button (Internal Browser) */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-900/30 to-slate-900/50 border border-emerald-500/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>1-Click Camu Sign-In (Recommended)</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/20">
                  Auto-Sync
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Opens the Camu login window inside the app. Sign in with your student credentials, and Nova will capture your session token, timetable, and attendance automatically!
              </p>
              <button
                type="button"
                onClick={handleCamuSignIn}
                disabled={loggingCamu}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 active:scale-95 disabled:opacity-50"
              >
                {loggingCamu ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Signing in via Camu Browser...</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Camu Login Window & Connect</span>
                  </>
                )}
              </button>
              {camuSignInMsg && (
                <div className={`text-[11px] p-2 rounded-lg ${camuSignInMsg.includes("synced") || camuSignInMsg.includes("connected") || camuSignInMsg.includes("success") ? "bg-emerald-950/40 text-emerald-300 border border-emerald-500/20" : "bg-amber-950/40 text-amber-300 border border-amber-500/20"}`}>
                  {camuSignInMsg}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 py-1">
              <div className="h-[1px] flex-1 bg-[var(--border-subtle)]" />
              <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
                Or enter credentials manually
              </span>
              <div className="h-[1px] flex-1 bg-[var(--border-subtle)]" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Portal URL (Instance)
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={camuPortalUrl}
                  onChange={(e) => setCamuPortalUrl(e.target.value)}
                  placeholder="https://www.mycamu.co.in/"
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] font-mono outline-none"
                />
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="text-[10px] text-[var(--text-muted)] font-medium">Presets:</span>
                <button
                  type="button"
                  onClick={() => setCamuPortalUrl("https://www.mycamu.co.in/")}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-all ${
                    camuPortalUrl.includes("mycamu.co.in")
                      ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-300 font-bold"
                      : "border-[var(--border-subtle)] bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  🇮🇳 India (.co.in - Recommended)
                </button>
                <button
                  type="button"
                  onClick={() => setCamuPortalUrl("https://www.camudigitalcampus.com/")}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-all ${
                    camuPortalUrl.includes("camudigitalcampus.com")
                      ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-300 font-bold"
                      : "border-[var(--border-subtle)] bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  🏫 Camu Digital Campus
                </button>
                <button
                  type="button"
                  onClick={() => setCamuPortalUrl("https://www.mycamu.com/")}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-all ${
                    camuPortalUrl.includes("mycamu.com") && !camuPortalUrl.includes(".co.in")
                      ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-300 font-bold"
                      : "border-[var(--border-subtle)] bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  🌐 Global (.com)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Camu Username / Student ID
              </label>
              <input
                type="text"
                value={camuUsername}
                onChange={(e) => setCamuUsername(e.target.value)}
                placeholder="e.g. 21BCSE012 or student@college.edu"
                className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Camu Password
              </label>
              <div className="relative">
                <input
                  type={showCamuPass ? "text" : "password"}
                  value={camuPassword}
                  onChange={(e) => setCamuPassword(e.target.value)}
                  placeholder={camuAccount?.is_configured ? "•••••••••••• (Leave blank to keep saved)" : "Enter your password"}
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-3 pr-9 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCamuPass(!showCamuPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showCamuPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {camuTestResult && (
              <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                camuTestResult.success 
                  ? "bg-emerald-950/30 text-emerald-300 border-emerald-500/30"
                  : "bg-rose-950/30 text-rose-300 border-rose-500/30"
              }`}>
                {camuTestResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                )}
                <span>{camuTestResult.message}</span>
              </div>
            )}

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={handleTestCamu}
                disabled={testingCamu}
                className="btn-secondary !py-2 text-xs flex-1 justify-center"
              >
                {testingCamu ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <span>Test Connection</span>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveCamu}
                disabled={savingCamu}
                className="btn-primary !py-2 text-xs flex-1 justify-center"
              >
                {savingCamu ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save to Vault</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* CARD 2: OUTLOOK / OFFICE 365 */}
        <div className="glass-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-teal-700 flex items-center justify-center text-[var(--text-primary)] font-black text-base shadow-lg shadow-blue-500/20">
                O
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Outlook / Microsoft</h3>
                <span className="text-xs text-[var(--text-secondary)]">Personal Outlook (@outlook.com) & Office 365</span>
              </div>
            </div>

            <span className={`badge ${outlookAccount?.is_configured ? "badge-safe" : "badge-warning"}`}>
              {outlookAccount?.is_configured ? "Connected" : "Not Connected"}
            </span>
          </div>

          <div className="space-y-4">
            {/* 1-Click Microsoft Login Button (Internal Browser) */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-blue-900/30 to-slate-900/50 border border-blue-500/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 21 21">
                    <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
                    <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
                    <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
                    <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
                  </svg>
                  <span>1-Click Microsoft Sign-In</span>
                </span>
                {outlookAccount?.is_configured && (
                  <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    Active Session
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Connects <strong>Personal Outlook</strong> (@outlook.com, @hotmail.com, @live.com) or <strong>University Office 365</strong> via our secure internal browser. Upon signing into your inbox, recent emails and academic alerts will sync immediately.
              </p>
              <button
                type="button"
                onClick={handleMicrosoftSignIn}
                disabled={loggingMicrosoft}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-lg shadow-blue-600/20 active:scale-95 cursor-pointer"
              >
                {loggingMicrosoft ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Signing in via Secure Browser...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 21 21">
                      <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
                      <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
                      <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
                      <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
                    </svg>
                    <span>Sign in with Microsoft (Outlook / O365)</span>
                  </>
                )}
              </button>
              {msMsg && (
                <p className="text-[11px] text-teal-300 font-medium">{msMsg}</p>
              )}
            </div>

            <details className="group pt-1">
              <summary className="text-xs font-semibold text-[var(--text-secondary)] cursor-pointer hover:text-teal-300 flex items-center gap-1">
                <span>Manual IMAP settings (Legacy / App Passwords)</span>
              </summary>
              <div className="space-y-4 pt-3">
                <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/30 text-[11px] text-amber-300 leading-relaxed">
                  ℹ️ <strong>Microsoft Notice:</strong> Basic username/password authentication has been deprecated by Microsoft. If your account does not support an App Password, please use the <strong>1-Click Microsoft Sign-In</strong> button above.
                </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                IMAP Host (Default: outlook.office365.com)
              </label>
              <div className="relative">
                <Server className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={outlookImapHost}
                  onChange={(e) => setOutlookImapHost(e.target.value)}
                  placeholder="outlook.office365.com"
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] font-mono outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Student Outlook Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={outlookEmail}
                  onChange={(e) => setOutlookEmail(e.target.value)}
                  placeholder="name@university.edu or student@outlook.com"
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Outlook Password / App Password
              </label>
              <div className="relative">
                <input
                  type={showOutlookPass ? "text" : "password"}
                  value={outlookPassword}
                  onChange={(e) => setOutlookPassword(e.target.value)}
                  placeholder={outlookAccount?.is_configured ? "•••••••••••• (Leave blank to keep saved)" : "Enter password or App Password"}
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-3 pr-9 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowOutlookPass(!showOutlookPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showOutlookPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {outlookTestResult && (
              <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                outlookTestResult.success 
                  ? "bg-emerald-950/30 text-emerald-300 border-emerald-500/30"
                  : "bg-rose-950/30 text-rose-300 border-rose-500/30"
              }`}>
                {outlookTestResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                )}
                <span>{outlookTestResult.message}</span>
              </div>
            )}

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={handleTestOutlook}
                disabled={testingOutlook}
                className="btn-secondary !py-2 text-xs flex-1 justify-center"
              >
                {testingOutlook ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <span>Test Connection</span>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveOutlook}
                disabled={savingOutlook}
                className="btn-primary !py-2 text-xs flex-1 justify-center"
              >
                {savingOutlook ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save to Vault</span>
                )}
              </button>
            </div>
            </div>
            </details>
          </div>
        </div>

        {/* CARD 3: GMAIL / GOOGLE WORKSPACE */}
        <div className="glass-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-amber-600 flex items-center justify-center text-[var(--text-primary)] font-black text-base shadow-lg shadow-red-500/20">
                G
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Gmail / Google Account</h3>
                <span className="text-xs text-[var(--text-secondary)]">Personal & College Google Mail</span>
              </div>
            </div>

            <span className={`badge ${gmailAccount?.is_configured ? "badge-safe" : "badge-warning"}`}>
              {gmailAccount?.is_configured ? "Configured" : "Unconfigured"}
            </span>
          </div>

          <div className="space-y-4">
            {/* 1-Click Google Sign-In Button (Internal Browser) */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-red-900/30 to-slate-900/50 border border-red-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                  <span>1-Click Google Sign-In</span>
                </span>
                {gmailAccount?.is_configured && (
                  <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded">
                    Active
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Opens an internal browser to authenticate your Gmail account directly without requiring manual IMAP setup.
              </p>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loggingGoogle}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold transition-all shadow-lg shadow-white/10 active:scale-95"
              >
                {loggingGoogle ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin text-slate-900" />
                    <span>Signing in via Internal Browser...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>Sign in with Google</span>
                  </>
                )}
              </button>
              {googleMsg && (
                <p className="text-[11px] text-teal-300 font-medium">{googleMsg}</p>
              )}
            </div>

            <details className="group pt-1">
              <summary className="text-xs font-semibold text-[var(--text-secondary)] cursor-pointer hover:text-teal-300 flex items-center gap-1">
                <span>Or configure manual 16-character App Password</span>
              </summary>
              <div className="space-y-4 pt-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Gmail Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={gmailEmail}
                  onChange={(e) => setGmailEmail(e.target.value)}
                  placeholder="your.email@gmail.com"
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Gmail 16-Character App Password
                </label>
                <a
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-teal-400 hover:text-teal-300 underline"
                >
                  Generate App Password
                </a>
              </div>
              <div className="relative">
                <input
                  type={showGmailPass ? "text" : "password"}
                  value={gmailPassword}
                  onChange={(e) => setGmailPassword(e.target.value)}
                  placeholder={gmailAccount?.is_configured ? "•••••••••••• (Leave blank to keep saved)" : "Enter 16-character App Password"}
                  className="w-full bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-3 pr-9 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] font-mono outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowGmailPass(!showGmailPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showGmailPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {gmailTestResult && (
              <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                gmailTestResult.success 
                  ? "bg-emerald-950/30 text-emerald-300 border-emerald-500/30"
                  : "bg-rose-950/30 text-rose-300 border-rose-500/30"
              }`}>
                {gmailTestResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                )}
                <span>{gmailTestResult.message}</span>
              </div>
            )}

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={handleTestGmail}
                disabled={testingGmail}
                className="btn-secondary !py-2 text-xs flex-1 justify-center"
              >
                {testingGmail ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <span>Test Connection</span>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveGmail}
                disabled={savingGmail}
                className="btn-primary !py-2 text-xs flex-1 justify-center"
              >
                {savingGmail ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save to Vault</span>
                )}
              </button>
            </div>
            </div>
            </details>
          </div>
        </div>

        {/* CARD 4: AI BRAIN & CHATGPT VISION ENGINE */}
        <div className="glass-card p-6 sm:p-8 space-y-6 border-teal-500/30 bg-gradient-to-br from-emerald-950/20 via-slate-900/70 to-teal-950/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-teal-600 flex items-center justify-center text-[var(--text-primary)] font-black text-base shadow-lg shadow-emerald-500/20">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">AI Assistant & Vision Engines</h3>
                <span className="text-xs text-[var(--text-secondary)]">ChatGPT Vision (Timetable OCR) & Reasoning</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`badge text-[10px] ${aiKeysStatus.openai.is_configured ? "badge-safe" : "badge-neutral"}`}>
                {aiKeysStatus.openai.is_configured ? "OpenAI Configured" : "OpenAI Optional"}
              </span>
              <span className={`badge text-[10px] ${aiKeysStatus.gemini.is_configured ? "badge-safe" : "badge-neutral"}`}>
                {aiKeysStatus.gemini.is_configured ? "Gemini Configured" : "Gemini Optional"}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* 1-Click Free Web ChatGPT via Google */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 to-slate-900/60 border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Bot className="w-4 h-4 text-emerald-400" />
                  <span>1-Click Free Web ChatGPT Connection</span>
                </span>
                {accounts.find(a => a.service_id === "chatgpt_web")?.is_configured && (
                  <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded">
                    Active Session
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Launches an internal browser to log into chatgpt.com via Google, Microsoft, or Email. Nova captures your session automatically.
              </p>
              <button
                type="button"
                onClick={handleChatGPTConnect}
                disabled={loggingChatGPT}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-600/20 active:scale-95 cursor-pointer"
              >
                {loggingChatGPT ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Connecting via Secure Browser...</span>
                  </>
                ) : (
                  <>
                    <Bot className="w-4 h-4" />
                    <span>Connect Free Web ChatGPT (Google, Microsoft, or Email)</span>
                  </>
                )}
              </button>
              {chatgptMsg && (
                <p className="text-[11px] text-teal-300 font-medium">{chatgptMsg}</p>
              )}
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Configure your API keys for <strong className="text-teal-300">ChatGPT Vision Timetable Scanning</strong> and intelligent academic assistance. Keys are encrypted and stored locally in your SQLite database.
            </p>

            {/* OpenAI API Key Section (Primary for ChatGPT Vision) */}
            <div className="p-4 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>OpenAI API Key (ChatGPT Vision & GPT-4o-mini)</span>
                </label>
                {aiKeysStatus.openai.is_configured && (
                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 px-2 py-0.5 rounded">
                    Active: {aiKeysStatus.openai.masked_key}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder={aiKeysStatus.openai.is_configured ? "Enter new sk-... to replace" : "sk-proj-..."}
                  className="input-field flex-1 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleSaveOpenaiKey}
                  disabled={savingOpenaiKey}
                  className="btn-primary !py-2 !px-4 text-xs whitespace-nowrap"
                >
                  {savingOpenaiKey ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : "Save Key"}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Used to parse timetable images, screenshots, and syllabi via ChatGPT Vision.
              </p>
            </div>

            {/* Gemini API Key Section (Fallback / Alternative) */}
            <div className="p-4 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                  <span>Google Gemini API Key (Gemini Flash Vision)</span>
                </label>
                {aiKeysStatus.gemini.is_configured && (
                  <span className="text-[10px] text-teal-400 font-mono bg-teal-500/10 px-2 py-0.5 rounded">
                    Active: {aiKeysStatus.gemini.masked_key}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder={aiKeysStatus.gemini.is_configured ? "Enter new AIzaSy... to replace" : "AIzaSy..."}
                  className="input-field flex-1 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleSaveGeminiKey}
                  disabled={savingGeminiKey}
                  className="btn-secondary !py-2 !px-4 text-xs whitespace-nowrap"
                >
                  {savingGeminiKey ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : "Save Key"}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                <span>Used for high-speed timetable image scanning and copilot answers.</span>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-teal-400 hover:text-teal-300 underline font-medium"
                >
                  Get Free Key (No Card Required) →
                </a>
              </p>
            </div>

            {aiKeyMessage && (
              <div className="p-3 rounded-xl bg-teal-950/40 border border-teal-500/30 text-xs text-teal-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 flex-shrink-0" />
                <span>{aiKeyMessage}</span>
              </div>
            )}

            {/* Test Connection Results */}
            {chatGptResult && (
              <div className="p-3.5 rounded-xl border text-xs bg-emerald-950/40 text-emerald-200 border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>AI Engine Test Succeeded:</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-mono">
                    {chatGptResult.engine}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] bg-[var(--surface-sunken)] p-2.5 rounded-lg border border-emerald-500/20 whitespace-pre-wrap leading-relaxed">
                  {chatGptResult.response}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleTestChatGpt}
                disabled={testingChatGpt}
                className="btn-primary !py-2.5 text-xs flex-1 justify-center bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-none shadow-lg shadow-emerald-600/25"
              >
                {testingChatGpt ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Testing AI Engine...</span>
                  </>
                ) : (
                  <>
                    <Bot className="w-3.5 h-3.5" />
                    <span>Test AI Assistant Readiness</span>
                  </>
                )}
              </button>

              <a
                href="https://platform.openai.com/api-keys"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary !py-2.5 text-xs justify-center flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span>Get OpenAI Key</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

      </div>

      {/* Database Management & Hub Storage Section */}
      <div className="p-6 rounded-2xl glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[var(--border-subtle)] bg-[var(--surface-sunken)]/50">
        <div>
          <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-400" />
            <span>Database & Storage Management</span>
          </h4>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Reset or wipe your local hub database. Ready for authentic student use with zero pre-loaded demo records.
          </p>
          {dbMessage && (
            <p className="text-xs text-teal-300 mt-2 font-medium">{dbMessage}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleClearAllData}
            disabled={clearingData}
            className="btn-danger !py-2 !px-4 text-xs whitespace-nowrap flex items-center gap-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl"
            title="Wipe all database records (classes, attendance, todos, emails) clean"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{clearingData ? "Wiping..." : "Wipe Hub Database"}</span>
          </button>

          <button
            onClick={handleDemoReset}
            disabled={refreshingDemo}
            className="btn-secondary !py-2 !px-3 text-xs whitespace-nowrap text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            title="Optionally load sample records for testing"
          >
            <RotateCw className={`w-3.5 h-3.5 ${refreshingDemo ? "animate-spin" : ""}`} />
            <span>Load Demo Data</span>
          </button>
        </div>
      </div>

    </motion.div>
  );
};
