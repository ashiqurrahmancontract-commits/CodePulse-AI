"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Gauge,
  Layers,
  ScrollText,
  Sparkles,
  Timer,
  Zap,
} from "lucide-react";
import type { Generation } from "@/lib/api";
import { TOKEN_CLASS, tokenizeLine } from "@/lib/pythonTokens";

interface CodePanelProps {
  generation: Generation | null;
  selectedLine: number | null;
  onSelectLine: (line: number | null) => void;
}

/** Fixed row height — the code rows and the gutter rows share this value. */
const ROW_HEIGHT = 21;

function MetricCard({
  icon: Icon,
  label,
  value,
  tone = "neutral",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone?: "neutral" | "emerald" | "amber";
}) {
  const toneRing =
    tone === "emerald"
      ? "border-signal-emerald/25 bg-signal-emerald/[0.06]"
      : tone === "amber"
        ? "border-signal-amber/25 bg-signal-amber/[0.06]"
        : "border-[#1f1f23] bg-[#101014]";

  const toneText =
    tone === "emerald"
      ? "text-signal-emerald"
      : tone === "amber"
        ? "text-signal-amber"
        : "text-[#c9c9d2]";

  return (
    <div className={`rounded-lg border ${toneRing} px-3 py-2.5`}>
      <div className="flex items-center gap-1.5">
        <Icon
          className={`h-3 w-3 ${tone === "neutral" ? "text-[#5a5a64]" : toneText}`}
        />
        <span className="mono-label">{label}</span>
      </div>
      <div
        className={`mt-1.5 break-words font-mono text-[13px] leading-snug ${
          tone === "neutral" ? "text-[#e2e2e8]" : toneText
        }`}
      >
        {value}
      </div>
    </div>
  );
}

export default function CodePanel({
  generation,
  selectedLine,
  onSelectLine,
}: CodePanelProps) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!generation) return;
    try {
      await navigator.clipboard.writeText(generation.python_code);
    } catch {
      // Clipboard API can be blocked; fall back to a hidden textarea.
      const area = document.createElement("textarea");
      area.value = generation.python_code;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
  }, [generation]);

  const lines = useMemo(
    () => (generation ? generation.python_code.split("\n") : []),
    [generation],
  );

  const tokenized = useMemo(
    () => lines.map((line) => tokenizeLine(line)),
    [lines],
  );

  if (!generation) {
    return (
      <section className="flex h-full min-h-0 flex-col bg-[#0b0b0e]">
        <PanelHeader copied={copied} onCopy={handleCopy} disabled />
        <div className="flex min-h-0 flex-1 items-center justify-center px-6">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#1f1f23] bg-[#101014]">
              <ScrollText className="h-4 w-4 text-[#3d3d46]" />
            </div>
            <p className="font-mono text-2xs text-[#5a5a64]">
              No code loaded in the workspace.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const explanation =
    selectedLine !== null
      ? generation.line_explanations[String(selectedLine)]
      : undefined;
  const selfHealed = generation.attempts_count > 1;

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#0b0b0e]">
      <PanelHeader copied={copied} onCopy={handleCopy} />

      {/* Code body — every line is its own row so the gutter stays aligned. */}
      <div className="code-surface relative min-h-0 flex-1 overflow-auto">
        <div className="min-w-full py-3.5">
          {tokenized.map((tokens, index) => {
            const lineNumber = index + 1;
            const isActive = lineNumber === selectedLine;
            const hasExplanation =
              generation.line_explanations[String(lineNumber)] !== undefined;

            return (
              <div
                key={lineNumber}
                onClick={() => onSelectLine(isActive ? null : lineNumber)}
                style={{ height: ROW_HEIGHT }}
                className={`group relative flex cursor-pointer items-center pr-6 transition-colors duration-150 ${
                  isActive
                    ? "bg-signal-blue/[0.12]"
                    : "hover:bg-white/[0.035]"
                }`}
              >
                {/* Active glowing left border */}
                <span
                  className={`absolute left-0 h-full w-[2px] transition-all duration-200 ${
                    isActive
                      ? "bg-signal-blue opacity-100 shadow-[0_0_12px_rgba(59,130,246,0.9)]"
                      : "bg-signal-blue opacity-0"
                  }`}
                />

                {/* Line number gutter */}
                <span className="sticky left-0 z-10 flex w-[54px] shrink-0 items-center justify-end pr-3.5 bg-gradient-to-r from-[#0c0c0f] to-transparent">
                  <span
                    className={`font-mono text-[12px] leading-none tabular-nums transition-colors duration-150 ${
                      isActive
                        ? "text-signal-blue"
                        : hasExplanation
                          ? "text-[#4a4a54] group-hover:text-[#8a8a94]"
                          : "text-[#33333b] group-hover:text-[#5a5a64]"
                    }`}
                  >
                    {lineNumber}
                  </span>
                </span>

                {/* Code text */}
                <span className="whitespace-pre font-mono text-[13px] leading-none text-[#d6d6dd]">
                  {tokens.length === 0 ? (
                    " "
                  ) : (
                    tokens.map((token, tokenIndex) => (
                      <span
                        key={tokenIndex}
                        className={TOKEN_CLASS[token.type]}
                      >
                        {token.value}
                      </span>
                    ))
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Explanation drawer */}
      <div className="shrink-0 border-t border-[#161619]">
        {selectedLine !== null && explanation !== undefined ? (
          <div className="animate-drawer-slide overflow-hidden bg-signal-blue/[0.045]">
            <div className="flex items-start gap-3 px-4 py-3">
              <div className="mt-0.5 flex h-5 shrink-0 items-center rounded border border-signal-blue/30 bg-signal-blue/10 px-1.5 font-mono text-2xs text-[#9dbcf5]">
                L{selectedLine}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mono-label mb-1 text-signal-blue/70">
                  Line Explanation
                </div>
                <p className="text-[13px] leading-relaxed text-[#c3c9d6]">
                  {explanation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectLine(null)}
                className="shrink-0 rounded px-1.5 font-mono text-2xs text-[#5a5a64] transition-colors hover:text-[#c9c9d2]"
              >
                ESC
              </button>
            </div>
          </div>
        ) : selectedLine !== null ? (
          <div className="animate-drawer-slide overflow-hidden bg-[#101014]">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="flex h-5 shrink-0 items-center rounded border border-[#2c2c35] bg-[#16161b] px-1.5 font-mono text-2xs text-[#7a7a86]">
                L{selectedLine}
              </div>
              <p className="font-mono text-2xs text-[#5a5a64]">
                No explanation recorded for this line.
              </p>
              <button
                type="button"
                onClick={() => onSelectLine(null)}
                className="ml-auto shrink-0 rounded px-1.5 font-mono text-2xs text-[#5a5a64] transition-colors hover:text-[#c9c9d2]"
              >
                ESC
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 bg-[#0d0d11] px-4 py-2.5">
            <span className="font-mono text-2xs text-[#45454e]">
              Click any line number to inspect its explanation
            </span>
          </div>
        )}
      </div>

      {/* Telemetry badges */}
      <div className="shrink-0 border-t border-hairline bg-[#0c0c0f] p-3">
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          <MetricCard
            icon={Gauge}
            label="Time Complexity"
            value={generation.time_complexity}
            tone="amber"
          />
          <MetricCard
            icon={Layers}
            label="Space Complexity"
            value={generation.space_complexity}
            tone="amber"
          />
          <MetricCard
            icon={Zap}
            label="Verification"
            value={
              selfHealed
                ? `Self-healed · ${generation.attempts_count - 1} retr${
                    generation.attempts_count - 1 === 1 ? "y" : "ies"
                  }`
                : "Verified · 1st pass"
            }
            tone={selfHealed ? "amber" : "emerald"}
          />
          <MetricCard
            icon={Timer}
            label="Latency"
            value={`${generation.latency_ms} ms`}
            tone="emerald"
          />
        </div>

        <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#1f1f23] bg-[#101014] px-3 py-2.5">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-[#5a5a64]" />
          <div className="min-w-0 flex-1">
            <div className="mono-label mb-1">Edge Case Note</div>
            <p className="text-[13px] leading-relaxed text-[#b8b8c1]">
              {generation.edge_case_note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function PanelHeader({
  copied,
  onCopy,
  disabled,
}: {
  copied: boolean;
  onCopy: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-[#161619] bg-[#0c0c0f] px-4 py-2.5">
      <span className="panel-title">Verified Source</span>

      <div className="ml-auto flex items-center gap-2">
        <div className="flex items-center gap-1.5 font-mono text-2xs text-[#45454e]">
          <span className="h-1 w-1 rounded-full bg-[#33333b]" />
          python
        </div>

        <button
          type="button"
          onClick={onCopy}
          disabled={disabled}
          aria-label="Copy code"
          className={`group flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-2xs transition-all duration-200 disabled:opacity-40 ${
            copied
              ? "border-signal-emerald/35 bg-signal-emerald/10 text-signal-emerald"
              : "border-[#232329] bg-[#121216] text-[#8a8a94] hover:border-[#2f2f38] hover:text-[#d4d4da]"
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 animate-badge-reveal" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3 transition-transform duration-200 group-hover:scale-110" />
              Copy
            </>
          )}
        </button>
      </div>
    </div>
  );
}
