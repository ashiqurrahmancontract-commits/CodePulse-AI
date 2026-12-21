import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: "#0A0A0C",
          50: "#0A0A0C",
          100: "#0F0F12",
          200: "#141418",
          300: "#1A1A1F",
          400: "#1F1F23",
          500: "#27272A",
          600: "#333338",
        },
        hairline: "#1F1F23",
        signal: {
          emerald: "#10B981",
          amber: "#F59E0B",
          blue: "#3B82F6",
          rose: "#F43F5E",
          violet: "#8B5CF6",
        },
      },
      fontFamily: {
        sans: ["Inter", "Geist", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      letterSpacing: {
        tightest: "-0.035em",
      },
      boxShadow: {
        "glow-emerald": "0 0 0 1px rgba(16,185,129,0.28), 0 0 24px -6px rgba(16,185,129,0.42)",
        "glow-amber": "0 0 0 1px rgba(245,158,11,0.28), 0 0 24px -6px rgba(245,158,11,0.42)",
        "glow-blue": "0 0 0 1px rgba(59,130,246,0.28), 0 0 24px -6px rgba(59,130,246,0.42)",
        "glass": "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 12px 40px -18px rgba(0,0,0,0.9)",
      },
      backgroundImage: {
        "dot-grid":
          "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.075) 1px, transparent 0)",
      },
      backgroundSize: {
        dots: "22px 22px",
      },
      keyframes: {
        "pulse-dot": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.45", transform: "scale(0.82)" },
        },
        "badge-reveal": {
          "0%": { opacity: "0", transform: "translateY(-4px) scale(0.96)", filter: "blur(3px)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)", filter: "blur(0)" },
        },
        "drawer-slide": {
          "0%": { opacity: "0", transform: "translateY(-10px)", maxHeight: "0" },
          "100%": { opacity: "1", transform: "translateY(0)", maxHeight: "260px" },
        },
        "fade-rise": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "scan-line": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "pulse-dot": "pulse-dot 1.6s ease-in-out infinite",
        "badge-reveal": "badge-reveal 420ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "drawer-slide": "drawer-slide 320ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "fade-rise": "fade-rise 360ms cubic-bezier(0.16, 1, 0.3, 1) both",
        shimmer: "shimmer 2.4s linear infinite",
        "spin-slow": "spin-slow 3.2s linear infinite",
        "scan-line": "scan-line 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
