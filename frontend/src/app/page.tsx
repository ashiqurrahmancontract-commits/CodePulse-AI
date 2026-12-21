"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Binary,
  Boxes,
  Clock3,
  Gauge,
  MousePointerClick,
  Sparkles,
  Waypoints,
} from "lucide-react";
import CodePanel from "@/components/CodePanel";
import HistorySidebar from "@/components/HistorySidebar";
import MermaidCanvas from "@/components/MermaidCanvas";
import Navbar, { SAMPLE_PROMPTS } from "@/components/Navbar";
import {
  ApiError,
  deleteGeneration,
  fetchHistory,
  generateCode,
  type Generation,
} from "@/lib/api";
import type { AgentState } from "@/lib/types";

const DEMO_PROMPTS = [
  {
    icon: Gauge,
    title: "Token Bucket Rate Limiter",
    complexity: "O(1) per request",
    prompt:
      "Implement a thread-safe token bucket rate limiter in Python. The class should accept a capacity and a refill rate, refill tokens based on elapsed time, and expose an allow() method. Include type hints and a usage example.",
  },
  {
    icon: Boxes,
    title: "LRU Cache from Scratch",
    complexity: "O(1) average",
    prompt:
      "Implement an LRU cache from scratch in Python using an OrderedDict with get and put operations, automatic capacity eviction of the least recently used entry, and O(1) average time complexity. Include type hints and a usage example.",
  },
  {
    icon: Binary,
    title: "Binary Search with Edge Cases",
    complexity: "O(log n)",
    prompt:
      "Implement an iterative binary search function over a sorted list that returns the index of the target, returns -1 when the target is absent, and handles empty lists and out-of-range targets cleanly. Include type hints and a usage example.",
  },
];

const INITIAL_AGENT: AgentState = {
  phase: "idle",
  message: "Awaiting input — describe an algorithm to begin.",
  attempts: 0,
};

export default function StudioPage() {
  const [generation, setGeneration] = useState<Generation | null>(null);
  const [history, setHistory] = useState<Generation[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [agent, setAgent] = useState<AgentState>(INITIAL_AGENT);
  const historyEndRef = useRef<HTMLDivElement>(null);

  const refreshHistory = useCallback(async () => {
    try {
      const items = await fetchHistory();
      setHistory(items);
      return items;
    } catch {
      // History is a convenience; a transient failure must not break the studio.
      return [];
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // Restore the most recent generation so a browser refresh does not lose the
  // workspace the user was working in.
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      const items = await refreshHistory();
      if (cancelled || items.length === 0) return;
      const latest = items[0];
      setGeneration(latest);
      const latency = (latest.latency_ms / 1000).toFixed(1);
      setAgent({
        phase: latest.status === "VERIFIED" ? "verified" : "failed",
        message:
          latest.attempts_count > 1
            ? `Restored · self-healed on attempt ${latest.attempts_count} · ${latency}s`
            : `Restored · verified in ${latency}s · 1st pass`,
        attempts: latest.attempts_count,
        latencyMs: latest.latency_ms,
      });
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, [refreshHistory]);

  const runPrompt = useCallback(
    async (prompt: string) => {
      setBusy(true);
      setSelectedLine(null);
      setAgent({
        phase: "thinking",
        message: "Reasoning over the requirement and drafting an implementation…",
        attempts: 0,
      });

      // Give the UI a beat to paint the "Thinking" state before the LLM call.
      const thinkingTimer = window.setTimeout(() => {
        setAgent((prev) =>
          prev.phase === "thinking"
            ? { ...prev, phase: "validating", message: "Validating generated source with ast.parse()…" }
            : prev,
        );
      }, 450);

      try {
        const result = await generateCode(prompt);
        window.clearTimeout(thinkingTimer);

        const selfHealed = result.attempts_count > 1;
        const latency = (result.latency_ms / 1000).toFixed(1);

        setGeneration(result);
        setAgent({
          phase: result.status === "VERIFIED" ? "verified" : "failed",
          message:
            result.status === "VERIFIED"
              ? selfHealed
                ? `Self-Healed · fixed on attempt ${result.attempts_count} · ${latency}s`
                : `Verified in ${latency}s · 1st pass`
              : `Could not reach a verified state after ${result.attempts_count} attempts · ${latency}s`,
          attempts: result.attempts_count,
          latencyMs: result.latency_ms,
        });

        await refreshHistory();
        historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
      } catch (error) {
        window.clearTimeout(thinkingTimer);
        const message =
          error instanceof ApiError
            ? error.message
            : "The generation pipeline failed unexpectedly.";
        setAgent({
          phase: "error",
          message,
          attempts: 0,
        });
      } finally {
        setBusy(false);
      }
    },
    [refreshHistory],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await deleteGeneration(id);
        setHistory((prev) => prev.filter((item) => item.id !== id));
        if (generation?.id === id) {
          setGeneration(null);
          setSelectedLine(null);
          setAgent(INITIAL_AGENT);
        }
      } catch (error) {
        const message =
          error instanceof ApiError ? error.message : "Could not delete the record.";
        setAgent({ phase: "error", message, attempts: 0 });
      }
    },
    [generation?.id],
  );

  const handleSelectHistory = useCallback((item: Generation) => {
    setGeneration(item);
    setSelectedLine(null);
    const latency = (item.latency_ms / 1000).toFixed(1);
    setAgent({
      phase: item.status === "VERIFIED" ? "verified" : "failed",
      message:
        item.attempts_count > 1
          ? `Restored · self-healed on attempt ${item.attempts_count} · ${latency}s`
          : `Restored · verified in ${latency}s · 1st pass`,
      attempts: item.attempts_count,
      latencyMs: item.latency_ms,
    });
  }, []);

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-obsidian">
      <Navbar
        agent={agent}
        busy={busy}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onSubmit={runPrompt}
      />

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <HistorySidebar
            generations={history}
            activeId={generation?.id ?? null}
            loading={historyLoading}
            onSelect={handleSelectHistory}
            onDelete={handleDelete}
          />
        )}

        {generation ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-2">
            <div className="min-h-0 border-b border-hairline xl:border-b-0 xl:border-r">
              <CodePanel
                generation={generation}
                selectedLine={selectedLine}
                onSelectLine={setSelectedLine}
              />
            </div>
            <div className="min-h-0">
              <MermaidCanvas mermaidCode={generation.mermaid_code} />
            </div>
          </div>
        ) : (
          <EmptyState
            busy={busy}
            onRun={runPrompt}
            hasHistory={history.length > 0}
          />
        )}
      </div>

      <div ref={historyEndRef} className="sr-only" aria-hidden="true" />
    </main>
  );
}

function EmptyState({
  busy,
  onRun,
  hasHistory,
}: {
  busy: boolean;
  onRun: (prompt: string) => void;
  hasHistory: boolean;
}) {
  return (
    <div className="blueprint-canvas relative flex min-h-0 flex-1 items-center justify-center overflow-auto px-6 py-10">
      <div className="relative w-full max-w-3xl animate-fade-rise">
        <div className="mb-9 text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#1f1f23] bg-[#101014] px-3 py-1.5">
            <Sparkles className="h-3 w-3 text-signal-amber" />
            <span className="font-mono text-2xs uppercase tracking-[0.16em] text-[#8a8a94]">
              AST-verified generation
            </span>
          </div>

          <h1 className="text-[30px] font-semibold leading-[1.15] tracking-tightest text-[#ededf2] sm:text-[36px]">
            Design software at the speed of thought.
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-[14px] leading-relaxed text-[#7a7a86]">
            Every generation is validated against Python&apos;s own parser before
            it reaches you. Syntax errors are repaired autonomously, then you get
            clean code, a live architecture diagram and line-by-line reasoning.
          </p>
        </div>

        <div className="mb-4 flex items-center justify-center gap-2">
          <Waypoints className="h-3 w-3 text-[#4a4a54]" />
          <span className="panel-title">One-Click Demo Prompts</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {DEMO_PROMPTS.map((demo, index) => {
            const Icon = demo.icon;
            return (
              <button
                key={demo.title}
                type="button"
                disabled={busy}
                onClick={() => onRun(demo.prompt)}
                style={{ animationDelay: `${index * 70}ms` }}
                className="group animate-fade-rise rounded-xl border border-[#1f1f23] bg-[#0e0e12]/90 p-4 text-left backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-signal-blue/35 hover:bg-[#111117] hover:shadow-[0_0_0_1px_rgba(59,130,246,0.14),0_20px_50px_-26px_rgba(59,130,246,0.5)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#232329] bg-[#141419] transition-colors duration-300 group-hover:border-signal-blue/35 group-hover:bg-signal-blue/10">
                    <Icon className="h-4 w-4 text-[#7a7a86] transition-colors duration-300 group-hover:text-signal-blue" />
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 -translate-x-1 text-[#33333b] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                </div>

                <div className="text-[13px] font-medium leading-snug text-[#dcdce2]">
                  {demo.title}
                </div>
                <div className="mt-1.5 font-mono text-2xs text-[#5a5a64]">
                  {demo.complexity}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <Feature
            icon={MousePointerClick}
            title="Click to explain"
            body="Every line is annotated with what it does and why."
          />
          <Feature
            icon={Boxes}
            title="Live architecture"
            body="A Mermaid blueprint that zooms and exports to SVG."
          />
          <Feature
            icon={Clock3}
            title="Self-healing loop"
            body="Up to three AST-driven repair attempts, transparently."
          />
        </div>

        {hasHistory && (
          <p className="mt-8 text-center font-mono text-2xs text-[#45454e]">
            Your previous generations are preserved in the history sidebar.
          </p>
        )}
      </div>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-[#161619] bg-[#0c0c0f]/70 px-3 py-3 backdrop-blur-sm">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4a4a54]" />
      <div>
        <div className="text-[12px] font-medium text-[#a8a8b2]">{title}</div>
        <div className="mt-0.5 text-[11.5px] leading-relaxed text-[#5a5a64]">
          {body}
        </div>
      </div>
    </div>
  );
}
