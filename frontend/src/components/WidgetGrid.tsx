import React, { useEffect, useRef, useState } from "react";
import { LayoutGrid, Plus, RotateCcw, Check, X, GripVertical, ExternalLink, MoveDiagonal2, MonitorUp } from "lucide-react";
import {
  DEFAULT_LAYOUT, GAP_PX, GRID_COLS, MAX_H, MIN_W, ROW_PX, WIDGET_TITLES,
  clamp, loadLayout, moveWidget, saveLayout,
} from "./widgetLayout";
import type { WidgetId, WidgetSlot } from "./widgetLayout";

interface WidgetGridProps {
  views: Record<WidgetId, React.ReactNode>;
}

const electron = (window as any).electronAuth;

export const WidgetGrid: React.FC<WidgetGridProps> = ({ views }) => {
  const [layout, setLayout] = useState<WidgetSlot[]>(loadLayout);
  const [editing, setEditing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dragId, setDragId] = useState<WidgetId | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [onDesktop, setOnDesktop] = useState<string[]>([]);

  const refreshDesktop = () => electron?.listOpenWidgets?.().then((ids: string[]) => setOnDesktop(ids || []));
  const toggleDesktop = async (id: WidgetId) => {
    if (onDesktop.includes(id)) await electron.closeWidgetById(id);
    else await electron.openWidget(id);
    setTimeout(refreshDesktop, 300); // a window closing finishes just after the call returns
  };

  useEffect(() => saveLayout(layout), [layout]);
  useEffect(() => { refreshDesktop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const hidden = (Object.keys(WIDGET_TITLES) as WidgetId[]).filter((id) => !layout.some((s) => s.id === id));

  const update = (id: WidgetId, patch: Partial<WidgetSlot>) =>
    setLayout((l) => l.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  // Drag the corner handle: convert pointer movement into whole grid columns/rows
  const startResize = (e: React.PointerEvent, slot: WidgetSlot) => {
    e.preventDefault();
    e.stopPropagation();
    const grid = gridRef.current;
    if (!grid) return;
    const colPx = (grid.clientWidth - GAP_PX * (GRID_COLS - 1)) / GRID_COLS + GAP_PX;
    const rowPx = ROW_PX + GAP_PX;
    const x0 = e.clientX, y0 = e.clientY;
    const onMove = (ev: PointerEvent) => {
      update(slot.id, {
        w: clamp(slot.w + (ev.clientX - x0) / colPx, MIN_W, GRID_COLS),
        h: clamp(slot.h + (ev.clientY - y0) / rowPx, 1, MAX_H),
      });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {editing && (
          <>
            <span className="mr-auto text-xs text-[var(--text-muted)]">
              Drag a widget to move it · drag its corner to resize · × removes it
            </span>
            <div className="relative">
              <button
                onClick={() => setAddOpen((o) => !o)}
                disabled={hidden.length === 0}
                className="btn-secondary !py-1.5 !px-3 text-xs flex items-center gap-1.5 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" /> Add widget
              </button>
              {addOpen && hidden.length > 0 && (
                <div className="absolute right-0 mt-1 z-50 w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev)] shadow-2xl p-1">
                  {hidden.map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        const def = DEFAULT_LAYOUT.find((s) => s.id === id)!;
                        setLayout((l) => [...l, { ...def }]);
                        setAddOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                    >
                      {WIDGET_TITLES[id]}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => setLayout(DEFAULT_LAYOUT)}
              className="btn-secondary !py-1.5 !px-3 text-xs flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </>
        )}
        {electron?.openWidget && !editing && (
          <div className="relative">
            <button
              onClick={() => { setDesktopOpen((o) => !o); refreshDesktop(); }}
              aria-expanded={desktopOpen}
              className="btn-secondary !py-1.5 !px-3 text-xs flex items-center gap-1.5"
            >
              <MonitorUp className="w-3.5 h-3.5" /> Desktop widgets
              {onDesktop.length > 0 && (
                <span className="ml-0.5 rounded-full bg-teal-500/20 text-teal-300 px-1.5 text-[10px] font-mono">{onDesktop.length}</span>
              )}
            </button>
            {desktopOpen && (
              <div className="absolute right-0 mt-1 z-50 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev)] shadow-2xl p-2">
                <p className="px-2 pt-1 pb-2 text-[11px] text-[var(--text-muted)] leading-snug">
                  Turn a widget on to place it on your desktop as a glass tile. Drag it by its top edge; hover it to close.
                </p>
                {(Object.keys(WIDGET_TITLES) as WidgetId[]).map((id) => {
                  const on = onDesktop.includes(id);
                  return (
                    <button
                      key={id}
                      role="switch"
                      aria-checked={on}
                      onClick={() => toggleDesktop(id)}
                      className="w-full flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span className="truncate">{WIDGET_TITLES[id]}</span>
                      <span className={`relative w-8 h-[18px] rounded-full transition-colors shrink-0 ${on ? "bg-teal-500" : "bg-[var(--surface-3,rgba(255,255,255,0.15))]"}`}>
                        <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-[left] duration-150 ${on ? "left-[16px]" : "left-[2px]"}`} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <button
          onClick={() => { setEditing((v) => !v); setAddOpen(false); setDesktopOpen(false); }}
          className={`!py-1.5 !px-3 text-xs flex items-center gap-1.5 ${editing ? "btn-primary" : "btn-secondary"}`}
        >
          {editing ? <><Check className="w-3.5 h-3.5" /> Done</> : <><LayoutGrid className="w-3.5 h-3.5" /> Customise</>}
        </button>
      </div>

      {/* 12-column grid; each widget spans w columns × h rows (full width on small screens) */}
      <div
        ref={gridRef}
        className="grid grid-cols-12 [grid-auto-flow:row_dense]"
        style={{ gridAutoRows: `${ROW_PX}px`, gap: `${GAP_PX}px` }}
      >
        {layout.map((slot) => (
          <div
            key={slot.id}
            data-widget={slot.id}
            style={{ "--w": slot.w, gridRow: `span ${slot.h} / span ${slot.h}` } as React.CSSProperties}
            className={`relative min-w-0 col-span-12 lg:[grid-column:span_var(--w)_/_span_var(--w)] ${
              dragId === slot.id ? "opacity-40" : ""
            }`}
            draggable={editing}
            onDragStart={(e) => { setDragId(slot.id); e.dataTransfer.effectAllowed = "move"; }}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => { if (editing && dragId) e.preventDefault(); }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragId) setLayout((l) => moveWidget(l, dragId, slot.id));
              setDragId(null);
            }}
          >
            {views[slot.id]}

            {editing && (
              // Overlay blocks clicks into the widget while arranging
              <div className="absolute inset-0 z-30 rounded-[inherit] border-2 border-dashed border-teal-400/60 bg-black/20 cursor-move rounded-2xl">
                <div className="absolute top-2 left-2 right-2 flex items-center gap-1.5">
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-white bg-black/60 px-2 py-1 rounded-lg min-w-0">
                    <GripVertical className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{WIDGET_TITLES[slot.id]}</span>
                  </span>
                  <span className="ml-auto flex items-center gap-1">
                    {electron?.openWidget && (
                      <button
                        onClick={() => electron.openWidget(slot.id)}
                        title="Put this widget on your desktop"
                        aria-label={`Put ${WIDGET_TITLES[slot.id]} on the desktop`}
                        className="p-1.5 rounded-lg bg-black/60 text-teal-300 hover:bg-teal-600 hover:text-white cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => setLayout((l) => l.filter((s) => s.id !== slot.id))}
                      title="Remove widget"
                      aria-label={`Remove ${WIDGET_TITLES[slot.id]}`}
                      className="p-1.5 rounded-lg bg-black/60 text-rose-300 hover:bg-rose-600 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                </div>
                <div
                  onPointerDown={(e) => startResize(e, slot)}
                  title="Drag to resize"
                  aria-label={`Resize ${WIDGET_TITLES[slot.id]}`}
                  className="absolute bottom-1 right-1 p-1.5 rounded-lg bg-teal-600 text-white cursor-se-resize touch-none"
                >
                  <MoveDiagonal2 className="w-3.5 h-3.5" />
                </div>
                <span className="absolute bottom-2 left-2 text-[10px] font-mono text-white/80 bg-black/50 px-1.5 py-0.5 rounded">
                  {slot.w} × {slot.h}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {layout.length === 0 && (
        <p className="text-center text-sm text-[var(--text-muted)] py-10">
          No widgets on your home page. Click <strong>Customise</strong> → <strong>Add widget</strong>.
        </p>
      )}
    </div>
  );
};
