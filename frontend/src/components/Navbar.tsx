"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Check,
  CornerDownLeft,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { AgentState } from "@/lib/types";

interface NavbarProps {
  agent: AgentState;
  onSubmit: (prompt: string) => void;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
  busy: boolean;
}

export const SAMPLE_PROMPTS = [
  {
    label: "Token Bucket Rate Limiter",
    prompt:
      "Implement a token bucket rate limiter class in Python with thread-safe refill, capacity enforcement, and allow() checks. Include type hints and a short usage example.",
  },
  {
    label: "LRU Cache from Scratch",
    prompt:
      "Implement an LRU cache from scratch in Python using an OrderedDict, with get and put operations, capacity eviction, and O(1) average time complexity.",
  },
  {
    label: "Binary Search with Edge Cases",
    prompt:
      "Implement a binary search function over a sorted list that returns the index of the target, handles empty lists and out-of-range targets cleanly, and uses iterative logic.",
  },
];

const PHASE_STYLES: Record<
  AgentState["phase"],
  { dot: string; text: string; ring: string; pulse: boolean }
> = {
  idle: {
    dot: "bg-[#5a5a64]",
    text: "text-[#8a8a94]",
    ring: "border-[#26262e] bg-[#121216]",
    pulse: false,
  },
  thinking: {
    dot: "bg-signal-blue",
    text: "text-[#9dbcf5]",
    ring: "border-signal-blue/30 bg-signal-blue/10",
    pulse: true,
  },
  validating: {
    dot: "bg-signal-blue",
    text: "text-[#9dbcf5]",
    ring: "border-signal-blue/30 bg-signal-blue/10",
    pulse: true,
  },
  healing: {
    dot: "bg-signal-amber",
    text: "text-[#f0c069]",
    ring: "border-signal-amber/30 bg-signal-amber/10",
    pulse: true,
  },
  verified: {
    dot: "bg-signal-emerald",
    text: "text-[#6ee7b7]",
    ring: "border-signal-emerald/30 bg-signal-emerald/10",
    pulse: false,
  },
  failed: {
    dot: "bg-signal-rose",
    text: "text-[#fda4af]",
    ring: "border-signal-rose/30 bg-signal-rose/10",
    pulse: false,
  },
  error: {
    dot: "bg-signal-rose",
    text: "text-[#fda4af]",
    ring: "border-signal-rose/30 bg-signal-rose/10",
    pulse: false,
  },
};

const PHASE_LABEL: Record<AgentState["phase"], string> = {
  idle: "Ready",
  thinking: "Thinking",
  validating: "AST Validating",
  healing: "Self-Healing",
  verified: "Verified",
  failed: "Failed",
  error: "Error",
};

function StatusPill({ agent }: { agent: AgentState }) {
  const style = PHASE_STYLES[agent.phase];
  const live = agent.phase === "thinking" || agent.phase === "validating" || agent.phase === "healing";

  return (
    <div
      className={`group relative flex items-center gap-2 rounded-full border ${style.ring} px-3 py-1.5 transition-all duration-500`}
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {live && (
          <span
            className={`absolute inline-flex h-full w-full rounded-full ${style.dot} opacity-70 animate-ping`}
          />
        )}
        <span
          className={`relative inline-flex h-1.5 w-1.5 rounded-full ${style.dot} ${
            live ? "animate-pulse-dot" : ""
          }`}
        />
      </span>

      <span
        className={`font-mono text-2xs font-medium uppercase tracking-[0.14em] transition-colors duration-500 ${style.text}`}
      >
        {PHASE_LABEL[agent.phase]}
      </span>

      {agent.phase === "verified" && agent.attempts > 0 && (
        <span className="hidden font-mono text-2xs text-[#5f6b64] sm:inline">
          {agent.attempts === 1 ? "· 1st pass" : `· healed ×${agent.attempts - 1}`}
        </span>
      )}
    </div>
  );
}

export default function Navbar({
  agent,
  onSubmit,
  onToggleSidebar,
  sidebarOpen,
  busy,
}: NavbarProps) {
  const [prompt, setPrompt] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Grow the textarea with its content, up to a comfortable ceiling.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [prompt]);

  const submit = () => {
    const value = prompt.trim();
    if (!value || busy) return;
    onSubmit(value);
  };

  return (
    <header className="glass-header sticky top-0 z-40 border-b border-hairline">
      <div className="flex items-center gap-4 px-4 py-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? "Collapse history" : "Expand history"}
          className="group flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#1f1f23] bg-[#101014] text-[#6b6b76] transition-all duration-200 hover:border-[#2c2c35] hover:text-[#d4d4da]"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-4 w-4 transition-transform duration-200" />
          ) : (
            <PanelLeftOpen className="h-4 w-4 transition-transform duration-200" />
          )}
        </button>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-signal-emerald/25 bg-gradient-to-br from-signal-emerald/15 to-transparent">
            <Activity className="h-4 w-4 text-signal-emerald" strokeWidth={2.2} />
            <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-signal-emerald shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
          </div>
          <div className="leading-none">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[13px] font-semibold tracking-tightest text-[#e7e7ea]">
                CodePulse
              </span>
              <span className="font-mono text-2xs uppercase tracking-[0.2em] text-signal-emerald/80">
                AI
              </span>
            </div>
            <div className="mt-1 hidden font-mono text-2xs tracking-[0.08em] text-[#5a5a64] lg:block">
              Self-Healing Code &amp; Architecture Studio
            </div>
          </div>
        </div>

        <StatusPill agent={agent} />

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden items-center gap-1.5 font-mono text-2xs text-[#4a4a54] xl:flex">
            <Radio className="h-3 w-3 text-signal-emerald/70" />
            <span>AST ENGINE</span>
            <span className="text-[#6b6b76]">READY</span>
          </div>
        </div>
      </div>

      {/* Prompt composer */}
      <div className="border-t border-[#161619] px-4 py-3">
        <div className="mx-auto max-w-[1400px]">
          <div className="group relative rounded-xl border border-[#22222a] bg-[#0d0d11] transition-all duration-300 focus-within:border-[#33333d] focus-within:shadow-[0_0_0_1px_rgba(59,130,246,0.18),0_18px_50px_-24px_rgba(0,0,0,0.9)]">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              spellCheck={false}
              placeholder="Describe the algorithm you want to build…  e.g. “Implement a token bucket rate limiter with thread-safe refill”"
              className="w-full resize-none bg-transparent px-4 pb-2 pt-3.5 font-mono text-[13px] leading-relaxed text-[#dcdce2] placeholder:text-[#45454e] focus:outline-none"
            />

            <div className="flex items-center justify-between gap-3 border-t border-[#161619] px-3 py-2">
              <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
                <span className="mono-label shrink-0">Quick start</span>
                <div className="flex items-center gap-1.5">
                  {SAMPLE_PROMPTS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setPrompt(sample.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="shrink-0 rounded-md border border-[#232329] bg-[#121216] px-2.5 py-1 font-mono text-2xs text-[#8a8a94] transition-all duration-200 hover:border-signal-blue/35 hover:bg-signal-blue/[0.07] hover:text-[#c9d8f7] disabled:opacity-40"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={submit}
                disabled={busy || !prompt.trim()}
                className="group/btn relative flex shrink-0 items-center gap-1.5 rounded-lg bg-[#e7e7ea] px-3 py-1.5 font-mono text-2xs font-semibold uppercase tracking-[0.1em] text-[#0a0a0c] transition-all duration-200 hover:bg-white disabled:cursor-not-allowed disabled:bg-[#232329] disabled:text-[#55555f]"
              >
                {busy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <CornerDownLeft className="h-3 w-3 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                )}
                {busy ? "Running" : "Run"}
              </button>
            </div>
          </div>

          {/* Live agent telemetry line */}
          <div className="mt-2 flex h-5 items-center gap-2 overflow-hidden">
            {agent.phase === "error" ? (
              <>
                <TriangleAlert className="h-3 w-3 shrink-0 text-signal-rose" />
                <span className="truncate font-mono text-2xs text-[#fda4af]">
                  {agent.message}
                </span>
              </>
            ) : agent.phase === "verified" ? (
              <>
                <Check className="h-3 w-3 shrink-0 text-signal-emerald" />
                <span className="animate-badge-reveal font-mono text-2xs text-[#6ee7b7]">
                  {agent.message}
                </span>
              </>
            ) : agent.phase === "healing" ? (
              <>
                <Sparkles className="h-3 w-3 shrink-0 animate-pulse-dot text-signal-amber" />
                <span className="truncate font-mono text-2xs text-[#f0c069]">
                  {agent.message}
                </span>
              </>
            ) : agent.phase === "thinking" || agent.phase === "validating" ? (
              <>
                <Loader2 className="h-3 w-3 shrink-0 animate-spin text-signal-blue" />
                <span className="truncate font-mono text-2xs text-[#9dbcf5]">
                  {agent.message}
                </span>
              </>
            ) : (
              <span className="truncate font-mono text-2xs text-[#45454e]">
                {agent.message}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
