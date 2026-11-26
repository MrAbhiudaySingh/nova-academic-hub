import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Sparkles, 
  ShieldCheck, 
  Mail, 
  Lock, 
  Server, 
  Bot, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  RotateCw, 
  Upload, 
  X,
  FileText
} from "lucide-react";
import { api } from "../api";
import type { AccountService } from "../api";

interface LoginGatewayModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: AccountService[];
  onComplete: () => Promise<void>;
}

export const LoginGatewayModal: React.FC<LoginGatewayModalProps> = ({
  isOpen,
  onClose,
  accounts,
  onComplete,
}) => {
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1: Gmail for ChatGPT
  const [gmailEmail, setGmailEmail] = useState<string>(
    accounts.find((a) => a.service_id === "gmail")?.username || ""
  );
  const [gmailPassword, setGmailPassword] = useState<string>("");

  // Step 2: Camu ERP & Outlook
  const [camuUsername, setCamuUsername] = useState<string>(
    accounts.find((a) => a.service_id === "camu")?.username || ""
  );
  const [camuPassword, setCamuPassword] = useState<string>("");
  const [camuPortalUrl, setCamuPortalUrl] = useState<string>("https://www.mycamu.com");

  const [outlookEmail, setOutlookEmail] = useState<string>(
    accounts.find((a) => a.service_id === "outlook")?.username || ""
  );
  const [outlookPassword, setOutlookPassword] = useState<string>("");
  const [outlookImapHost, setOutlookImapHost] = useState<string>("outlook.office365.com");

  // Step 3: Result & Timetable Fallback
  const [syncResults, setSyncResults] = useState<{
    timetable_fetched: boolean;
    message: string;
    details?: any;
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailEmail || !gmailEmail.includes("@")) {
      setErrorMessage("Please enter a valid Google/Gmail address to initialize Web ChatGPT.");
      return;
    }
    setErrorMessage(null);
    setStep(2);
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.completeOnboarding({
        gmail_email: gmailEmail.trim(),
        gmail_password: gmailPassword,
        camu_username: camuUsername.trim(),
        camu_password: camuPassword,
        camu_portal_url: camuPortalUrl.trim(),
        outlook_email: outlookEmail.trim(),
        outlook_password: outlookPassword,
        outlook_imap_host: outlookImapHost.trim(),
      });

      setSyncResults({
        timetable_fetched: res.timetable_fetched,
        message: res.message,
        details: res.results,
      });
      setStep(3);
      await onComplete();
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to complete onboarding.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setUploadSuccess(null);
    setErrorMessage(null);
    try {
      const res = await api.uploadTimetableImage(file, true);
      setUploadSuccess(res.message);
      await onComplete();
    } catch (err: any) {
      setErrorMessage("Image parsing failed: " + err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 relative bg-[var(--surface-1)] border border-[var(--border-strong)] rounded-3xl shadow-2xl"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Indicator */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Student Setup Gateway • Step {step} of 3</span>
          </div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">
            {step === 1 && "Connect Gmail for Web ChatGPT"}
            {step === 2 && "Enter Academic Portal Credentials"}
            {step === 3 && "Verification & Timetable Sync"}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md mx-auto">
            {step === 1 && "Start by connecting your Gmail account. This links your free Web ChatGPT session for zero API cost AI assistance."}
            {step === 2 && "Provide your official college ERP (Camu) and institutional Outlook credentials to pull your live academic data."}
            {step === 3 && "Live sync status and timetable schedule configuration."}
          </p>
        </div>

        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                step === s
                  ? "w-8 bg-gradient-to-r from-orange-500 to-pink-500"
                  : step > s
                  ? "w-4 bg-emerald-500"
                  : "w-4 bg-[var(--border-subtle)]"
              }`}
            />
          ))}
        </div>

        {errorMessage && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* STEP 1: GMAIL FOR CHATGPT */}
          {step === 1 && (
            <motion.form
              key="step1"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              onSubmit={handleStep1Next}
              className="space-y-4"
            >
              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/25 flex items-start gap-3">
                <Bot className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs text-[var(--text-secondary)] space-y-1">
                  <p className="font-semibold text-emerald-300">Free Native Web ChatGPT Engine</p>
                  <p className="text-[11px] leading-relaxed">
                    Connecting your Google/Gmail account activates ChatGPT web analysis for bunk simulations, daily academic briefings, and timetable OCR with <strong>0 API fees</strong>.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Gmail / Google Account Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={gmailEmail}
                    onChange={(e) => setGmailEmail(e.target.value)}
                    placeholder="student@gmail.com"
                    className="w-full pl-10 pr-3 py-2.5 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-orange-500 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5 flex items-center justify-between">
                  <span>Google App Password or Password (Optional)</span>
                  <span className="text-[10px] text-[var(--text-muted)] font-mono">Encrypted Locally</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={gmailPassword}
                    onChange={(e) => setGmailPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-3 py-2.5 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-orange-500 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                  />
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1">
                  Credentials are encrypted on your local computer using AES-256 Fernet.
                </p>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  className="btn-primary w-full !py-3 text-xs justify-center bg-gradient-to-r from-orange-500 to-pink-500"
                >
                  <span>Proceed to Academic Portals (Camu & Outlook)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.form>
          )}

          {/* STEP 2: ACADEMIC CREDENTIALS (CAMU & OUTLOOK) */}
          {step === 2 && (
            <motion.form
              key="step2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              onSubmit={handleCompleteOnboarding}
              className="space-y-4"
            >
              {/* Camu ERP Box */}
              <div className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-orange-400" />
                  <h3 className="text-xs font-bold text-[var(--text-primary)]">Camu Digital Campus (ERP)</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Enrollment / Username
                    </label>
                    <input
                      type="text"
                      value={camuUsername}
                      onChange={(e) => setCamuUsername(e.target.value)}
                      placeholder="e.g. 21BCE1042"
                      className="w-full px-3 py-2 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-orange-500 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Camu Password
                    </label>
                    <input
                      type="password"
                      value={camuPassword}
                      onChange={(e) => setCamuPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3 py-2 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-orange-500 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                    Camu Portal URL
                  </label>
                  <input
                    type="url"
                    value={camuPortalUrl}
                    onChange={(e) => setCamuPortalUrl(e.target.value)}
                    placeholder="https://www.mycamu.com"
                    className="w-full px-3 py-1.5 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] rounded-lg text-[11px] text-[var(--text-muted)] font-mono outline-none"
                  />
                </div>
              </div>

              {/* Outlook Box */}
              <div className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-xs font-bold text-[var(--text-primary)]">College Mail (Outlook / Office 365)</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      College Email Address
                    </label>
                    <input
                      type="email"
                      value={outlookEmail}
                      onChange={(e) => setOutlookEmail(e.target.value)}
                      placeholder="student@college.edu.in"
                      className="w-full px-3 py-2 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-cyan-500 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Email Password / App Pass
                    </label>
                    <input
                      type="password"
                      value={outlookPassword}
                      onChange={(e) => setOutlookPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3 py-2 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] focus:border-cyan-500 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                    Mail Server / IMAP Host
                  </label>
                  <input
                    type="text"
                    value={outlookImapHost}
                    onChange={(e) => setOutlookImapHost(e.target.value)}
                    placeholder="outlook.office365.com"
                    className="w-full px-3 py-1.5 bg-[var(--surface-sunken)] border border-[var(--border-subtle)] rounded-lg text-[11px] text-[var(--text-muted)] font-mono outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-secondary !py-2.5 text-xs"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary flex-1 !py-2.5 text-xs justify-center bg-gradient-to-r from-orange-500 to-pink-500"
                >
                  {loading ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" />
                      <span>Verifying & Synchronizing...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Save & Complete Setup</span>
                    </>
                  )}
                </button>
              </div>
            </motion.form>
          )}

          {/* STEP 3: RESULTS & TIMETABLE IMAGE FALLBACK */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="space-y-5"
            >
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-emerald-300">Credentials Saved & Connected!</p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    Your Web ChatGPT session and academic credentials are active.
                  </p>
                </div>
              </div>

              {/* Timetable status check */}
              {syncResults?.timetable_fetched ? (
                <div className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <div>
                      <p className="text-xs font-bold text-[var(--text-primary)]">Camu Timetable Synchronized</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">Your weekly class slots were successfully imported.</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-orange-950/20 border border-orange-500/30 space-y-3">
                  <div className="flex items-start gap-3">
                    <FileText className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold text-orange-300">
                        Upload Weekly Timetable Photo / Routine
                      </h4>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                        If Camu timetable API is locked or protected by college captcha, simply upload a picture or screenshot of your timetable for <strong>this week</strong>. ChatGPT Vision will automatically parse your lectures and rooms!
                      </p>
                    </div>
                  </div>

                  {uploadSuccess && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{uploadSuccess}</span>
                    </div>
                  )}

                  <label className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-orange-500/40 hover:border-orange-500/70 bg-[var(--surface-sunken)] cursor-pointer transition-colors group">
                    {uploadingImage ? (
                      <div className="flex items-center gap-2 text-xs text-orange-400 font-medium">
                        <RotateCw className="w-4 h-4 animate-spin" />
                        <span>ChatGPT Vision analyzing timetable image...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <Upload className="w-6 h-6 text-orange-400 group-hover:scale-110 transition-transform" />
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          Choose or Drag & Drop Timetable Image
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">PNG, JPG, JPEG, WEBP (Weekly Class Schedule)</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleQuickImageUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              <button
                onClick={onClose}
                className="btn-primary w-full !py-3 text-xs justify-center bg-gradient-to-r from-orange-500 to-pink-500"
              >
                <span>Enter Academic Command Center</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
