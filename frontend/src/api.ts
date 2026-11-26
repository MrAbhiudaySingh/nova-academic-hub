const API_BASE = "http://localhost:8765/api";

export interface ClassSession {
  id: number;
  day_of_week: number;
  subject_name: string;
  subject_code: string;
  faculty_name: string;
  room: string;
  start_time: string;
  end_time: string;
  color_tag: string;
  status?: "completed" | "in_progress" | "upcoming" | string;
  minutes_left?: number;
  minutes_until?: number;
  progress_pct?: number;
  status_label?: string;
}

export interface AttendanceSubject {
  id: number;
  subject_name: string;
  subject_code: string;
  attended_hours: number;
  total_hours: number;
  percentage: number;
  min_req_percentage: number;
  status: "safe" | "warning" | "critical";
  can_bunk: number;
  must_attend: number;
  message: string;
  last_updated: string;
}

export interface MonthlyAttendance {
  month: string;
  attended_hours: number;
  total_hours: number;
  percentage: number;
  status: "safe" | "warning" | "critical";
}

export interface AttendanceSummary {
  overall_percentage: number;
  overall_status: "safe" | "warning" | "critical";
  total_attended: number;
  total_classes: number;
  shortfall_count: number;
  subjects: AttendanceSubject[];
  monthly?: MonthlyAttendance[];
}

export interface EmailItem {
  id: string;
  sender_name: string;
  sender_email: string;
  subject: string;
  snippet: string;
  received_at: string;
  is_urgent: number;
  category: string;
  is_read: number;
  action_required: string;
  has_attachments?: number;
  attachments?: string[];
  is_starred?: number;
}

export interface UpcomingEvent {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  location: string;
  source: string;
  badge_type: string;
}

export interface NewsItem {
  id: string;
  title: string;
  source: string;
  published: string;
  category: string;
  summary: string;
  url: string;
}

export interface AIBriefing {
  powered_by: string;
  highlights: { label: string; text: string }[];
}

export interface AccountService {
  service_id: "camu" | "outlook" | "gmail" | "chatgpt_web" | string;
  service_name: string;
  username: string;
  is_configured: boolean;
  status: string;
  last_error: string;
  last_sync_at: string;
  extra_params: Record<string, any>;
}

export interface TodoItem {
  id: number;
  text: string;
  done: number | boolean;
  priority: string;
  due_date: string;
  created_at?: string;
}

export interface SingleClassPayload {
  day_of_week: number;
  subject_name: string;
  subject_code: string;
  faculty_name?: string;
  room?: string;
  start_time: string;
  end_time: string;
  color_tag?: string;
}

export interface AttendanceSubjectPayload {
  subject_name: string;
  subject_code: string;
  attended_hours: number;
  total_hours: number;
  min_req_percentage?: number;
}

export interface OverviewData {
  today_classes: ClassSession[];
  ongoing_class: ClassSession | null;
  next_class: ClassSession | null;
  attendance_summary: AttendanceSummary;
  urgent_emails: EmailItem[];
  unread_emails_count?: number;
  upcoming_events: UpcomingEvent[];
  india_news: NewsItem[];
  accounts: AccountService[];
}

export const api = {
  async getOverview(): Promise<OverviewData> {
    const res = await fetch(`${API_BASE}/overview`);
    if (!res.ok) throw new Error("Failed to fetch overview");
    return res.json();
  },

  async getTimetable(day?: number): Promise<ClassSession[]> {
    const url = day !== undefined ? `${API_BASE}/timetable?day=${day}` : `${API_BASE}/timetable`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to fetch timetable");
    return res.json();
  },

  async getAttendance(target: number = 75.0): Promise<AttendanceSummary> {
    const res = await fetch(`${API_BASE}/attendance?target=${target}`);
    if (!res.ok) throw new Error("Failed to fetch attendance");
    return res.json();
  },

  async getEmails(urgentOnly: boolean = false): Promise<EmailItem[]> {
    const res = await fetch(`${API_BASE}/emails?urgent_only=${urgentOnly}`);
    if (!res.ok) throw new Error("Failed to fetch emails");
    return res.json();
  },

  async toggleEmailRead(emailId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/emails/${encodeURIComponent(emailId)}/toggle-read`, { method: "POST" });
    return res.ok;
  },

  async getEvents(): Promise<UpcomingEvent[]> {
    const res = await fetch(`${API_BASE}/events`);
    if (!res.ok) throw new Error("Failed to fetch events");
    return res.json();
  },

  async getNews(): Promise<NewsItem[]> {
    const res = await fetch(`${API_BASE}/news`);
    if (!res.ok) throw new Error("Failed to fetch India news");
    return res.json();
  },

  async getAIBriefing(): Promise<AIBriefing> {
    const res = await fetch(`${API_BASE}/ai/briefing`);
    if (!res.ok) throw new Error("Failed to generate AI briefing");
    return res.json();
  },

  async askAI(prompt: string): Promise<{ response: string; engine: string }> {
    const res = await fetch(`${API_BASE}/ai/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    if (!res.ok) throw new Error("AI request failed");
    return res.json();
  },

  async getAIKeyStatus(provider: string = "openai"): Promise<{ provider: string; is_configured: boolean; masked_key: string }> {
    const res = await fetch(`${API_BASE}/settings/ai-key?provider=${provider}`);
    if (!res.ok) throw new Error("Failed to fetch AI key status");
    return res.json();
  },

  async getAllAIKeysStatus(): Promise<{ openai: { is_configured: boolean; masked_key: string }; gemini: { is_configured: boolean; masked_key: string } }> {
    const res = await fetch(`${API_BASE}/settings/ai-keys`);
    if (!res.ok) throw new Error("Failed to fetch AI keys status");
    return res.json();
  },

  async saveAIKey(apiKey: string, provider: string = "openai") {
    const res = await fetch(`${API_BASE}/settings/ai-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, provider }),
    });
    if (!res.ok) throw new Error("Failed to save AI key");
    return res.json();
  },

  // -----------------
  // TO-DO LIST API
  // -----------------
  async getTodos(): Promise<TodoItem[]> {
    const res = await fetch(`${API_BASE}/todos`);
    if (!res.ok) throw new Error("Failed to fetch todos");
    return res.json();
  },

  async createTodo(text: string, priority: string = "normal", due_date: string = ""): Promise<TodoItem> {
    const res = await fetch(`${API_BASE}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, priority, due_date }),
    });
    if (!res.ok) throw new Error("Failed to create todo");
    return res.json();
  },

  async updateTodo(id: number, updates: { text?: string; done?: number | boolean; priority?: string; due_date?: string }): Promise<TodoItem> {
    const payload = {
      ...updates,
      done: updates.done !== undefined ? (updates.done ? 1 : 0) : undefined
    };
    const res = await fetch(`${API_BASE}/todos/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Failed to update todo");
    return res.json();
  },

  async deleteTodo(id: number): Promise<boolean> {
    const res = await fetch(`${API_BASE}/todos/${id}`, { method: "DELETE" });
    return res.ok;
  },

  async clearCompletedTodos(): Promise<{ success: boolean; cleared_count: number }> {
    const res = await fetch(`${API_BASE}/todos/clear-completed`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to clear completed todos");
    return res.json();
  },

  // -----------------
  // TIMETABLE EDITING API
  // -----------------
  async addClass(cls: SingleClassPayload): Promise<{ success: boolean; class: ClassSession }> {
    const res = await fetch(`${API_BASE}/timetable`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cls),
    });
    if (!res.ok) throw new Error("Failed to add class");
    return res.json();
  },

  async updateClass(id: number, cls: SingleClassPayload): Promise<{ success: boolean; class: ClassSession }> {
    const res = await fetch(`${API_BASE}/timetable/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cls),
    });
    if (!res.ok) throw new Error("Failed to update class");
    return res.json();
  },

  async deleteClass(id: number): Promise<boolean> {
    const res = await fetch(`${API_BASE}/timetable/${id}`, { method: "DELETE" });
    return res.ok;
  },

  async clearTimetable(): Promise<boolean> {
    const res = await fetch(`${API_BASE}/timetable`, { method: "DELETE" });
    return res.ok;
  },

  async uploadTimetableImage(
    file: File, 
    applyImmediately: boolean = false, 
    apiKey?: string
  ): Promise<{ success: boolean; needs_key?: boolean; message: string; engine?: string; sessions: SingleClassPayload[] }> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("apply_immediately", applyImmediately ? "true" : "false");
    if (apiKey) {
      formData.append("api_key", apiKey.trim());
    }

    const res = await fetch(`${API_BASE}/timetable/upload-image`, {
      method: "POST",
      body: formData,
    });
    const data = await res.json().catch(() => ({ success: false, message: "Upload network error" }));
    return data;
  },

  // -----------------
  // MANUAL ATTENDANCE API
  // -----------------
  async saveAttendanceSubject(sub: AttendanceSubjectPayload) {
    const res = await fetch(`${API_BASE}/attendance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub),
    });
    if (!res.ok) throw new Error("Failed to save attendance");
    return res.json();
  },

  async deleteAttendanceSubject(id: number) {
    const res = await fetch(`${API_BASE}/attendance/${id}`, { method: "DELETE" });
    return res.ok;
  },

  async batchSaveTimetable(classes: Omit<ClassSession, "id">[]) {
    const res = await fetch(`${API_BASE}/timetable/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classes }),
    });
    if (!res.ok) throw new Error("Batch save failed");
    return res.json();
  },

  async completeOnboarding(payload: any) {
    const res = await fetch(`${API_BASE}/auth/onboarding`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Onboarding failed" }));
      throw new Error(err.detail || "Onboarding failed");
    }
    return res.json();
  },

  async clearData() {
    const res = await fetch(`${API_BASE}/data/clear`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to clear data");
    return res.json();
  },

  async triggerSync(serviceId?: string) {
    const url = serviceId ? `${API_BASE}/sync?service_id=${serviceId}` : `${API_BASE}/sync`;
    const res = await fetch(url, { method: "POST" });
    if (!res.ok) throw new Error("Sync failed");
    return res.json();
  },

  async seedDemo() {
    const res = await fetch(`${API_BASE}/demo/seed`, { method: "POST" });
    if (!res.ok) throw new Error("Demo seed failed");
    return res.json();
  },

  async testAccount(serviceId: string, payload: { username: string; password: string; extra_params?: any }) {
    const res = await fetch(`${API_BASE}/accounts/${serviceId}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: "Connection test failed" }));
      return { success: false, message: err.detail || err.message || "Connection test failed" };
    }
    return res.json();
  },

  async saveAccount(serviceId: string, payload: { username: string; password: string; extra_params?: any }) {
    const res = await fetch(`${API_BASE}/accounts/${serviceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to save account" }));
      throw new Error(err.detail || "Failed to save account");
    }
    return res.json();
  },

  isDesktop(): boolean {
    return Boolean(typeof window !== "undefined" && (window as any).electronAuth?.isDesktopApp);
  },

  async loginWithGoogle(): Promise<{ success: boolean; email?: string; message?: string }> {
    const electron = (window as any).electronAuth;
    if (electron?.loginGoogle) {
      return await electron.loginGoogle();
    }
    return {
      success: false,
      message: "1-Click Google Sign-In requires Desktop App mode. Launch the app using 'Launch_Nova_App.bat' or 'npm run app'."
    };
  },

  async loginWithMicrosoft(loginHint?: string): Promise<{ success: boolean; email?: string; message?: string }> {
    const electron = (window as any).electronAuth;
    if (electron?.loginMicrosoft) {
      return await electron.loginMicrosoft(loginHint);
    }
    return {
      success: false,
      message: "1-Click Microsoft Sign-In requires Desktop App mode. Launch the app using 'Launch_Nova_App.bat' or 'npm run app'."
    };
  },

  async loginWithChatGPT(): Promise<{ success: boolean; message?: string }> {
    const electron = (window as any).electronAuth;
    if (electron?.loginChatGPT) {
      return await electron.loginChatGPT();
    }
    return {
      success: false,
      message: "1-Click Web ChatGPT connection requires Desktop App mode. Launch the app using 'Launch_Nova_App.bat' or 'npm run app'."
    };
  },

  async toggleStarEmail(id: string): Promise<{ success: boolean; email: { id: string; is_starred: number } }> {
    const res = await fetch(`${API_BASE}/emails/${encodeURIComponent(id)}/star`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to toggle star");
    return res.json();
  },

  async cleanupUnstarredEmails(forceAll: boolean = false): Promise<{ success: boolean; deleted_count: number }> {
    const res = await fetch(`${API_BASE}/emails/cleanup?force_all=${forceAll}`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to cleanup emails");
    return res.json();
  },

  async syncEmails(): Promise<{ success: boolean; synced_count: number; cleaned_count: number; message?: string }> {
    const res = await fetch(`${API_BASE}/emails/sync`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to sync emails");
    return res.json();
  },

  async loginWithCamu(portalUrl?: string): Promise<{ success: boolean; message?: string }> {
    const electron = (window as any).electronAuth;
    if (electron?.loginCamu) {
      return await electron.loginCamu(portalUrl);
    }
    return {
      success: false,
      message: "1-Click Camu Sign-In requires Desktop App mode. Launch the app using 'Launch_Nova_App.bat' or 'npm run app'."
    };
  },

  async quickSyncCamu(): Promise<{ success: boolean; message?: string; attendanceCount?: number; timetableCount?: number }> {
    const electron = (window as any).electronAuth;
    if (electron?.quickSyncCamu) {
      return await electron.quickSyncCamu();
    }
    return {
      success: false,
      message: "Quick Camu sync is available in Desktop App mode."
    };
  },

  async openCamuPortal(): Promise<{ success: boolean; message?: string }> {
    const electron = (window as any).electronAuth;
    if (electron?.openCamuPortal) {
      return await electron.openCamuPortal();
    }
    window.open("https://student.camu.in/v2/attendance", "_blank");
    return { success: true };
  }
};

/** Inbox-style label for an email timestamp: "10:20 AM", "Yesterday", "Mon", "Nov 3". */
export const formatReceived = (raw: string, full = false): string => {
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  if (full) return d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const now = new Date();
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000);
  if (days === 0) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};
