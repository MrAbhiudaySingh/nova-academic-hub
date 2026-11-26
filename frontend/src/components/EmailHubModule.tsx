import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Mail, 
  Search, 
  Flame, 
  CheckCheck, 
  Zap,
  Star,
  Paperclip,
  Trash2,
  RotateCw
} from "lucide-react";
import { api, formatReceived } from "../api";
import type { EmailItem } from "../api";

interface EmailHubModuleProps {
  emails?: EmailItem[];
  onToggleRead: (id: string) => void;
}

export const EmailHubModule: React.FC<EmailHubModuleProps> = ({ emails: propEmails, onToggleRead }) => {
  const [emailList, setEmailList] = useState<EmailItem[]>(propEmails || []);
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedEmail, setSelectedEmail] = useState<EmailItem | null>(null);
  const [cleaningUp, setCleaningUp] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);

  const refreshEmails = async () => {
    try {
      const data = await api.getEmails(false);
      setEmailList(data);
    } catch (err) {
      console.error("Error refreshing emails:", err);
    }
  };

  useEffect(() => {
    refreshEmails();
  }, []);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await api.syncEmails();
      await refreshEmails();
    } catch (err) {
      console.error("Error syncing emails:", err);
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleStar = async (emailId: string) => {
    try {
      const res = await api.toggleStarEmail(emailId);
      if (res.success) {
        const starred = res.email.is_starred; // backend returns { success, email: { id, is_starred } }
        setEmailList((prev) =>
          prev.map((item) =>
            item.id === emailId ? { ...item, is_starred: starred } : item
          )
        );
        if (selectedEmail && selectedEmail.id === emailId) {
          setSelectedEmail((prev) =>
            prev ? { ...prev, is_starred: starred } : null
          );
        }
      }
    } catch (err) {
      console.error("Error toggling star:", err);
    }
  };

  const handleCleanupUnstarred = async () => {
    if (!window.confirm("Clean up unstarred emails? Starred (⭐) emails are retained forever, while unstarred emails older than 24 hours will be purged.")) {
      return;
    }
    setCleaningUp(true);
    try {
      const res = await api.cleanupUnstarredEmails(false);
      if (res.success) {
        await refreshEmails();
        if (selectedEmail && selectedEmail.is_starred === 0) {
          setSelectedEmail(null);
        }
      }
    } catch (err) {
      console.error("Error cleaning up unstarred emails:", err);
    } finally {
      setCleaningUp(false);
    }
  };

  const categories = ["all", "starred", "urgent", "Exam", "Assignment", "Notice", "Faculty"];

  const filteredEmails = emailList.filter((item) => {
    const matchesSearch =
      item.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sender_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.snippet.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (filterCategory === "all") return true;
    if (filterCategory === "starred") return item.is_starred === 1;
    if (filterCategory === "urgent") return item.is_urgent === 1;
    return item.category.toLowerCase() === filterCategory.toLowerCase();
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 pb-16"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <Mail className="w-6 h-6 text-teal-400" />
            <span>Academic Email & Alerts Hub</span>
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Auto-checks on app open &bull; repeats every 30 mins &bull; Smart Priority & Attachments
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search emails, professors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition-all"
            />
          </div>

          {/* Sync Emails Button */}
          <button
            onClick={handleSyncNow}
            disabled={syncing}
            title="Checks mail accounts now (runs automatically every 30m)"
            className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-teal-950/40 hover:bg-teal-900/50 border border-teal-500/30 text-teal-300 text-xs font-semibold transition-all active:scale-95 disabled:opacity-50 flex-shrink-0"
          >
            <RotateCw className={`w-3.5 h-3.5 text-teal-400 ${syncing ? "animate-spin" : ""}`} />
            <span className="hidden md:inline">Check Mail</span>
          </button>

          {/* Clean Up Unstarred Button */}
          <button
            onClick={handleCleanupUnstarred}
            disabled={cleaningUp}
            title="Purges unstarred emails older than 24 hours. Starred emails remain permanently."
            className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-all active:scale-95 disabled:opacity-50 flex-shrink-0"
          >
            {cleaningUp ? (
              <RotateCw className="w-3.5 h-3.5 animate-spin text-rose-400" />
            ) : (
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            )}
            <span className="hidden md:inline">Purge Expired</span>
          </button>
        </div>
      </div>

      {/* 24-Hour Policy & Auto-Sync Status Banner */}
      <div className="px-4 py-2.5 rounded-2xl bg-teal-950/20 border border-teal-500/20 flex flex-wrap items-center justify-between gap-3 text-xs text-teal-200/90 font-mono">
        <div className="flex items-center gap-2">
          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 flex-shrink-0" />
          <span><strong>24-Hour Retention Rule:</strong> Starred (⭐) emails stay forever. Unstarred emails are automatically removed after 24 hours.</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
          <span>Auto-checks on app open &bull; Every 30 mins</span>
        </div>
      </div>

      {/* Filter Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => {
          const isActive = filterCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all cursor-pointer ${
                isActive
                  ? "bg-teal-600 text-[var(--text-primary)] shadow-md shadow-teal-500/30"
                  : "bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
              }`}
            >
              {cat === "starred" ? "⭐ Starred" : cat === "urgent" ? "🔥 Urgent Only" : cat}
            </button>
          );
        })}
      </div>

      {/* Main Content Layout: List + Preview Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Email Cards List (7 cols if email selected, 12 cols if none) */}
        <div className={`${selectedEmail ? "lg:col-span-7" : "lg:col-span-12"} space-y-3`}>
          {filteredEmails.length > 0 ? (
            filteredEmails.map((email) => {
              const isSelected = selectedEmail?.id === email.id;

              return (
                <motion.div
                  key={email.id}
                  onClick={() => setSelectedEmail(email)}
                  whileHover={{ y: -1 }}
                  className={`glass-card p-4.5 cursor-pointer transition-all ${
                    isSelected ? "ring-2 ring-teal-500 bg-teal-950/20" : ""
                  } ${email.is_read ? "opacity-75" : "border-teal-500/30"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {email.sender_name}
                      </span>
                      {email.is_urgent === 1 && (
                        <span className="badge badge-danger !py-0.2 !px-1.5 text-[10px]">
                          <Flame className="w-3 h-3 text-rose-400" />
                          Urgent
                        </span>
                      )}
                      <span className="badge badge-teal !py-0.2 !px-1.5 text-[10px]">
                        {email.category}
                      </span>
                      {email.has_attachments === 1 && (
                        <span className="badge badge-neutral !py-0.2 !px-1.5 text-[10px] flex items-center gap-1 border-teal-500/30 text-teal-300 bg-teal-950/40">
                          <Paperclip className="w-3 h-3 text-teal-400 flex-shrink-0" />
                          <span className="truncate max-w-[120px]">
                            {email.attachments && email.attachments.length > 0
                              ? email.attachments[0]
                              : "Attachment"}
                            {email.attachments && email.attachments.length > 1
                              ? ` (+${email.attachments.length - 1})`
                              : ""}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-[10px] font-mono text-[var(--text-muted)] mr-1">
                        <time dateTime={email.received_at} title={formatReceived(email.received_at, true)}>{formatReceived(email.received_at)}</time>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleStar(email.id);
                        }}
                        className={`p-1.5 rounded-lg text-xs transition-all ${
                          email.is_starred
                            ? "text-amber-400 hover:text-amber-300 bg-amber-400/10"
                            : "text-[var(--text-muted)] hover:text-amber-400 hover:bg-amber-400/10"
                        }`}
                        title={email.is_starred ? "Starred (Retained permanently)" : "Star email"}
                      >
                        <Star className={`w-3.5 h-3.5 ${email.is_starred ? "fill-amber-400" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRead(email.id);
                        }}
                        className={`p-1.5 rounded-lg text-xs transition-all ${
                          email.is_read ? "text-[var(--text-muted)] hover:text-[var(--text-primary)]" : "text-teal-400 hover:text-teal-300"
                        }`}
                        title={email.is_read ? "Mark as unread" : "Mark as read"}
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h4 className="text-sm font-semibold text-[var(--text-primary)] mt-1">
                    {email.subject}
                  </h4>

                  <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                    {email.snippet}
                  </p>

                  {email.action_required && (
                    <div className="mt-3 text-xs text-pink-300 font-mono bg-pink-950/30 px-2.5 py-1 rounded-lg border border-pink-500/20 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-pink-400 flex-shrink-0" />
                      <span>{email.action_required}</span>
                    </div>
                  )}
                </motion.div>
              );
            })
          ) : (
            <div className="py-16 text-center glass-card p-8">
              <Mail className="w-8 h-8 text-teal-400 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-[var(--text-primary)]">No Emails Found</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                No matching academic emails for this filter.
              </p>
            </div>
          )}
        </div>

        {/* Selected Email Detailed Preview (5 cols) */}
        {selectedEmail && (
          <div className="lg:col-span-5">
            <div className="sticky top-24 glass-panel p-6 rounded-3xl border border-teal-500/30 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <span className="badge badge-teal">Email Preview</span>
                <button
                  onClick={() => setSelectedEmail(null)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Close
                </button>
              </div>

              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)] leading-snug">
                  {selectedEmail.subject}
                </h3>
                <div className="mt-2 text-xs text-[var(--text-secondary)]">
                  <p><strong className="text-[var(--text-secondary)]">From:</strong> {selectedEmail.sender_name} &lt;{selectedEmail.sender_email}&gt;</p>
                  <p><strong className="text-[var(--text-secondary)]">Time:</strong> {formatReceived(selectedEmail.received_at, true)}</p>
                </div>
              </div>

              {selectedEmail.action_required && (
                <div className="p-3 rounded-xl bg-pink-950/40 border border-pink-500/30">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-pink-400 font-bold block mb-1">
                    Extracted Action Item
                  </span>
                  <p className="text-xs text-pink-200 font-medium">
                    {selectedEmail.action_required}
                  </p>
                </div>
              )}

              {/* Attachments Section */}
              {selectedEmail.has_attachments === 1 && (
                <div className="p-3 rounded-xl bg-teal-950/30 border border-teal-500/30 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-teal-300 font-bold">
                    <Paperclip className="w-3.5 h-3.5 text-teal-400" />
                    <span>Attachments ({selectedEmail.attachments?.length || 1})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedEmail.attachments && selectedEmail.attachments.length > 0 ? (
                      selectedEmail.attachments.map((file, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--surface-2)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono"
                        >
                          <Paperclip className="w-3 h-3 text-teal-400 flex-shrink-0" />
                          <span className="truncate max-w-[200px]">{file}</span>
                        </span>
                      ))
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--surface-2)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono">
                        <Paperclip className="w-3 h-3 text-teal-400 flex-shrink-0" />
                        <span>Document / File Attached</span>
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap bg-[var(--surface-sunken)] p-4 rounded-xl border border-[var(--border-subtle)]">
                {selectedEmail.snippet}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleRead(selectedEmail.id)}
                  className="btn-secondary !py-2 !px-3 text-xs flex items-center gap-1.5"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-teal-400" />
                  <span>{selectedEmail.is_read ? "Mark Unread" : "Mark Read"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleStar(selectedEmail.id)}
                  className={`btn-secondary !py-2 !px-3 text-xs flex items-center gap-1.5 ${
                    selectedEmail.is_starred ? "border-amber-500/40 text-amber-300 bg-amber-950/20" : ""
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${selectedEmail.is_starred ? "fill-amber-400 text-amber-400" : "text-amber-400"}`} />
                  <span>{selectedEmail.is_starred ? "Starred (Retained)" : "Star Email"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </motion.div>
  );
};
