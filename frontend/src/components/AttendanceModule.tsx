import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  GraduationCap, 
  AlertTriangle, 
  CheckCircle2, 
  Calculator, 
  Plus, 
  Minus,
  Trash2,
  X,
  RotateCw
} from "lucide-react";
import { api } from "../api";
import type { AttendanceSummary, AttendanceSubject, AttendanceSubjectPayload } from "../api";

interface AttendanceModuleProps {
  data: AttendanceSummary;
  onRefresh?: () => void;
  onAttendanceUpdated?: () => void;
}

// Independent mathematical bunk and shortfall calculations (independent of Camu 65% minimum)
export function computeSubjectBunkMetrics(attended: number, total: number, target: number = 75) {
  if (total <= 0) {
    return {
      currentPercentage: 0,
      canBunk: 0,
      mustAttend: 0,
      isShortfall: false,
      message: "No classes logged yet"
    };
  }

  const pct = Math.round((attended / total) * 1000) / 10;

  if (pct >= target) {
    // How many classes can be missed while remaining >= target%
    const bunks = Math.max(0, Math.floor(((attended * 100) / target) - total));
    return {
      currentPercentage: pct,
      canBunk: bunks,
      mustAttend: 0,
      isShortfall: false,
      message: bunks > 0
        ? `Can safely bunk ${bunks} ${bunks === 1 ? 'class' : 'classes'} (≥${target}%)`
        : `On the edge of ${target}%! Attend next class.`
    };
  } else {
    // How many consecutive classes must be attended to reach target%
    const diff = (target * total) - (100 * attended);
    const needed = Math.max(1, Math.ceil(diff / (100 - target)));
    return {
      currentPercentage: pct,
      canBunk: 0,
      mustAttend: needed,
      isShortfall: true,
      message: `Must attend next ${needed} consecutive ${needed === 1 ? 'class' : 'classes'} for ${target}%`
    };
  }
}

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({ data, onRefresh, onAttendanceUpdated }) => {
  const [targetPercentage, setTargetPercentage] = useState<number>(75);
  const subjects = data?.subjects || [];
  const [selectedSubject, setSelectedSubject] = useState<AttendanceSubject | null>(
    subjects.length > 0 ? subjects[0] : null
  );

  // Simulation state for interactive Bunk Lab
  const [simMissed, setSimMissed] = useState<number>(0);
  const [simAttended, setSimAttended] = useState<number>(0);
  const [syncingCamu, setSyncingCamu] = useState<boolean>(false);

  // Add Subject Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [savingSubject, setSavingSubject] = useState<boolean>(false);
  const [addForm, setAddForm] = useState<AttendanceSubjectPayload>({
    subject_name: "",
    subject_code: "",
    attended_hours: 24,
    total_hours: 28,
    min_req_percentage: 75.0,
  });

  // Calculate projected percentage
  const calcProjected = () => {
    if (!selectedSubject) return 0;
    const newAtt = selectedSubject.attended_hours + simAttended;
    const newTot = selectedSubject.total_hours + simAttended + simMissed;
    if (newTot === 0) return 0;
    return Math.round((newAtt / newTot) * 1000) / 10;
  };

  const projectedPct = calcProjected();

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.subject_name.trim()) return;
    setSavingSubject(true);
    try {
      await api.saveAttendanceSubject(addForm);
      setIsAddModalOpen(false);
      setAddForm({
        subject_name: "",
        subject_code: "",
        attended_hours: 24,
        total_hours: 28,
        min_req_percentage: 75.0,
      });
      if (onAttendanceUpdated) onAttendanceUpdated();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Failed to save subject: " + err.message);
    } finally {
      setSavingSubject(false);
    }
  };

  const handleDeleteSubject = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Remove this course attendance record?")) return;
    try {
      await api.deleteAttendanceSubject(id);
      if (selectedSubject?.id === id) {
        setSelectedSubject(null);
      }
      if (onAttendanceUpdated) onAttendanceUpdated();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert("Failed to delete subject: " + err.message);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-teal-400" />
            <span>Attendance & Bunk Intelligence</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-sm text-[var(--text-secondary)]">
              Subject-wise attendance tracker • Independent safe-bunk engine
            </p>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold">
              Independent calculation (ignores Camu 65% rule)
            </span>
          </div>
        </div>

        {/* Right Controls: Add Subject & Target Threshold */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={async () => {
              setSyncingCamu(true);
              try {
                const res = await api.quickSyncCamu();
                if (res.success) {
                  if (onAttendanceUpdated) onAttendanceUpdated();
                  if (onRefresh) onRefresh();
                } else {
                  await api.loginWithCamu();
                  if (onAttendanceUpdated) onAttendanceUpdated();
                  if (onRefresh) onRefresh();
                }
              } finally {
                setSyncingCamu(false);
              }
            }}
            disabled={syncingCamu}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-600/30 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
          >
            <RotateCw className={`w-3.5 h-3.5 ${syncingCamu ? "animate-spin" : ""}`} />
            <span>{syncingCamu ? "Syncing..." : "Sync Camu"}</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="btn-primary !py-1.5 !px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Course</span>
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-muted)] font-mono">Target:</span>
            {[75, 80, 85].map((pct) => (
              <button
                key={pct}
                onClick={() => setTargetPercentage(pct)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  targetPercentage === pct
                    ? "bg-teal-600 text-[var(--text-primary)] shadow-md shadow-teal-500/30"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Bunk Simulation Lab (Top Highlight) */}
      {selectedSubject && (
        <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-teal-500/30 relative overflow-hidden bg-gradient-to-br from-teal-950/20 via-slate-950/60 to-amber-950/20 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-teal-600/20 text-teal-400 border border-teal-500/30">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Interactive Bunk Lab</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Simulate future attendance for <span className="text-teal-300 font-semibold">{selectedSubject.subject_name}</span>
                </p>
              </div>
            </div>

            {/* Subject Dropdown Selector */}
            <select
              value={selectedSubject.subject_code}
              onChange={(e) => {
                const sub = subjects.find((s) => s.subject_code === e.target.value);
                if (sub) {
                  setSelectedSubject(sub);
                  setSimMissed(0);
                  setSimAttended(0);
                }
              }}
              className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 cursor-pointer"
            >
              {subjects.map((s) => (
                <option key={s.id || s.subject_code} value={s.subject_code} className="bg-[var(--bg-app)]">
                  {s.subject_code} - {s.subject_name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Simulation Controls */}
            <div className="md:col-span-7 space-y-4">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)]">
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Classes to Attend</h4>
                  <p className="text-[11px] text-[var(--text-muted)]">Future consecutive sessions you plan to attend</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSimAttended(Math.max(0, simAttended - 1))}
                    className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500 flex items-center justify-center text-xs cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-bold text-sm text-[var(--text-primary)]">
                    +{simAttended}
                  </span>
                  <button
                    onClick={() => setSimAttended(simAttended + 1)}
                    className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-teal-500 flex items-center justify-center text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)]">
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Classes to Bunk</h4>
                  <p className="text-[11px] text-[var(--text-muted)]">Future sessions you plan to skip</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSimMissed(Math.max(0, simMissed - 1))}
                    className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-rose-500 flex items-center justify-center text-xs cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-bold text-sm text-[var(--text-primary)]">
                    +{simMissed}
                  </span>
                  <button
                    onClick={() => setSimMissed(simMissed + 1)}
                    className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-rose-500 flex items-center justify-center text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Projection Gauge */}
            <div className="md:col-span-5 p-5 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] text-center space-y-2">
              <div className="text-xs font-mono text-[var(--text-muted)] uppercase">Projected Attendance</div>
              <div className={`text-4xl font-black font-mono tracking-tight ${projectedPct >= targetPercentage ? "text-emerald-400" : "text-rose-400"}`}>
                {projectedPct}%
              </div>
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Current: <span className="font-mono text-[var(--text-primary)]">{selectedSubject.percentage}%</span> • Required: <span className="font-mono text-teal-400">{targetPercentage}%</span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] pt-1">
                {projectedPct >= targetPercentage 
                  ? "✅ Projected status safely satisfies academic exam criteria." 
                  : "⚠️ Projected status results in hall ticket shortage."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Subject Cards Grid */}
      {subjects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjects.map((sub) => {
            const isSelected = selectedSubject?.id === sub.id;
            const metrics = computeSubjectBunkMetrics(sub.attended_hours, sub.total_hours, targetPercentage);
            const isBelow = metrics.isShortfall;
            const radius = 24;
            const circ = 2 * Math.PI * radius;
            const offset = circ - (metrics.currentPercentage / 100) * circ;

            return (
              <motion.div
                key={sub.id || sub.subject_code}
                onClick={() => {
                  setSelectedSubject(sub);
                  setSimMissed(0);
                  setSimAttended(0);
                }}
                whileHover={{ y: -3 }}
                className={`glass-card p-5 cursor-pointer transition-all flex flex-col justify-between space-y-4 group ${
                  isSelected ? "ring-2 ring-teal-500 bg-teal-950/20" : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono font-bold text-teal-400">
                        {sub.subject_code}
                      </span>
                      <h4 className="text-base font-bold text-[var(--text-primary)] mt-0.5 line-clamp-1">
                        {sub.subject_name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Circular Gauge */}
                      <div className="relative flex items-center justify-center flex-shrink-0 w-14 h-14">
                        <svg className="w-14 h-14 transform -rotate-90 overflow-visible" viewBox="0 0 56 56">
                          <circle
                            cx="28"
                            cy="28"
                            r={radius}
                            stroke="rgba(255, 255, 255, 0.08)"
                            strokeWidth="4"
                            fill="transparent"
                          />
                          <circle
                            cx="28"
                            cy="28"
                            r={radius}
                            stroke={isBelow ? "#f43f5e" : "#10b981"}
                            strokeWidth="4"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            strokeLinecap="round"
                            fill="transparent"
                            className="transition-all duration-700"
                          />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono font-bold text-[var(--text-primary)]">
                          {metrics.currentPercentage}%
                        </span>
                      </div>

                      <button
                        onClick={(e) => handleDeleteSubject(sub.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-rose-400 transition-opacity"
                        title="Delete course"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono">
                    <span>Attended:</span>
                    <span className="text-[var(--text-primary)] font-semibold">
                      {sub.attended_hours} of {sub.total_hours} hrs
                    </span>
                  </div>
                </div>

                {/* Status & Recommendation Badge */}
                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  {isBelow ? (
                    <div className="text-xs font-medium text-rose-300 bg-rose-950/40 p-2.5 rounded-xl border border-rose-500/30 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                      <span>Must attend next {metrics.mustAttend} {metrics.mustAttend === 1 ? "class" : "classes"} ({targetPercentage}%)</span>
                    </div>
                  ) : metrics.canBunk === 0 ? (
                    <div className="text-xs font-medium text-amber-300 bg-amber-950/40 p-2.5 rounded-xl border border-amber-500/30 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      <span>On edge of {targetPercentage}%! Attend next class</span>
                    </div>
                  ) : (
                    <div className="text-xs font-medium text-emerald-300 bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-500/30 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span>Can safely bunk {metrics.canBunk} {metrics.canBunk === 1 ? "class" : "classes"} (≥{targetPercentage}%)</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="py-16 text-center glass-card p-8 space-y-4 max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center mx-auto border border-teal-500/20">
            <GraduationCap className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">No Attendance Records Tracked Yet</h3>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Connect your Camu ERP credentials in Vault to sync live college attendance, or add your course subjects manually below.
            </p>
          </div>
          <div className="pt-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="btn-primary !py-2 !px-5 text-xs font-bold mx-auto flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Course Attendance</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ADD COURSE ATTENDANCE MODAL */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="clay-card w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-teal-400" />
                  <h3 className="text-base font-bold text-[var(--text-primary)]">Add Course Attendance</h3>
                </div>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveSubject} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Course Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Operating Systems"
                    value={addForm.subject_name}
                    onChange={(e) => setAddForm({ ...addForm, subject_name: e.target.value })}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Course Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CS-401"
                    value={addForm.subject_code}
                    onChange={(e) => setAddForm({ ...addForm, subject_code: e.target.value })}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Attended Hours
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={addForm.attended_hours}
                      onChange={(e) => setAddForm({ ...addForm, attended_hours: Number(e.target.value) })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Total Hours Held
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={addForm.total_hours}
                      onChange={(e) => setAddForm({ ...addForm, total_hours: Number(e.target.value) })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Minimum Required Percentage
                  </label>
                  <input
                    type="number"
                    min="50"
                    max="100"
                    value={addForm.min_req_percentage || 75}
                    onChange={(e) => setAddForm({ ...addForm, min_req_percentage: Number(e.target.value) })}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] bg-[var(--surface-2)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSubject}
                    className="btn-primary !py-2 !px-4 text-xs font-bold flex items-center gap-1.5"
                  >
                    {savingSubject && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Course</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default AttendanceModule;
