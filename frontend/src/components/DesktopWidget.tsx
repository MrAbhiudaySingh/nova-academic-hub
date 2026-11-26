import React, { useEffect, useState } from "react";
import { X, Maximize2, RotateCw } from "lucide-react";
import { api } from "../api";
import type { OverviewData } from "../api";
import { MainDashboard } from "./MainDashboard";
import { WIDGET_TITLES } from "./widgetLayout";
import type { WidgetId } from "./widgetLayout";

const electron = (window as any).electronAuth;

// Gap between the invisible window edge and the tile, so the drop shadow has room to render
const SHADOW_GAP = 10;

/**
 * One home-page widget as a glass tile on the desktop (turned on from Home → "Desktop widgets").
 * The window is invisible, so the tile is clear glass: whatever is behind it shows through.
 * Drag it by the thin strip along its top edge: a drag region swallows the mouse wheel, so it can't cover the content.
 */
export const DesktopWidget: React.FC<{ id: WidgetId }> = ({ id }) => {
  const [data, setData] = useState<OverviewData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = `Nova · ${WIDGET_TITLES[id]}`;
    document.documentElement.classList.add("desktop-widget");
    const load = () =>
      api.getOverview().then((d) => { setData(d); setFailed(false); }).catch(() => setFailed(true));
    load();
    const t = setInterval(load, 60 * 1000);
    window.addEventListener("focus", load);
    return () => { clearInterval(t); window.removeEventListener("focus", load); };
  }, [id]);

  return (
    <div className="h-screen" style={{ padding: SHADOW_GAP }}>
      <div className="glass-tile group relative h-full overflow-hidden">
        <div aria-hidden="true" className="glass-sheen absolute inset-0 pointer-events-none" />

        {/* Move handle: top edge (inside the card's padding, so it never covers buttons) */}
        <div
          className="absolute top-0 left-0 right-16 h-3 z-30 cursor-move [-webkit-app-region:drag]"
          title="Drag to move"
          aria-hidden="true"
        />

        <div className="relative z-10 h-full">
          {data ? (
            <MainDashboard
              data={data}
              onlyWidget={id}
              onNavigate={(tab) => electron?.showMain?.(tab)}
              onToggleEmailRead={(eid) => api.toggleEmailRead(eid).catch(() => {})}
              onOpenSync={() => electron?.showMain?.()}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-white/85">
              <RotateCw className={`w-4 h-4 ${failed ? "" : "animate-spin"}`} />
              {failed ? "Nova isn't reachable. Retrying every minute." : "Loading…"}
            </div>
          )}
        </div>

        {/* Hover controls, like a phone widget's edit badges */}
        <div className="absolute top-2 right-2 z-40 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
          <button
            onClick={() => electron?.showMain?.()}
            title="Open Nova"
            aria-label="Open Nova"
            className="p-1.5 rounded-full bg-black/40 text-white/90 hover:bg-black/65 hover:text-white cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          <button
            onClick={() => electron?.closeWidget?.()}
            title="Remove from desktop"
            aria-label="Remove widget from desktop"
            className="p-1.5 rounded-full bg-black/40 text-white/90 hover:bg-rose-600 hover:text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
