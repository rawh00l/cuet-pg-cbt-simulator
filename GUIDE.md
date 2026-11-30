# User & Question Authoring Guide

## 1. Taking a Test in Strict NTA Mode

1. **Setup Lobby:**
   - Choose a Question Set from the dropdown.
   - Enter Candidate Name / Roll Number (stored only in your browser).
   - Adjust Duration (default `90` min for SCQP09) and Marking (`+4` / `-1`).
   - Optional toggles: *Shuffle Questions*, *Shuffle Options*, *Show Topic Tag During Exam*, *Auto-Enter Fullscreen on Start*.
2. **General Instructions:**
   - Review the 5 NTA Question Palette symbols and marking rules.
   - Tick the declaration checkbox and click **I am ready to begin**.
3. **Live Exam Controls:**
   - **Save & Next:** Locks your selected option (**Green**) and advances within the active stream.
   - **Save & Mark for Review:** Locks your option and marks it for review (**Purple + Green Checkmark** — **counted in scoring**).
   - **Mark for Review & Next:** If an option is selected, marks as **Answered & Marked**; if no option is selected, marks as **Marked for Review** (**Purple** — **not evaluated**).
   - **Clear Response:** Clears any selected option for the current question.
   - **<< Back / Next >>:** Navigates within the currently active stream/section tab without saving unsaved draft picks (matching real NTA CBT behavior).
4. **Scorecard & Review:**
   - View Net Score, Accuracy %, Time Taken, and Topic-wise table.
   - Filter review cards by *All*, *Correct*, *Incorrect*, *Unattempted*, or *Marked for Review*.
   - Export via **Print / Save PDF** or **Export Result JSON**.

---

## 2. Importing Your Own Questions

Click **+ Import / Paste Questions** in the Lobby.

### Method A: Plain-Text MCQ Format
```text
1. [Operating Systems] Which scheduling algorithm can cause starvation?
A) FCFS
B) Round Robin
C) Shortest Job First
D) None of these
Answer: C
Explanation: Long jobs can starve if short jobs continuously arrive.

2. [DBMS] Which normal form removes transitive dependencies?
A) 1NF
B) 2NF
C) 3NF
D) BCNF
Answer: C
```

### Method B: JSON File Format
See [`sets/template.json`](sets/template.json):
```json
{
  "title": "My SCQP09 Practice Set",
  "subjectCode": "SCQP09",
  "subjectName": "Computer Science and Information Technology",
  "durationMinutes": 90,
  "positiveMarks": 4,
  "negativeMarks": 1,
  "questions": [
    {
      "id": 1,
      "section": "Digital Logic",
      "question": "How many 2-to-1 MUXes are needed to build a 16-to-1 MUX?",
      "options": ["8", "15", "16", "4"],
      "correctIndex": 1,
      "explanation": "An n-to-1 MUX requires (n - 1) 2-to-1 MUXes."
    }
  ]
}
```
> **Tip:** Set `"correctIndex": null` if a question does not yet have a verified answer key — the simulator records your response without applying a false `-1` penalty.

---

## 3. Using the Windows Multi-Page Screen OCR Tool

Run [`tools/multi-page-ocr/MultiPageOCR.ps1`](tools/multi-page-ocr/MultiPageOCR.ps1) on Windows 10/11:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\multi-page-ocr\MultiPageOCR.ps1"
```

### Workflow for Multi-Page Slides / Online Viewers
1. Open your slides or document in your browser and zoom out slightly (`Ctrl + -`) so one full page fits comfortably.
2. In **Multi-Page Screen OCR**, click **Select Slide / PDF Area** and drag a rectangle over the content area.
3. Set **Pages** (or check **Auto-detect total pages**) and pick a **Next-Page Action** (`Page Down`, `Right Arrow`, `Spacebar`, or `Mouse Wheel Scroll Down`).
4. Click **Start Auto-Capture + OCR (3s delay)** and switch to your browser within 3 seconds.
5. Wait for capture + OCR to finish — all extracted text is placed in the output box and automatically copied to your Clipboard.
6. If any pages contain diagrams or complex math formulas, check the saved PNGs inside `tools/multi-page-ocr/captures/`.
