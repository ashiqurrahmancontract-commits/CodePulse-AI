"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  History,
  Loader2,
  Trash2,
  XCircle,
} from "lucide-react";
import type { Generation } from "@/lib/api";

interface HistorySidebarProps {
  generations: Generation[];
  activeId: string | null;
  loading: boolean;
  onSelect: (generation: Generation) => void;
  onDelete: (id: string) => void;
}

function relativeTime(iso: string): string {
  const then = new Date(iso.endsWith("Z") ? iso : `${iso}Z`).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(then).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function HistorySidebar({
  generations,
  activeId,
  loading,
  onSelect,
  onDelete,
}: HistorySidebarProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmingId) return;
    const timer = window.setTimeout(() => setConfirmingId(null), 3000);
    return () => window.clearTimeout(timer);
  }, [confirmingId]);

  return (
    <aside className="flex h-full w-[288px] shrink-0 flex-col border-r border-hairline bg-[#0c0c0f]">
      <div className="flex items-center gap-2 border-b border-[#161619] px-4 py-3">
        <History className="h-3.5 w-3.5 text-[#5a5a64]" />
        <span className="panel-title">Session History</span>
        <span className="ml-auto font-mono text-2xs text-[#45454e]">
          {generations.length}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 font-mono text-2xs text-[#45454e]">
            <Loader2 className="h-3 w-3 animate-spin" />
            Loading history
          </div>
        ) : generations.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-[#1f1f23] bg-[#101014]">
              <History className="h-4 w-4 text-[#3d3d46]" />
            </div>
            <p className="font-mono text-2xs leading-relaxed text-[#5a5a64]">
              No generations yet.
              <br />
              Run a prompt to start a trail.
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {generations.map((generation) => {
              const isActive = generation.id === activeId;
              const isVerified = generation.status === "VERIFIED";
              const confirming = confirmingId === generation.id;

              return (
                <li key={generation.id}>
                  <div
                    className={`group relative rounded-lg border transition-all duration-200 ${
                      isActive
                        ? "border-signal-blue/30 bg-signal-blue/[0.07]"
                        : "border-transparent hover:border-[#232329] hover:bg-[#111115]"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-px rounded-full bg-signal-blue shadow-[0_0_8px_rgba(59,130,246,0.9)]" />
                    )}

                    <button
                      type="button"
                      onClick={() => onSelect(generation)}
                      className="w-full px-3 py-2.5 text-left"
                    >
                      <div className="flex items-start gap-2">
                        {isVerified ? (
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-signal-emerald/80" />
                        ) : (
                          <XCircle className="mt-0.5 h-3 w-3 shrink-0 text-signal-rose/80" />
                        )}
                        <span className="line-clamp-2 min-w-0 flex-1 text-[12px] leading-snug text-[#b8b8c1] transition-colors group-hover:text-[#e2e2e8]">
                          {generation.prompt}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-2 pl-5 font-mono text-2xs text-[#55555f]">
                        <span className="text-signal-amber/80">{generation.time_complexity}</span>
                        <span className="text-[#33333b]">·</span>
                        <span>{generation.latency_ms}ms</span>
                        <span className="text-[#33333b]">·</span>
                        <span>{relativeTime(generation.created_at)}</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirming) {
                          onDelete(generation.id);
                          setConfirmingId(null);
                        } else {
                          setConfirmingId(generation.id);
                        }
                      }}
                      aria-label="Delete generation"
                      className={`absolute right-2 top-2.5 rounded-md border p-1 transition-all duration-200 ${
                        confirming
                          ? "border-signal-rose/40 bg-signal-rose/15 text-signal-rose"
                          : "border-transparent text-[#45454e] opacity-0 hover:border-[#2c2c35] hover:bg-[#1a1a1f] hover:text-[#fda4af] group-hover:opacity-100 focus-visible:opacity-100"
                      }`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>

                    {confirming && (
                      <div className="mx-3 mb-2 rounded-md border border-signal-rose/25 bg-signal-rose/[0.08] px-2 py-1 font-mono text-2xs text-[#fda4af]">
                        Click again to confirm delete
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-[#161619] px-4 py-2.5">
        <div className="font-mono text-2xs leading-relaxed text-[#3d3d46]">
          Persisted locally · SQLite
        </div>
      </div>
    </aside>
  );
}
