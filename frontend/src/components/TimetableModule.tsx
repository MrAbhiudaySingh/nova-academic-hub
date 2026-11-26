import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Clock, 
  MapPin, 
  User, 
  Calendar, 
  Sparkles, 
  Plus, 
  Pencil, 
  Trash2, 
  Upload, 
  X, 
  Check, 
  RotateCw, 
  AlertCircle, 
  KeyRound, 
  Eye, 
  EyeOff,
  CheckCircle2
} from "lucide-react";
import { api } from "../api";
import type { ClassSession, SingleClassPayload } from "../api";

interface TimetableModuleProps {
  classes?: ClassSession[];
  onTimetableUpdated?: () => void;
}

const DAYS = [
  { id: 0, name: "Monday", short: "Mon" },
  { id: 1, name: "Tuesday", short: "Tue" },
  { id: 2, name: "Wednesday", short: "Wed" },
  { id: 3, name: "Thursday", short: "Thu" },
  { id: 4, name: "Friday", short: "Fri" },
  { id: 5, name: "Saturday", short: "Sat" },
  { id: 6, name: "Sunday", short: "Sun" },
  { id: -1, name: "Full Week", short: "All" },
];

const COLOR_PALETTE = [
  "#6366f1", // Indigo
  "#06b6d4", // Cyan
  "#f97316", // Orange
  "#ec4899", // Pink
  "#10b981", // Emerald
  "#8b5cf6", // Purple
  "#eab308", // Amber
  "#3b82f6", // Blue
];

export const TimetableModule: React.FC<TimetableModuleProps> = ({ 
  classes: propClasses,
  onTimetableUpdated 
}) => {
  const [allClasses, setAllClasses] = useState<ClassSession[]>(propClasses || []);
  const [loading, setLoading] = useState<boolean>(false);
  const currentDayIndex = (new Date().getDay() + 6) % 7; // 0=Mon, 6=Sun
  const initialDay = currentDayIndex >= 0 && currentDayIndex <= 4 ? currentDayIndex : 0;
  const [selectedDay, setSelectedDay] = useState<number>(initialDay);
  const [syncingCamu, setSyncingCamu] = useState<boolean>(false);

  // Manual Class Modal State (Add or Edit)
  const [isClassModalOpen, setIsClassModalOpen] = useState<boolean>(false);
  const [editingClassId, setEditingClassId] = useState<number | null>(null);
  const [classForm, setClassForm] = useState<SingleClassPayload>({
    day_of_week: initialDay,
    subject_name: "",
    subject_code: "",
    faculty_name: "",
    room: "",
    start_time: "09:00",
    end_time: "10:30",
    color_tag: "#6366f1"
  });
  const [classFormError, setClassFormError] = useState<string | null>(null);
  const [savingClass, setSavingClass] = useState<boolean>(false);

  // Image Upload / ChatGPT Scanner Modal State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanMessage, setScanMessage] = useState<string>("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [detectedSessions, setDetectedSessions] = useState<SingleClassPayload[]>([]);
  const [aiKeyInput, setAiKeyInput] = useState<string>("");
  const [hasSavedKey, setHasSavedKey] = useState<boolean>(false);
  const [saveKeyToVault, setSaveKeyToVault] = useState<boolean>(true);
  const [showKeyText, setShowKeyText] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reloadTimetable = async () => {
    setLoading(true);
    try {
      const data = await api.getTimetable();
      setAllClasses(data);
      if (onTimetableUpdated) onTimetableUpdated();
    } catch (err) {
      console.error("Failed to load timetable:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadTimetable();
    // Check OpenAI API key status for the scanner
    api.getAllAIKeysStatus()
      .then((res) => {
        if (res.openai?.is_configured || res.gemini?.is_configured) {
          setHasSavedKey(true);
        }
      })
      .catch(() => {});
  }, []);

  const filteredClasses = selectedDay === -1
    ? allClasses
    : allClasses.filter((c) => c.day_of_week === selectedDay);

  const [currentTimeStr, setCurrentTimeStr] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const d = new Date();
      setCurrentTimeStr(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Open Add Class Modal
  const handleOpenAdd = () => {
    setEditingClassId(null);
    setClassForm({
      day_of_week: selectedDay === -1 ? 0 : selectedDay,
      subject_name: "",
      subject_code: "",
      faculty_name: "",
      room: "",
      start_time: "09:00",
      end_time: "10:30",
      color_tag: COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)]
    });
    setClassFormError(null);
    setIsClassModalOpen(true);
  };

  // Open Edit Class Modal
  const handleOpenEdit = (cls: ClassSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingClassId(cls.id);
    setClassForm({
      day_of_week: cls.day_of_week,
      subject_name: cls.subject_name,
      subject_code: cls.subject_code,
      faculty_name: cls.faculty_name,
      room: cls.room,
      start_time: cls.start_time,
      end_time: cls.end_time,
      color_tag: cls.color_tag || "#6366f1"
    });
    setClassFormError(null);
    setIsClassModalOpen(true);
  };

  // Save Class (Create or Update)
  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.subject_name.trim()) {
      setClassFormError("Please enter a subject name.");
      return;
    }
    setSavingClass(true);
    setClassFormError(null);

    try {
      if (editingClassId) {
        await api.updateClass(editingClassId, classForm);
      } else {
        await api.addClass(classForm);
      }
      setIsClassModalOpen(false);
      await reloadTimetable();
    } catch (err: any) {
      setClassFormError(err.message || "Failed to save class session.");
    } finally {
      setSavingClass(false);
    }
  };

  // Delete Class
  const handleDeleteClass = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to remove this class from your timetable?")) {
      return;
    }
    try {
      await api.deleteClass(id);
      await reloadTimetable();
    } catch (err: any) {
      alert("Failed to delete class: " + err.message);
    }
  };

  // Clear Entire Timetable
  const handleClearAll = async () => {
    if (!window.confirm("Are you sure you want to clear your entire weekly timetable? This cannot be undone.")) {
      return;
    }
    try {
      await api.clearTimetable();
      await reloadTimetable();
    } catch (err: any) {
      alert("Failed to clear timetable: " + err.message);
    }
  };

  // File selection for image scan
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setScanError(null);
    setDetectedSessions([]);

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Run ChatGPT Vision Scanner
  const handleStartScan = async () => {
    if (!selectedFile) {
      setScanError("Please select a timetable image or screenshot first.");
      return;
    }
    setIsScanning(true);
    setScanError(null);
    setScanMessage("Uploading and analyzing timetable with ChatGPT Vision...");

    try {
      // Save key if requested
      if (aiKeyInput.trim() && saveKeyToVault) {
        await api.saveAIKey(aiKeyInput.trim(), "openai");
        setHasSavedKey(true);
      }

      const res = await api.uploadTimetableImage(selectedFile, false, aiKeyInput.trim() || undefined);
      
      if (!res.success) {
        setScanError(res.message || "Failed to scan image.");
        if (res.needs_key) {
          setHasSavedKey(false);
        }
        return;
      }

      if (!res.sessions || res.sessions.length === 0) {
        setScanError("No classes could be identified from this image. Please ensure the image is clear or well-lit.");
        return;
      }

      setDetectedSessions(res.sessions);
      setScanMessage(`ChatGPT identified ${res.sessions.length} class sessions! Review or edit below before saving.`);
    } catch (err: any) {
      setScanError(err.message || "Connection error during ChatGPT scan.");
    } finally {
      setIsScanning(false);
    }
  };

  // Update a field in the detected schedule review table
  const handleUpdateDetectedField = (index: number, field: keyof SingleClassPayload, value: any) => {
    setDetectedSessions((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  // Delete a row from detected schedule review table
  const handleDeleteDetectedRow = (index: number) => {
    setDetectedSessions((prev) => prev.filter((_, i) => i !== index));
  };

  // Add an extra row to detected schedule review table
  const handleAddDetectedRow = () => {
    setDetectedSessions((prev) => [
      ...prev,
      {
        day_of_week: 0,
        subject_name: "New Class",
        subject_code: "CRS",
        faculty_name: "Staff",
        room: "LH-101",
        start_time: "09:00",
        end_time: "10:00",
        color_tag: COLOR_PALETTE[prev.length % COLOR_PALETTE.length]
      }
    ]);
  };

  // Commit scanned schedule to database
  const handleApplyScannedSchedule = async (replaceExisting: boolean) => {
    if (detectedSessions.length === 0) return;
    setSavingClass(true);

    try {
      if (replaceExisting) {
        await api.clearTimetable();
      }
      for (const slot of detectedSessions) {
        await api.addClass(slot);
      }
      setIsUploadModalOpen(false);
      setSelectedFile(null);
      setPreviewUrl(null);
      setDetectedSessions([]);
      await reloadTimetable();
    } catch (err: any) {
      setScanError("Error applying schedule: " + err.message);
    } finally {
      setSavingClass(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 pb-16"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <Calendar className="w-6 h-6 text-teal-400" />
            <span>Academic Timetable</span>
            {loading && <RotateCw className="w-4 h-4 text-teal-400 animate-spin ml-2" />}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Weekly class schedule • Edit manually or scan with ChatGPT Vision
          </p>
        </div>

        {/* Action Buttons: Add Class & Scan Image */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={async () => {
              setSyncingCamu(true);
              try {
                const res = await api.quickSyncCamu();
                if (res.success) {
                  await reloadTimetable();
                  if (onTimetableUpdated) onTimetableUpdated();
                } else {
                  await api.loginWithCamu();
                  await reloadTimetable();
                  if (onTimetableUpdated) onTimetableUpdated();
                }
              } finally {
                setSyncingCamu(false);
              }
            }}
            disabled={syncingCamu}
            className="px-3.5 py-2 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-600/30 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
          >
            <RotateCw className={`w-3.5 h-3.5 ${syncingCamu ? "animate-spin" : ""}`} />
            <span>{syncingCamu ? "Syncing..." : "Sync Camu Live"}</span>
          </button>

          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="btn-primary !py-2 !px-3.5 text-xs font-bold flex items-center gap-2 shadow-lg shadow-teal-500/20 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-pink-300 animate-pulse" />
            <span>Scan Timetable with ChatGPT</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="btn-secondary !py-2 !px-3.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:border-teal-500/40"
          >
            <Plus className="w-4 h-4 text-teal-400" />
            <span>Add Class</span>
          </button>

          {allClasses.length > 0 && (
            <button
              onClick={handleClearAll}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors border border-[var(--border-subtle)] cursor-pointer"
              title="Clear all classes"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Day Selector Pills */}
      <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-[var(--surface-2)] backdrop-blur-xl border border-[var(--border-subtle)] overflow-x-auto">
        {DAYS.map((day) => {
          const isSelected = selectedDay === day.id;
          const isToday = currentDayIndex === day.id;
          const countForDay = day.id === -1 ? allClasses.length : allClasses.filter((c) => c.day_of_week === day.id).length;

          return (
            <button
              key={day.id}
              onClick={() => setSelectedDay(day.id)}
              className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer z-10 flex items-center gap-1.5 whitespace-nowrap ${
                isSelected ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {isSelected && (
                <motion.div
                  layoutId="timetableDayPill"
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-teal-600 to-amber-600 shadow-md shadow-teal-500/30 -z-10"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                />
              )}
              <span>{day.short}</span>
              {countForDay > 0 && (
                <span className={`text-[10px] font-mono px-1 rounded-full ${isSelected ? "bg-white/20 text-white" : "bg-white/5 text-[var(--text-muted)]"}`}>
                  {countForDay}
                </span>
              )}
              {isToday && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" title="Today" />
              )}
            </button>
          );
        })}
      </div>

      {/* Classes Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedDay}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {filteredClasses.length > 0 ? (
            filteredClasses.map((cls) => {
              const isLive =
                cls.day_of_week === currentDayIndex &&
                currentTimeStr >= cls.start_time &&
                currentTimeStr <= cls.end_time;

              const isDone =
                cls.day_of_week === currentDayIndex &&
                currentTimeStr > cls.end_time;

              const dayLabel = DAYS.find((d) => d.id === cls.day_of_week)?.name || "Class";

              return (
                <motion.div
                  key={cls.id}
                  whileHover={{ y: -3 }}
                  className={`glass-card p-5 relative overflow-hidden flex flex-col justify-between transition-all group ${
                    isLive
                      ? "ring-2 ring-emerald-500/50 bg-teal-950/30 shadow-lg shadow-emerald-500/10"
                      : isDone
                      ? "opacity-80 hover:opacity-100 bg-white/[0.02]"
                      : ""
                  }`}
                >
                  {/* Left Color Accent Bar */}
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1.5"
                    style={{ backgroundColor: cls.color_tag || "#6366f1" }}
                  />

                  <div>
                    {/* Header: Code, Live Indicator & Action Buttons */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs font-mono font-bold px-2 py-0.5 rounded-md text-[var(--text-primary)] shadow-sm"
                          style={{ backgroundColor: cls.color_tag || "#6366f1" }}
                        >
                          {cls.subject_code}
                        </span>
                        {selectedDay === -1 && (
                          <span className="text-[10px] font-mono text-[var(--text-muted)] bg-white/5 px-1.5 py-0.5 rounded">
                            {dayLabel}
                          </span>
                        )}
                        {isLive && (
                          <span className="badge badge-safe !py-0.5 !px-2 text-[10px]">
                            <span className="w-1 h-1 rounded-full bg-emerald-400 animate-ping" />
                            Live Now
                          </span>
                        )}
                        {isDone && (
                          <span className="badge !bg-emerald-500/10 !text-emerald-400 !border-emerald-500/20 !py-0.5 !px-2 text-[10px] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            Done • {cls.end_time}
                          </span>
                        )}
                      </div>

                      {/* Edit & Delete Icons */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => handleOpenEdit(cls, e)}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-teal-400 hover:bg-teal-500/10 transition-colors cursor-pointer"
                          title="Edit class"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteClass(cls.id, e)}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Delete class"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Subject Title */}
                    <h3 className="text-base font-bold text-[var(--text-primary)] mb-2">
                      {cls.subject_name}
                    </h3>

                    {/* Timing */}
                    <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--text-secondary)] mb-3">
                      <Clock className="w-3.5 h-3.5 text-teal-400" />
                      <span>
                        {cls.start_time} – {cls.end_time}
                      </span>
                    </div>
                  </div>

                  {/* Footer: Faculty & Room */}
                  <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-teal-400" />
                      <span className="truncate max-w-[150px]">{cls.faculty_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-pink-300 font-mono">
                      <MapPin className="w-3.5 h-3.5 text-pink-400" />
                      <span>{cls.room}</span>
                    </div>
                  </div>
                </motion.div>
              );
            })
          ) : (
            <div className="col-span-full py-16 text-center glass-card p-8 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center mx-auto border border-teal-500/20">
                <Calendar className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  {selectedDay === -1 ? "No Classes in Timetable" : `No Classes Scheduled for ${DAYS.find(d => d.id === selectedDay)?.name}`}
                </h3>
                <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                  Upload a photo of your schedule using ChatGPT Vision or add your lectures manually to get started.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => setIsUploadModalOpen(true)}
                  className="btn-primary !py-2 !px-4 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-pink-300" />
                  <span>Scan Timetable Image</span>
                </button>
                <button
                  onClick={handleOpenAdd}
                  className="btn-secondary !py-2 !px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-teal-400" />
                  <span>Add Class Manually</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* 1. MANUAL ADD / EDIT CLASS MODAL */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isClassModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="clay-card w-full max-w-lg p-6 space-y-5 relative max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">
                      {editingClassId ? "Edit Class Session" : "Add Class Session"}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">Set lecture slot and room details</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsClassModalOpen(false)}
                  className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--surface-2)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {classFormError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{classFormError}</span>
                </div>
              )}

              <form onSubmit={handleSaveClass} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Day of Week */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Day of Week
                    </label>
                    <select
                      value={classForm.day_of_week}
                      onChange={(e) => setClassForm({ ...classForm, day_of_week: Number(e.target.value) })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500"
                    >
                      {DAYS.filter((d) => d.id >= 0).map((d) => (
                        <option key={d.id} value={d.id} className="bg-[var(--bg-app)] text-[var(--text-primary)]">
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Subject Code */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Subject Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. CS-401"
                      value={classForm.subject_code}
                      onChange={(e) => setClassForm({ ...classForm, subject_code: e.target.value })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                    />
                  </div>
                </div>

                {/* Subject Name */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Course / Subject Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Distributed Operating Systems"
                    value={classForm.subject_name}
                    onChange={(e) => setClassForm({ ...classForm, subject_name: e.target.value })}
                    required
                    className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Faculty */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Faculty / Instructor
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Dr. Arvind Mehta"
                      value={classForm.faculty_name}
                      onChange={(e) => setClassForm({ ...classForm, faculty_name: e.target.value })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500"
                    />
                  </div>

                  {/* Room */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Room / Lab Location
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. LH-302 / Lab 4"
                      value={classForm.room}
                      onChange={(e) => setClassForm({ ...classForm, room: e.target.value })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Start Time */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Start Time (24h)
                    </label>
                    <input
                      type="time"
                      value={classForm.start_time}
                      onChange={(e) => setClassForm({ ...classForm, start_time: e.target.value })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                    />
                  </div>

                  {/* End Time */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      End Time (24h)
                    </label>
                    <input
                      type="time"
                      value={classForm.end_time}
                      onChange={(e) => setClassForm({ ...classForm, end_time: e.target.value })}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-teal-500 font-mono"
                    />
                  </div>
                </div>

                {/* Color Tag Picker */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                    Card Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    {COLOR_PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setClassForm({ ...classForm, color_tag: c })}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                          classForm.color_tag === c ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--bg-card)] scale-110" : "opacity-75 hover:opacity-100"
                        }`}
                      >
                        {classForm.color_tag === c && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit / Cancel Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setIsClassModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-2)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingClass}
                    className="btn-primary !py-2 !px-5 text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    {savingClass && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingClassId ? "Save Changes" : "Add to Timetable"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* 2. UPLOAD TIMETABLE IMAGE & CHATGPT VISION SCANNER MODAL */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isUploadModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="clay-card w-full max-w-3xl p-6 sm:p-8 space-y-6 relative max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-teal-500 to-pink-500 text-white shadow-lg shadow-teal-500/20">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">
                      ChatGPT Timetable Vision Scanner
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Upload a photo or screenshot of your weekly timetable to set up your schedule automatically.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsUploadModalOpen(false)}
                  className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--surface-2)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Status or Error Notice */}
              {scanError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span className="flex-1">{scanError}</span>
                </div>
              )}

              {scanMessage && !scanError && (
                <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>{scanMessage}</span>
                </div>
              )}

              {/* API Key Configuration Section (Shown if key not saved, or can be toggled) */}
              {(!hasSavedKey || aiKeyInput) && (
                <div className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        OpenAI API Key (ChatGPT Vision)
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      Powers GPT-4o-mini schedule OCR
                    </span>
                  </div>

                  <div className="relative">
                    <input
                      type={showKeyText ? "text" : "password"}
                      placeholder="sk-proj-..."
                      value={aiKeyInput}
                      onChange={(e) => setAiKeyInput(e.target.value)}
                      className="w-full bg-[var(--surface-1)] border border-[var(--border-subtle)] focus:border-teal-500 rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] font-mono outline-none pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKeyText(!showKeyText)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showKeyText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveKeyToVault}
                      onChange={(e) => setSaveKeyToVault(e.target.checked)}
                      className="rounded accent-teal-500"
                    />
                    <span>Save key in local encrypted vault so you don't need to re-enter it.</span>
                  </label>
                </div>
              )}

              {/* File Upload Zone */}
              {!previewUrl ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[var(--border-subtle)] hover:border-teal-500/50 rounded-3xl p-8 text-center cursor-pointer transition-all bg-[var(--surface-1)] hover:bg-[var(--surface-2)] group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="w-14 h-14 rounded-2xl bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                    <Upload className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    Click to browse or drag and drop timetable photo
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Supports PNG, JPG, or WEBP screenshots of your college schedule
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Thumbnail Preview */}
                  <div className="relative rounded-2xl overflow-hidden border border-[var(--border-subtle)] max-h-56 bg-black flex items-center justify-center">
                    <img
                      src={previewUrl}
                      alt="Timetable Preview"
                      className="max-h-56 w-auto object-contain"
                    />
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl(null);
                        setDetectedSessions([]);
                        setScanError(null);
                      }}
                      className="absolute top-3 right-3 p-1.5 rounded-xl bg-black/70 hover:bg-black text-white text-xs backdrop-blur-sm cursor-pointer"
                      title="Choose different image"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scan Trigger */}
                  {detectedSessions.length === 0 && (
                    <div className="flex justify-end gap-3">
                      <button
                        onClick={() => {
                          setSelectedFile(null);
                          setPreviewUrl(null);
                        }}
                        className="btn-secondary !py-2 !px-4 text-xs font-semibold cursor-pointer"
                      >
                        Change Image
                      </button>
                      <button
                        onClick={handleStartScan}
                        disabled={isScanning}
                        className="btn-primary !py-2 !px-5 text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        {isScanning ? (
                          <>
                            <RotateCw className="w-4 h-4 animate-spin text-white" />
                            <span>Analyzing with ChatGPT Vision...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 text-pink-300" />
                            <span>Scan with ChatGPT Vision</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Editable Schedule Review Table */}
              {detectedSessions.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Extracted Weekly Sessions ({detectedSessions.length})
                    </h4>
                    <button
                      onClick={handleAddDetectedRow}
                      className="text-xs text-teal-400 hover:text-teal-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Slot</span>
                    </button>
                  </div>

                  <div className="border border-[var(--border-subtle)] rounded-2xl overflow-x-auto max-h-64">
                    <table className="w-full text-left text-xs text-[var(--text-primary)]">
                      <thead className="bg-[var(--surface-2)] text-[var(--text-muted)] font-mono text-[10px] uppercase">
                        <tr>
                          <th className="p-2.5">Day</th>
                          <th className="p-2.5">Subject Name</th>
                          <th className="p-2.5">Code</th>
                          <th className="p-2.5">Room</th>
                          <th className="p-2.5">Faculty</th>
                          <th className="p-2.5">Start</th>
                          <th className="p-2.5">End</th>
                          <th className="p-2.5 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
                        {detectedSessions.map((slot, idx) => (
                          <tr key={idx} className="hover:bg-[var(--surface-1)] transition-colors">
                            <td className="p-2">
                              <select
                                value={slot.day_of_week}
                                onChange={(e) => handleUpdateDetectedField(idx, "day_of_week", Number(e.target.value))}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none"
                              >
                                {DAYS.filter((d) => d.id >= 0).map((d) => (
                                  <option key={d.id} value={d.id} className="bg-[var(--bg-app)] text-[var(--text-primary)]">
                                    {d.short}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={slot.subject_name}
                                onChange={(e) => handleUpdateDetectedField(idx, "subject_name", e.target.value)}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none w-36 sm:w-44"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={slot.subject_code}
                                onChange={(e) => handleUpdateDetectedField(idx, "subject_code", e.target.value)}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none w-20 font-mono"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={slot.room}
                                onChange={(e) => handleUpdateDetectedField(idx, "room", e.target.value)}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none w-20"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={slot.faculty_name}
                                onChange={(e) => handleUpdateDetectedField(idx, "faculty_name", e.target.value)}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none w-24"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={slot.start_time}
                                onChange={(e) => handleUpdateDetectedField(idx, "start_time", e.target.value)}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none w-16 font-mono"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={slot.end_time}
                                onChange={(e) => handleUpdateDetectedField(idx, "end_time", e.target.value)}
                                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] outline-none w-16 font-mono"
                              />
                            </td>
                            <td className="p-2 text-center">
                              <button
                                onClick={() => handleDeleteDetectedRow(idx)}
                                className="p-1 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                                title="Remove slot"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Apply Buttons */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Review all extracted rows. Any adjustments made here will be applied directly.
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleApplyScannedSchedule(false)}
                        disabled={savingClass}
                        className="btn-secondary !py-2 !px-4 text-xs font-semibold cursor-pointer"
                      >
                        Append to Schedule
                      </button>
                      <button
                        onClick={() => handleApplyScannedSchedule(true)}
                        disabled={savingClass}
                        className="btn-primary !py-2 !px-5 text-xs font-bold shadow-lg shadow-teal-500/20 cursor-pointer"
                      >
                        {savingClass ? "Saving..." : "Replace Weekly Schedule"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default TimetableModule;
