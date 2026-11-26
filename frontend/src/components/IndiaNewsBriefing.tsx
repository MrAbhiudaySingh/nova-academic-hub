import React, { useState } from "react";
import { motion } from "motion/react";
import { 
  ExternalLink, 
  Sparkles, 
  RotateCw, 
  Globe
} from "lucide-react";
import type { NewsItem, AIBriefing } from "../api";
import { api } from "../api";

interface IndiaNewsBriefingProps {
  news: NewsItem[];
  initialBriefing?: AIBriefing | null;
}

export const IndiaNewsBriefing: React.FC<IndiaNewsBriefingProps> = ({ 
  news, 
  initialBriefing 
}) => {
  const [briefing, setBriefing] = useState<AIBriefing | null>(initialBriefing || null);
  const [generatingBrief, setGeneratingBrief] = useState<boolean>(false);
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const categories = ["all", "Tech & Science", "Education", "Economy", "National"];

  const filteredNews = news.filter((item) => {
    if (activeCategory === "all") return true;
    return item.category.toLowerCase().includes(activeCategory.toLowerCase());
  });

  const handleGenerateBrief = async () => {
    setGeneratingBrief(true);
    try {
      const res = await api.getAIBriefing();
      setBriefing(res);
    } catch (err) {
      console.error("AI briefing error", err);
    } finally {
      setGeneratingBrief(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Daily Executive Briefing Hero Card */}
      <div className="glass-panel p-6 rounded-3xl border border-teal-500/30 bg-gradient-to-br from-teal-950/30 via-slate-900/60 to-amber-950/20 relative overflow-hidden shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-teal-500 to-pink-500 text-[var(--text-primary)] shadow-md shadow-teal-500/30">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <span>AI Daily Intelligence Brief</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  {briefing?.powered_by?.includes("Gemini") ? "Gemini 1.5 Flash" : "Local AI Engine"}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                30-second multi-source digest of your timetable, emails, attendance, and India news
              </p>
            </div>
          </div>

          <button
            onClick={handleGenerateBrief}
            disabled={generatingBrief}
            className="btn-primary !py-2 !px-3.5 text-xs self-start sm:self-auto"
          >
            <RotateCw className={`w-3.5 h-3.5 ${generatingBrief ? "animate-spin" : ""}`} />
            <span>{generatingBrief ? "Synthesizing..." : "Refresh AI Brief"}</span>
          </button>
        </div>

        {/* AI Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          {briefing?.highlights ? (
            briefing.highlights.map((h, i) => (
              <div 
                key={i} 
                className="p-3.5 rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] hover:border-teal-500/30 transition-all"
              >
                <span className="text-xs font-bold text-teal-300 block mb-1">
                  {h.label}
                </span>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-normal">
                  {h.text}
                </p>
              </div>
            ))
          ) : (
            <div className="col-span-2 py-4 text-center">
              <button
                onClick={handleGenerateBrief}
                className="text-xs text-teal-400 hover:text-teal-300 underline font-mono"
              >
                Click to generate today's AI synthesis brief
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Daily Important News of India Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-teal-400" />
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <span>India Daily Briefing</span>
              <span className="text-xs font-mono text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20">
                🇮🇳 Live
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily important updates in Technology, Education, and National Economy
            </p>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeCategory === cat
                  ? "bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm"
                  : "bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
              }`}
            >
              {cat === "all" ? "All Headlines" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* News Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredNews.map((item) => (
          <motion.a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ y: -2 }}
            className="glass-card p-4.5 rounded-2xl flex flex-col justify-between space-y-3 group hover:border-teal-500/40 transition-all"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="badge badge-teal !py-0.2 !px-2 text-[10px]">
                  {item.category}
                </span>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">
                  {item.published}
                </span>
              </div>

              <h4 className="text-sm font-bold text-[var(--text-primary)] group-hover:text-teal-300 transition-colors line-clamp-2">
                {item.title}
              </h4>

              <p className="text-xs text-[var(--text-secondary)] mt-1.5 line-clamp-2 leading-relaxed">
                {item.summary}
              </p>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span className="truncate max-w-[180px] font-mono">{item.source}</span>
              <span className="text-teal-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1 font-medium">
                Read <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </motion.a>
        ))}
      </div>
    </div>
  );
};
