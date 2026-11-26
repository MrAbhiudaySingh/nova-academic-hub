// Home-page widget catalogue and the user's saved layout (order + size per widget; absent = removed).

export type WidgetId =
  | "kpi_emails" | "kpi_classes" | "kpi_alerts" | "kpi_tasks"
  | "schedule" | "attendance" | "focus" | "emails" | "deadlines"
  | "quick_actions" | "ask_nova" | "quote";

export interface WidgetSlot { id: WidgetId; w: number; h: number } // w: grid columns (of 12), h: grid rows

export const WIDGET_TITLES: Record<WidgetId, string> = {
  kpi_emails: "Unread Emails",
  kpi_classes: "Classes Today",
  kpi_alerts: "Priority Alerts",
  kpi_tasks: "Pending Tasks",
  schedule: "Today's Schedule",
  attendance: "Attendance",
  focus: "Today's Focus",
  emails: "Recent & Important Emails",
  deadlines: "Upcoming Deadlines",
  quick_actions: "Quick Actions",
  ask_nova: "Ask Nova",
  quote: "Today's Quote",
};

export const DEFAULT_LAYOUT: WidgetSlot[] = [
  { id: "kpi_emails", w: 3, h: 1 },
  { id: "kpi_classes", w: 3, h: 1 },
  { id: "kpi_alerts", w: 3, h: 1 },
  { id: "kpi_tasks", w: 3, h: 1 },
  { id: "schedule", w: 5, h: 4 },
  { id: "attendance", w: 3, h: 3 },
  { id: "focus", w: 4, h: 4 },
  { id: "quote", w: 3, h: 1 },
  { id: "emails", w: 6, h: 4 },
  { id: "deadlines", w: 6, h: 4 },
  { id: "quick_actions", w: 4, h: 3 },
  { id: "ask_nova", w: 8, h: 3 },
];

export const GRID_COLS = 12;
export const ROW_PX = 88;
export const GAP_PX = 16;
export const MIN_W = 2;
export const MAX_H = 8;

const STORAGE_KEY = "nova_home_layout_v1";

export function loadLayout(): WidgetSlot[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved)) {
      // drop unknown ids (from older versions) and clamp sizes
      return saved
        .filter((s) => s && s.id in WIDGET_TITLES)
        .map((s) => ({ id: s.id, w: clamp(s.w, MIN_W, GRID_COLS), h: clamp(s.h, 1, MAX_H) }));
    }
  } catch { /* corrupted value: fall back to default */ }
  return DEFAULT_LAYOUT;
}

export function saveLayout(layout: WidgetSlot[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
}

export function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, Math.round(Number(n) || lo)));
}

/** Move `from` widget to the position of `to` widget. */
export function moveWidget(layout: WidgetSlot[], from: WidgetId, to: WidgetId): WidgetSlot[] {
  if (from === to) return layout;
  const next = layout.filter((s) => s.id !== from);
  const moving = layout.find((s) => s.id === from);
  const idx = next.findIndex((s) => s.id === to);
  if (!moving || idx < 0) return layout;
  const toIdxOriginal = layout.findIndex((s) => s.id === to);
  const fromIdxOriginal = layout.findIndex((s) => s.id === from);
  next.splice(fromIdxOriginal < toIdxOriginal ? idx + 1 : idx, 0, moving);
  return next;
}
