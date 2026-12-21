# Product Requirements Document (PRD): CodePulse AI

## 1. Product Overview
**Product Name:** CodePulse AI  
**Tagline:** Self-Healing Interactive Code & Architecture Studio  
**Version:** 1.0.0 (MVP Production-Ready)  
**Target Audience:** Software Engineers, AI/ML Developers, Computer Science Students, and Technical Recruiters evaluating AI engineering capabilities.  

### 1.1 Vision & Purpose
CodePulse AI bridges the gap between raw LLM code generation and verifiable, understandable software engineering. Unlike standard AI chat interfaces that output unverified blocks of text, CodePulse AI generates clean Python code, deterministically validates its syntax via Abstract Syntax Tree (AST) parsing, automatically self-heals syntax errors before showing the output to the user, and renders a live interactive flowchart alongside line-by-line explanations.

### 1.2 Success Metrics (KPIs)
* **First-Pass / Self-Healed Accuracy:** 100% syntactically valid Python code delivered to the UI (via up to 3 internal self-correction retries).
* **End-to-End Generation Latency:** Under 4 seconds for standard algorithmic prompts.
* **User Engagement:** Users interact with at least 2 features per session (clicking lines for explanations, zooming/downloading diagrams, or viewing session history).

---

## 2. Core Features & User Stories

### 2.1 Prompt-to-Code & Architecture Generation
* **User Story:** As a developer, I want to enter a natural language problem statement or algorithmic requirement and receive clean Python code alongside a visual flowchart.
* **Acceptance Criteria:**
  * Input bar supports multi-line prompts and quick-start example chips.
  * Real-time status indicator reflects pipeline stages (`Thinking` -> `AST Validating` -> `Self-Healing` -> `Verified`).

### 2.2 Autonomous AST Verification & Self-Healing Loop
* **User Story:** As a user, I want the AI to automatically catch and fix any syntax errors in its generated code before displaying it to me.
* **Acceptance Criteria:**
  * Backend parses generated Python code using Python's native `ast.parse()`.
  * If a `SyntaxError` occurs, the backend feeds the exact line number and error message back to the LLM for automated repair (max 3 attempts).
  * UI displays an "Agent Telemetry Badge" showing how many attempts it took (e.g., `Verified on 1st attempt` or `Self-Healed after 1 retry`).

### 2.3 Interactive Split-Screen Studio UI
* **User Story:** As a user, I want a clean split-screen developer workspace with code on the left and an interactive architecture diagram on the right.
* **Acceptance Criteria:**
  * **Left Panel:** Line-numbered, syntax-highlighted code viewer with one-click Copy button and Complexity/Edge-Case summary cards.
  * **Right Panel:** Interactive Mermaid.js flowchart canvas supporting Zoom In, Zoom Out, Reset View, and Download as SVG.

### 2.4 Click-to-Explain Code Lines
* **User Story:** As a learner, I want to click on any line of generated code to see a concise explanation of what that line does and why it is needed.
* **Acceptance Criteria:**
  * Every line of generated code is clickable.
  * Clicking a line highlights it and opens a contextual explanation card below the editor without triggering a new LLM call (pre-computed in structured JSON output).

### 2.5 Persistent Session History (Database)
* **User Story:** As a user, I want my past generations saved in a database so I can revisit, inspect, or delete previous code and diagrams.
* **Acceptance Criteria:**
  * Sidebar drawer listing past prompts with timestamps, verification status, and time complexity.
  * Clicking a history item restores the exact code, flowchart, line explanations, and telemetry metadata.

---

## 3. UI/UX Design Guidelines
* **Theme:** Modern Dark Mode Developer Studio (`#09090B` background, `#18181B` elevated cards, `#27272A` borders, `#10B981` emerald accents for verified states, `#3B82F6` blue accents for active states).
* **Layout:** Full-viewport (`100vh`) responsive workspace with collapsible History Sidebar, Top Action Bar, and 50/50 Resizable or Fixed Split-Screen Panels.
* **Typography:** `Inter` or `Geist Sans` for UI controls; `JetBrains Mono` or `Fira Code` for code blocks and telemetry badges.

---

## 4. Out of Scope (v1.0)
* Multi-language code execution sandboxes (Docker execution is reserved for v2.0).
* Multi-user OAuth authentication (v1.0 uses a default workspace/session ID or local browser session token).
