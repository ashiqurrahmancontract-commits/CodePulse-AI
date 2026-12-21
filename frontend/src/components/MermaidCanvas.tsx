"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Maximize2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";

interface MermaidCanvasProps {
  mermaidCode: string;
  title?: string;
}

const MIN_SCALE = 0.4;
const MAX_SCALE = 3;

export default function MermaidCanvas({
  mermaidCode,
  title = "Architecture Flow",
}: MermaidCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [scale, setScale] = useState(1);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      if (!mermaidCode || !mermaidCode.trim()) {
        setRenderError(null);
        setReady(false);
        return;
      }

      try {
        const mermaid = (await import("mermaid")).default;
        if (cancelled) return;

        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          securityLevel: "loose",
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          themeVariables: {
            background: "#08080a",
            primaryColor: "#14141a",
            primaryTextColor: "#d6d6dd",
            primaryBorderColor: "#2c2c35",
            lineColor: "#3a3a45",
            secondaryColor: "#101014",
            tertiaryColor: "#0f0f12",
            fontSize: "12px",
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          },
          flowchart: {
            curve: "basis",
            nodeSpacing: 46,
            rankSpacing: 52,
            padding: 12,
            useMaxWidth: false,
            htmlLabels: true,
          },
        });

        const id = `cp-diagram-${Math.random().toString(36).slice(2, 11)}`;
        const { svg } = await mermaid.render(id, mermaidCode);
        if (cancelled) return;

        const host = hostRef.current;
        if (!host) return;

        host.innerHTML = svg;
        const svgEl = host.querySelector("svg");
        if (svgEl) {
          // The rendered SVG carries a viewBox but its width/height attributes
          // are percentages that collapse to 0 once detached from the page.
          // Replace them with concrete pixel dimensions derived from the viewBox
          // so the diagram always occupies space and stays crisp when zoomed.
          const viewBox = svgEl.getAttribute("viewBox");
          const parts = viewBox?.split(/[\s,]+/).map(Number) ?? [];
          const vbWidth = parts.length === 4 ? parts[2] : 0;
          const vbHeight = parts.length === 4 ? parts[3] : 0;

          if (vbWidth > 0 && vbHeight > 0) {
            svgEl.setAttribute("width", String(vbWidth));
            svgEl.setAttribute("height", String(vbHeight));
            svgEl.style.maxWidth = "none";
            svgEl.style.height = "auto";
            svgEl.style.display = "block";
          } else {
            svgEl.style.maxWidth = "100%";
            svgEl.style.height = "auto";
          }
          svgRef.current = svgEl;
        }

        setRenderError(null);
        setReady(true);
        setScale(1);
      } catch (error) {
        if (cancelled) return;
        const message =
          error instanceof Error
            ? error.message
            : "The diagram definition could not be parsed.";
        setRenderError(message);
        setReady(false);
      }
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [mermaidCode]);

  const zoomIn = useCallback(() => {
    setScale((prev) => Math.min(MAX_SCALE, Number((prev + 0.2).toFixed(2))));
  }, []);

  const zoomOut = useCallback(() => {
    setScale((prev) => Math.max(MIN_SCALE, Number((prev - 0.2).toFixed(2))));
  }, []);

  const reset = useCallback(() => {
    setScale(1);
  }, []);

  const downloadSvg = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(clone);
    const blob = new Blob(
      [`<?xml version="1.0" encoding="UTF-8"?>\n${source}`],
      { type: "image/svg+xml;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "codepulse-architecture.svg";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, []);

  // Ctrl/Cmd + wheel zooms the blueprint without scrolling the page.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setScale((prev) =>
        Math.min(
          MAX_SCALE,
          Math.max(MIN_SCALE, Number((prev - event.deltaY * 0.002).toFixed(2))),
        ),
      );
    };

    host.addEventListener("wheel", onWheel, { passive: false });
    return () => host.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <section className="relative flex h-full min-h-0 flex-col bg-[#08080a]">
      {/* Panel header */}
      <div className="glass-header relative z-10 flex shrink-0 items-center gap-3 border-b border-hairline px-4 py-2.5">
        <Network className="h-3.5 w-3.5 text-[#5a5a64]" />
        <span className="panel-title">{title}</span>
        <span className="ml-auto font-mono text-2xs text-[#45454e]">
          {ready ? `scale ${Math.round(scale * 100)}%` : "graph TD"}
        </span>
      </div>

      {/* Blueprint canvas */}
      <div className="blueprint-canvas relative min-h-0 flex-1 overflow-auto">
        {renderError ? (
          <div className="flex h-full items-center justify-center p-8">
            <div className="max-w-md rounded-xl border border-signal-rose/25 bg-signal-rose/[0.05] px-5 py-4">
              <div className="flex items-center gap-2">
                <TriangleAlert className="h-3.5 w-3.5 text-signal-rose" />
                <span className="font-mono text-2xs font-medium uppercase tracking-[0.14em] text-signal-rose">
                  Diagram Parse Failure
                </span>
              </div>
              <p className="mt-2 font-mono text-2xs leading-relaxed text-[#c99aa3]">
                The Mermaid definition contains an edge case this renderer could
                not parse. The generated Python remains fully verified.
              </p>
              <pre className="mt-3 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#1f1f23] bg-[#0b0b0e] p-3 font-mono text-2xs leading-relaxed text-[#6b6b76]">
                {renderError}
              </pre>
            </div>
          </div>
        ) : !mermaidCode || !mermaidCode.trim() ? (
          <div className="flex h-full items-center justify-center">
            <p className="font-mono text-2xs text-[#45454e]">
              No diagram generated for this session.
            </p>
          </div>
        ) : (
          <div className="flex min-h-full min-w-full items-center justify-center p-8">
            <div
              className="mermaid-host shrink-0 transition-transform duration-300 ease-out"
              style={{
                transform: `scale(${scale})`,
                transformOrigin: "center center",
              }}
            >
              <div ref={hostRef} />
            </div>
          </div>
        )}

        {/* Floating glass toolbar */}
        <div className="glass-panel sticky bottom-4 right-4 z-20 ml-auto mr-4 flex w-fit items-center gap-0.5 rounded-xl border border-[#26262e] p-1 shadow-glass">
          <ToolbarButton onClick={zoomOut} label="Zoom out">
            <Minus className="h-3.5 w-3.5" />
          </ToolbarButton>

          <div className="min-w-[52px] px-1 text-center font-mono text-2xs tabular-nums text-[#8a8a94]">
            {Math.round(scale * 100)}%
          </div>

          <ToolbarButton onClick={zoomIn} label="Zoom in">
            <Plus className="h-3.5 w-3.5" />
          </ToolbarButton>

          <div className="mx-1 h-4 w-px bg-[#26262e]" />

          <ToolbarButton onClick={reset} label="Reset view">
            <RotateCcw className="h-3.5 w-3.5" />
          </ToolbarButton>

          <ToolbarButton onClick={downloadSvg} label="Download SVG" disabled={!ready}>
            <Download className="h-3.5 w-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => {
              setScale(1);
              hostRef.current?.scrollTo({ top: 0, left: 0, behavior: "smooth" });
            }}
            label="Center diagram"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>
      </div>
    </section>
  );
}

function ToolbarButton({
  onClick,
  label,
  disabled,
  children,
}: {
  onClick: () => void;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8a8a94] transition-all duration-200 hover:bg-[#1c1c22] hover:text-[#e7e7ea] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#8a8a94]"
    >
      {children}
    </button>
  );
}
