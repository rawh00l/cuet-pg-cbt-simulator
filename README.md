# CUET PG (SCQP09) — NTA CBT Exam Simulator & Multi-Page OCR Suite

[![CI](https://github.com/USERNAME/cuet-pg-cbt-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/USERNAME/cuet-pg-cbt-simulator/actions/workflows/ci.yml)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-brightgreen)
![Client Side](https://img.shields.io/badge/Architecture-100%25%20Client--Side-blue)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

A production-grade, zero-dependency, offline-capable **Computer-Based Test (CBT) Simulator** modeled faithfully on the **National Testing Agency (NTA) / TCS iON** examination interface for **CUET PG Computer Science & Information Technology (`SCQP09`)**, paired with an optional **Windows Multi-Page Screen & Image OCR Extractor** utility.

> **Disclaimer:** Independent open-source educational practice tool. **Not affiliated with or endorsed by NTA, CUET, UGC, or TCS iON.** See [PRIVACY.md](PRIVACY.md).

---

## Key Features

### 1. Authentic NTA CBT Exam Interface
- **4-Stage Exam Flow:** Test Setup Lobby $\rightarrow$ NTA General Instructions & Declaration $\rightarrow$ Live CBT Workspace $\rightarrow$ Scorecard & Analytics.
- **Exact 5-State Question Palette:**
  - Gray: Not Visited
  - Red: Not Answered
  - Green: Answered
  - Purple: Marked for Review *(not evaluated)*
  - Purple + Green Checkmark: Answered & Marked for Review *(evaluated per NTA rules)*
- **Strict Real-Exam Saving Rule:** Selecting an option does **not** lock your answer unless you click **Save & Next**, **Save & Mark for Review**, or **Mark for Review & Next** (with an on-screen *Unsaved choice* indicator).
- **Stream / Section-Scoped Navigation:** Switching to a specific subject tab scopes `Next >>`, `<< Back`, `Save & Next`, and the Question Palette strictly to that stream.
- **Exam Utilities:** Live countdown timer with warning states & auto-submit, Question Paper overview modal, Instructions modal, collapsible palette sidebar, Fullscreen toggle, and `localStorage` session recovery.

### 2. Analytics, Review & Export
- **Official SCQP09 Defaults:** 90 minutes, `+4` correct / `-1` incorrect (fully customizable).
- **Topic-wise Breakdown:** Accuracy, net score, and average time spent per question across every section.
- **Filterable Review Mode:** Filter by *All*, *Correct*, *Incorrect*, *Unattempted*, or *Marked for Review* with explanations.
- **Exports:** Print / Save PDF Scorecard (`@media print` layout) and Export Result JSON.

### 3. Built-In Question Importer
- Paste **plain-text MCQs** or upload/export **JSON** question banks directly in the browser (stored in your browser's `localStorage`).
- Includes an original **15-question SCQP09 Demo Set** (`sets/sample-scqp09.js`) and a schema template (`sets/template.json`).

### 4. Companion Tool: Windows Multi-Page Screen & Image OCR
Located in [`tools/multi-page-ocr/`](tools/multi-page-ocr/):
- Uses Microsoft's built-in **`Windows.Media.Ocr`** engine offline (no external OCR downloads).
- Captures multiple slides or scrolling online PDF pages automatically (`Auto-detect end` supported) or via manual snap / image queue.
- Applies **2x Bicubic upscaling**, **Y/X coordinate layout sorting**, and **repeated header/watermark filtering**, copying combined text straight to the Clipboard.

---

## Quick Start

### Option A: Instant Local Launch (No Server Required)
1. Clone or download this repository.
2. Open `index.html` directly in Chrome, Edge, Brave, or Firefox (`file://` works out of the box).
3. Select the built-in **15-question SCQP09 Demo** (or import your own set) and start practicing!

### Option B: Local HTTP Server / GitHub Pages
```bash
# Serve locally with Python or Node
python -m http.server 8080
# Then open http://localhost:8080
```
For **GitHub Pages**, simply enable Pages on the `main` branch (`/ (root)`).

---

## Project Structure

```text
cuet-pg-cbt/
├── index.html                    # 4-view CBT application + About / Guide / Privacy modals
├── styles.css                    # Authentic NTA UI styling, palette shapes, print scorecard CSS
├── engine.js                     # Pure CBT state machine, NTA scoring, section nav & MCQ parser
├── app.js                        # UI controller, timer, localStorage persistence & importer
├── sets/
│   ├── sample-scqp09.js          # Original 15-question SCQP09 demo mock set
│   └── template.json             # JSON schema template for custom question banks
├── tests/
│   └── engine.test.mjs           # Node.js unit tests for engine, scoring & parser
├── tools/
│   └── multi-page-ocr/
│       ├── MultiPageOCR.ps1      # Windows GUI for multi-page screen/image batch OCR
│       └── ocr-core.ps1          # WinRT OCR bridge, 2x upscaling & layout sorting
├── README.md
├── GUIDE.md                      # Detailed user & question-authoring guide
├── PRIVACY.md                    # Privacy policy, non-affiliation & copyright disclaimer
└── LICENSE                       # MIT License
```

---

## Running Tests

Requires Node.js 18+:

```bash
node tests/engine.test.mjs
node --check app.js
```

---

## Documentation & Legal
- **[User & Authoring Guide](GUIDE.md)** — Detailed walkthrough for CBT rules, JSON/plain-text question formatting, and the Windows OCR tool.
- **[Privacy Policy & Legal Disclaimer](PRIVACY.md)** — Zero data collection guarantees, non-affiliation notice, and copyright guidelines.
- **[License](LICENSE)** — MIT License.
