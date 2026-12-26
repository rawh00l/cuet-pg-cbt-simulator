/**
 * CUET PG (SCQP09) NTA CBT Simulator — UI Controller
 */
(function () {
  const E = window.CBTEngine;
  const STORAGE_CUSTOM_SETS = "cuet_pg_custom_sets_v1";
  const STORAGE_HISTORY = "cuet_pg_attempt_history_v1";
  const STORAGE_ACTIVE_SESSION = "cuet_pg_active_session_v1";
  const STORAGE_THEME = "cuet_pg_theme_v1";
  const STORAGE_FONT_PX = "cuet_pg_font_px_v1";
  const OPTION_LETTERS = ["A", "B", "C", "D"];

  const state = {
    sets: [],
    selectedSetId: null,
    exam: null, // { setTitle, subjectCode, questions, responses, currentIndex, remainingSec, totalDurationSec, config, candidate, activeSection, timerId, paused }
    lastEvaluation: null,
    pendingImport: null,
    qFontPx: 15.5
  };

  const $ = (id) => document.getElementById(id);

  // ==================== THEME, FONT & MOBILE DRAWER ====================
  function applyTheme(theme) {
    const mode = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", mode);
    try { localStorage.setItem(STORAGE_THEME, mode); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "dark" ? "#0b1120" : "#1e3a5f");
    const lobbyBtn = $("btn-toggle-theme");
    if (lobbyBtn) lobbyBtn.textContent = mode === "dark" ? "☀ Light" : "🌙 Dark";
    const examBtn = $("btn-exam-theme");
    if (examBtn) examBtn.textContent = mode === "dark" ? "☀" : "🌙";
  }

  function applyQuestionFontSize(px) {
    const clamped = Math.max(13, Math.min(20, Number(px) || 15.5));
    state.qFontPx = clamped;
    document.documentElement.style.setProperty("--q-font-size", `${clamped}px`);
    try { localStorage.setItem(STORAGE_FONT_PX, String(clamped)); } catch {}
  }

  function openMobilePalette() {
    const sb = $("exam-sidebar");
    const bd = $("palette-backdrop");
    if (sb) sb.classList.add("mobile-open");
    if (bd) bd.classList.remove("hidden");
  }

  function closeMobilePalette() {
    const sb = $("exam-sidebar");
    const bd = $("palette-backdrop");
    if (sb) sb.classList.remove("mobile-open");
    if (bd) bd.classList.add("hidden");
  }

  function setExamPaused(paused) {
    if (!state.exam) return;
    state.exam.paused = Boolean(paused);
    const overlay = $("exam-paused-overlay");
    const btn = $("btn-pause-exam");
    if (overlay) overlay.classList.toggle("hidden", !state.exam.paused);
    if (btn) btn.innerHTML = state.exam.paused ? "&#9654; Resume" : "&#9208; Pause";
    persistActiveSession();
  }

  // ==================== VIEW MANAGEMENT ====================
  function showView(viewId) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $(viewId).classList.add("active");
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  // ==================== SETS & STORAGE ====================
  function loadAllSets() {
    const builtIn = Array.isArray(window.CUET_SETS) ? window.CUET_SETS : [];
    let custom = [];
    try {
      custom = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_SETS) || "[]");
    } catch {
      custom = [];
    }
    state.sets = [
      ...builtIn.map((s) => ({ ...s, isCustom: false })),
      ...custom.map((s) => ({ ...s, isCustom: true }))
    ];
    renderSetDropdown();
  }

  function saveCustomSets(customSets) {
    localStorage.setItem(STORAGE_CUSTOM_SETS, JSON.stringify(customSets));
  }

  function getSelectedSet() {
    return state.sets.find((s) => s.id === state.selectedSetId) || state.sets[0] || null;
  }

  function renderSetDropdown() {
    const sel = $("select-test-set");
    sel.innerHTML = "";
    for (const s of state.sets) {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = `${s.title} (${s.questions.length} Qs)${s.isCustom ? " [Custom]" : ""}`;
      sel.appendChild(opt);
    }
    if (!state.selectedSetId || !state.sets.some((s) => s.id === state.selectedSetId)) {
      state.selectedSetId = state.sets[0]?.id || null;
    }
    if (state.selectedSetId) sel.value = state.selectedSetId;
    updateSelectedSetMeta();
  }

  function updateSelectedSetMeta() {
    const s = getSelectedSet();
    const box = $("set-meta-box");
    const delBtn = $("btn-delete-set");
    if (!s) {
      box.textContent = "No question sets loaded.";
      delBtn.classList.add("hidden");
      return;
    }
    const sections = [...new Set(s.questions.map((q) => q.section || "Computer Science"))];
    box.innerHTML = `
      <strong>${escapeHtml(s.subjectCode || "SCQP09")}</strong> &bull;
      ${s.questions.length} Question(s) &bull;
      Sections: ${escapeHtml(sections.join(", "))}
      ${s.description ? `<div style="margin-top:4px">${escapeHtml(s.description)}</div>` : ""}
    `;
    $("input-duration").value = s.durationMinutes ?? 90;
    $("input-pos-marks").value = s.positiveMarks ?? 4;
    $("input-neg-marks").value = s.negativeMarks ?? 1;
    delBtn.classList.toggle("hidden", !s.isCustom);
  }

  function renderAttemptHistory() {
    const container = $("attempt-history-list");
    let history = [];
    try {
      history = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || "[]");
    } catch {
      history = [];
    }
    if (history.length === 0) {
      container.innerHTML = `<p class="muted-text">No attempts recorded yet.</p>`;
      return;
    }
    container.innerHTML = history
      .slice(0, 12)
      .map(
        (h) => `
      <div class="history-item">
        <div>
          <div style="font-weight:600">${escapeHtml(h.setTitle)}</div>
          <div class="muted-text">${new Date(h.timestamp).toLocaleString()} &bull; Acc: ${h.accuracy}%</div>
        </div>
        <div class="history-score">${h.netScore} / ${h.maxMarks}</div>
      </div>
    `
      )
      .join("");
  }

  function checkResumeBanner() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_ACTIVE_SESSION) || "null");
      $("btn-resume-saved").classList.toggle("hidden", !(saved && saved.questions?.length));
    } catch {
      $("btn-resume-saved").classList.add("hidden");
    }
  }

  // ==================== EXAM PREPARATION & INSTRUCTIONS ====================
  function prepareInstructions() {
    const s = getSelectedSet();
    if (!s || !s.questions.length) {
      alert("Please select or import a question set first.");
      return;
    }
    const candidateName = $("input-candidate-name").value.trim() || "Candidate";
    const rollNo = $("input-roll-no").value.trim() || "263510004219";
    const durationMin = Math.max(1, Number($("input-duration").value) || 90);
    const posMarks = Number($("input-pos-marks").value);
    const negMarks = Number($("input-neg-marks").value);

    $("inst-subject-label").textContent = `Subject: ${s.subjectCode || "SCQP09"} - ${
      s.subjectName || "Computer Science & IT"
    }`;
    $("inst-duration").textContent = durationMin;
    $("inst-total-q").textContent = s.questions.length;
    $("inst-pos-marks").textContent = `+${isNaN(posMarks) ? 4 : posMarks}`;
    $("inst-neg-marks").textContent = `-${isNaN(negMarks) ? 1 : negMarks}`;
    $("inst-cand-name").textContent = candidateName;
    $("inst-cand-roll").textContent = rollNo;
    $("inst-exam-code").textContent = s.subjectCode || "SCQP09";
    $("chk-agree-inst").checked = false;
    $("btn-start-exam").disabled = true;

    showView("view-instructions");
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function shuffleQuestionOptions(q) {
    const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
    const shuffled = shuffleArray(indexed);
    return {
      ...q,
      options: shuffled.map((o) => o.text),
      correctIndex: shuffled.findIndex((o) => o.isCorrect)
    };
  }

  function startNewExam() {
    const s = getSelectedSet();
    if (!s) return;

    const shuffleQ = $("chk-shuffle-q").checked;
    const shuffleOpt = $("chk-shuffle-opt").checked;
    let questions = s.questions.map((q) => ({ ...q }));
    if (shuffleQ) questions = shuffleArray(questions);
    if (shuffleOpt) questions = questions.map(shuffleQuestionOptions);

    const durationMin = Math.max(1, Number($("input-duration").value) || 90);
    const totalDurationSec = Math.round(durationMin * 60);

    state.exam = {
      setId: s.id,
      setTitle: s.title,
      subjectCode: s.subjectCode || "SCQP09",
      questions,
      responses: E.createInitialResponses(questions),
      currentIndex: 0,
      draftSelection: null,
      remainingSec: totalDurationSec,
      totalDurationSec,
      config: {
        positiveMarks: Number($("input-pos-marks").value ?? 4),
        negativeMarks: Number($("input-neg-marks").value ?? 1),
        showTopicDuringExam: $("chk-show-topic").checked,
        practiceMode: Boolean($("chk-practice-mode")?.checked)
      },
      candidate: {
        name: $("input-candidate-name").value.trim() || "Candidate",
        rollNo: $("input-roll-no").value.trim() || "263510004219"
      },
      activeSection: "ALL",
      paused: false,
      timerId: null
    };

    if ($("chk-fullscreen-start").checked && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }

    enterExamView();
  }

  function resumeSavedExam() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_ACTIVE_SESSION) || "null");
      if (!saved || !saved.questions?.length) return;
      state.exam = { ...saved, timerId: null };
      enterExamView();
    } catch {
      alert("Saved session could not be restored.");
    }
  }

  function persistActiveSession() {
    if (!state.exam) return;
    const { timerId, ...serializable } = state.exam;
    localStorage.setItem(STORAGE_ACTIVE_SESSION, JSON.stringify(serializable));
  }

  // ==================== LIVE EXAM ENGINE ====================
  function enterExamView() {
    const ex = state.exam;
    $("exam-header-title").textContent = `${ex.subjectCode} — ${ex.setTitle}`;
    $("sidebar-cand-name").textContent = ex.candidate.name;
    $("sidebar-cand-roll").textContent = ex.candidate.rollNo;
    $("q-marks-tag").textContent = `Marks: +${ex.config.positiveMarks} | -${ex.config.negativeMarks}`;

    ex.responses[ex.currentIndex] = E.markVisited(ex.responses[ex.currentIndex]);
    ex.draftSelection = ex.responses[ex.currentIndex].selectedIndex;
    closeMobilePalette();
    setExamPaused(Boolean(ex.paused));

    showView("view-exam");
    renderSectionTabs();
    renderCurrentQuestion();
    renderPalette();
    startTimer();
    persistActiveSession();
  }

  function startTimer() {
    if (state.exam.timerId) clearInterval(state.exam.timerId);
    updateTimerUI();
    state.exam.timerId = setInterval(() => {
      if (!state.exam || state.exam.paused) return;
      state.exam.remainingSec -= 1;
      const curResp = state.exam.responses[state.exam.currentIndex];
      if (curResp) curResp.timeSpentSec = (curResp.timeSpentSec || 0) + 1;

      updateTimerUI();
      if (state.exam.remainingSec % 5 === 0) persistActiveSession();

      if (state.exam.remainingSec <= 0) {
        clearInterval(state.exam.timerId);
        state.exam.timerId = null;
        finalizeAndSubmitExam(true);
      }
    }, 1000);
  }

  function updateTimerUI() {
    const el = $("exam-timer");
    const rem = state.exam.remainingSec;
    el.textContent = E.formatClock(rem);
    el.classList.remove("timer-warn", "timer-danger");
    if (rem <= 300) el.classList.add("timer-danger");
    else if (rem <= 600) el.classList.add("timer-warn");
  }

  function renderSectionTabs() {
    const ex = state.exam;
    const sections = ["ALL", ...new Set(ex.questions.map((q) => q.section || "Computer Science"))];
    const container = $("exam-section-tabs");
    container.innerHTML = "";

    sections.forEach((sec) => {
      const btn = document.createElement("button");
      btn.className = `section-tab ${ex.activeSection === sec ? "active" : ""}`;
      btn.textContent = sec === "ALL" ? `All Questions (${ex.questions.length})` : sec;
      btn.addEventListener("click", () => {
        ex.activeSection = sec;
        if (sec !== "ALL") {
          const firstIdx = ex.questions.findIndex((q) => (q.section || "Computer Science") === sec);
          if (firstIdx >= 0) navigateToQuestion(firstIdx);
        }
        renderSectionTabs();
        renderPalette();
      });
      container.appendChild(btn);
    });
  }

  function renderCurrentQuestion() {
    const ex = state.exam;
    const idx = ex.currentIndex;
    const q = ex.questions[idx];
    const resp = ex.responses[idx];
    const selected = ex.draftSelection !== undefined ? ex.draftSelection : resp.selectedIndex;

    $("q-number-label").textContent = `Question No. ${idx + 1} of ${ex.questions.length}`;
    const unsavedPill = $("q-unsaved-pill");
    if (unsavedPill) {
      const hasUnsaved = selected !== null && selected !== undefined && selected !== resp.selectedIndex;
      unsavedPill.classList.toggle("hidden", !hasUnsaved);
    }
    const topicPill = $("q-topic-pill");
    if (ex.config.showTopicDuringExam) {
      topicPill.textContent = q.section || "Computer Science";
      topicPill.classList.remove("hidden");
    } else {
      topicPill.classList.add("hidden");
    }

    $("q-stem").innerHTML = q.question;

    const optsBox = $("q-options");
    optsBox.innerHTML = "";
    q.options.forEach((optText, oIdx) => {
      const row = document.createElement("label");
      row.className = `q-option-row ${selected === oIdx ? "selected" : ""}`;
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "cbt-option";
      radio.value = oIdx;
      radio.checked = selected === oIdx;

      // Clicking selected radio/row toggles or selects cleanly
      row.addEventListener("click", (ev) => {
        ev.preventDefault();
        ex.draftSelection = ex.draftSelection === oIdx ? null : oIdx;
        renderCurrentQuestion();
      });

      const keySpan = document.createElement("span");
      keySpan.className = "opt-label-key";
      keySpan.textContent = `(${OPTION_LETTERS[oIdx]})`;

      const textSpan = document.createElement("span");
      textSpan.innerHTML = optText;

      row.append(radio, keySpan, textSpan);
      optsBox.appendChild(row);
    });

    renderInstantFeedbackBox(q, selected, ex.config?.practiceMode);
    const mobilePalBtn = $("btn-mobile-palette");
    if (mobilePalBtn) {
      mobilePalBtn.innerHTML = `&#9776; ${idx + 1}/${ex.questions.length}`;
    }
  }

  function renderInstantFeedbackBox(q, selected, practiceMode) {
    const fb = $("q-instant-feedback");
    if (!fb) return;
    if (!practiceMode || selected === null || selected === undefined) {
      fb.classList.add("hidden");
      fb.className = "q-instant-feedback hidden";
      fb.innerHTML = "";
      return;
    }
    const hasKey = q.correctIndex !== null && q.correctIndex !== undefined && q.correctIndex >= 0;
    if (!hasKey) {
      fb.className = "q-instant-feedback";
      fb.innerHTML = `<strong>Practice Mode:</strong> No answer key provided for this question yet.`;
      return;
    }
    const isOk = selected === q.correctIndex;
    const rightAns = `(${OPTION_LETTERS[q.correctIndex]}) ${q.options[q.correctIndex] || ""}`;
    fb.className = `q-instant-feedback ${isOk ? "is-ok" : "is-bad"}`;
    fb.innerHTML = `
      <div><strong>${isOk ? "✓ Correct!" : "✗ Incorrect."}</strong> Correct Answer: <strong>${rightAns}</strong></div>
      ${q.explanation ? `<div style="margin-top:6px;"><strong>Explanation:</strong> ${q.explanation}</div>` : ""}
    `;
  }

  function renderPalette() {
    const ex = state.exam;
    const counts = E.computePaletteCounts(ex.responses);
    $("cnt-answered").textContent = counts.answered;
    $("cnt-not-answered").textContent = counts.not_answered;
    $("cnt-not-visited").textContent = counts.not_visited;
    $("cnt-marked").textContent = counts.marked;
    $("cnt-answered-marked").textContent = counts.answered_marked;

    $("palette-section-title").textContent =
      ex.activeSection === "ALL" ? "All Questions Palette" : `${ex.activeSection}`;

    const grid = $("question-palette-grid");
    grid.innerHTML = "";

    ex.questions.forEach((q, idx) => {
      const sec = q.section || "Computer Science";
      if (ex.activeSection !== "ALL" && sec !== ex.activeSection) return;

      const r = ex.responses[idx];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `q-badge palette-btn status-${r.status.replace(/_/g, "-")} ${
        idx === ex.currentIndex ? "current-q" : ""
      }`;
      btn.textContent = idx + 1;
      btn.title = `Question ${idx + 1} (${sec})`;
      btn.addEventListener("click", () => navigateToQuestion(idx));
      grid.appendChild(btn);
    });
  }

  function navigateToQuestion(targetIdx) {
    const ex = state.exam;
    if (targetIdx < 0 || targetIdx >= ex.questions.length) return;
    ex.currentIndex = targetIdx;
    ex.responses[targetIdx] = E.markVisited(ex.responses[targetIdx]);
    ex.draftSelection = ex.responses[targetIdx].selectedIndex;
    if (window.innerWidth <= 920) closeMobilePalette();
    renderCurrentQuestion();
    renderPalette();
    persistActiveSession();
    const sc = $("question-scroll-area");
    if (sc) sc.scrollTop = 0;
  }

  function moveNext() {
    const ex = state.exam;
    const nextIdx = E.getAdjacentIndex(ex.questions, ex.currentIndex, ex.activeSection, 1);
    navigateToQuestion(nextIdx);
  }

  function movePrev() {
    const ex = state.exam;
    const prevIdx = E.getAdjacentIndex(ex.questions, ex.currentIndex, ex.activeSection, -1);
    navigateToQuestion(prevIdx);
  }

  function handleSaveAndNext() {
    const ex = state.exam;
    ex.responses[ex.currentIndex] = E.applySaveAndNext(
      ex.responses[ex.currentIndex],
      ex.draftSelection
    );
    moveNext();
  }

  function handleSaveAndMark() {
    const ex = state.exam;
    ex.responses[ex.currentIndex] = E.applySaveAndMark(
      ex.responses[ex.currentIndex],
      ex.draftSelection
    );
    renderPalette();
    persistActiveSession();
  }

  function handleMarkAndNext() {
    const ex = state.exam;
    ex.responses[ex.currentIndex] = E.applySaveAndMark(
      ex.responses[ex.currentIndex],
      ex.draftSelection
    );
    moveNext();
  }

  function handleClearResponse() {
    const ex = state.exam;
    ex.draftSelection = null;
    ex.responses[ex.currentIndex] = E.applyClearResponse(ex.responses[ex.currentIndex]);
    renderCurrentQuestion();
    renderPalette();
    persistActiveSession();
  }

  function openSubmitModal() {
    const counts = E.computePaletteCounts(state.exam.responses);
    $("submit-summary-tbody").innerHTML = `
      <tr><td>Total Questions</td><td><strong>${state.exam.questions.length}</strong></td></tr>
      <tr><td>Answered</td><td><strong style="color:#16a34a">${counts.answered}</strong></td></tr>
      <tr><td>Not Answered</td><td><strong style="color:#dc2626">${counts.not_answered}</strong></td></tr>
      <tr><td>Not Visited</td><td><strong>${counts.not_visited}</strong></td></tr>
      <tr><td>Marked for Review (No Answer)</td><td><strong style="color:#7c3aed">${counts.marked}</strong></td></tr>
      <tr><td>Answered &amp; Marked for Review (Evaluated)</td><td><strong style="color:#15803d">${counts.answered_marked}</strong></td></tr>
    `;
    openModal("modal-submit");
  }

  function openQuestionPaperModal() {
    const ex = state.exam;
    const searchEl = $("qpaper-search");
    if (searchEl) searchEl.value = "";
    renderQuestionPaperItems("");
    openModal("modal-qpaper");
  }

  function renderQuestionPaperItems(query) {
    const ex = state.exam;
    if (!ex) return;
    const qLower = (query || "").trim().toLowerCase();
    const items = ex.questions
      .map((q, i) => ({ q, i }))
      .filter(({ q, i }) => {
        if (!qLower) return true;
        return (
          `q${i + 1}`.includes(qLower) ||
          (q.section || "").toLowerCase().includes(qLower) ||
          (q.question || "").toLowerCase().includes(qLower)
        );
      });
    $("qpaper-body").innerHTML = items.length
      ? items
          .map(
            ({ q, i }) => `
      <div class="qpaper-item">
        <div><strong>Q${i + 1}.</strong> <span class="muted-text">[${escapeHtml(q.section)}]</span></div>
        <div style="margin:6px 0">${q.question}</div>
        <div style="font-size:13px; opacity:0.88">
          ${q.options.map((o, idx) => `<div><strong>(${OPTION_LETTERS[idx]})</strong> ${o}</div>`).join("")}
        </div>
      </div>
    `
          )
          .join("")
      : `<p class="muted-text">No questions match "${escapeHtml(query)}".</p>`;
  }

  // ==================== RESULT & REVIEW ====================
  function finalizeAndSubmitExam(autoSubmitted = false) {
    closeModal("modal-submit");
    const ex = state.exam;
    if (!ex) return;
    if (ex.timerId) {
      clearInterval(ex.timerId);
      ex.timerId = null;
    }

    const evaluation = E.evaluateExam(ex.questions, ex.responses, ex.config);
    const elapsedSec = Math.max(1, ex.totalDurationSec - Math.max(0, ex.remainingSec));
    evaluation.elapsedSec = elapsedSec;
    evaluation.autoSubmitted = autoSubmitted;
    evaluation.setId = ex.setId;
    evaluation.setTitle = ex.setTitle;
    evaluation.subjectCode = ex.subjectCode;
    evaluation.config = { ...ex.config };
    evaluation.candidate = { ...ex.candidate };
    state.lastEvaluation = evaluation;

    // Save to history & clear active session
    try {
      const history = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || "[]");
      history.unshift({
        setTitle: ex.setTitle,
        netScore: evaluation.netScore,
        maxMarks: evaluation.maxMarks,
        accuracy: evaluation.accuracy,
        timestamp: Date.now()
      });
      localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history.slice(0, 30)));
    } catch {
      // ignore storage quota errors
    }
    localStorage.removeItem(STORAGE_ACTIVE_SESSION);
    checkResumeBanner();

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    renderResultScreen(evaluation);
    showView("view-result");
  }

  function renderResultScreen(ev) {
    $("result-subtitle").textContent = `${ev.subjectCode} — ${ev.setTitle}${
      ev.autoSubmitted ? " (Auto-Submitted on Time Up)" : ""
    }`;
    $("res-score").textContent = `${ev.netScore} / ${ev.maxMarks}`;
    $("res-percentage").textContent = `${ev.percentage}%`;
    $("res-correct").textContent = ev.correct;
    $("res-pos-total").textContent = `+${ev.positiveTotal} marks`;
    $("res-incorrect").textContent = ev.incorrect;
    $("res-neg-total").textContent = `-${ev.negativeTotal} marks`;
    $("res-unattempted").textContent = ev.unattempted;
    $("res-accuracy").textContent = `${ev.accuracy}%`;
    $("res-time-taken").textContent = `Time: ${E.formatMinSec(ev.elapsedSec)}`;

    $("res-topic-tbody").innerHTML = ev.topics
      .map((t) => {
        const att = t.correct + t.incorrect;
        const acc = att > 0 ? `${Math.round((t.correct / att) * 1000) / 10}%` : "—";
        const avg = t.total > 0 ? `${Math.round(t.timeSec / t.total)}s` : "0s";
        return `
        <tr>
          <td><strong>${escapeHtml(t.section)}</strong></td>
          <td>${t.total}</td>
          <td style="color:#16a34a;font-weight:600">${t.correct}</td>
          <td style="color:#dc2626;font-weight:600">${t.incorrect}</td>
          <td>${t.unattempted}</td>
          <td>${acc}</td>
          <td><strong>${t.score}</strong></td>
          <td>${avg}</td>
        </tr>
      `;
      })
      .join("");

    const weakBanner = $("weak-topic-banner");
    if (weakBanner) {
      const weak = ev.topics
        .filter((t) => t.correct + t.incorrect > 0)
        .map((t) => ({ section: t.section, acc: t.correct / (t.correct + t.incorrect), missed: t.incorrect + t.unattempted }))
        .filter((t) => t.acc < 0.7 || t.missed > 0)
        .sort((a, b) => a.acc - b.acc);
      if (weak.length > 0 && ev.incorrect + ev.unattempted > 0) {
        const topWeak = weak.slice(0, 2).map((w) => `<strong>${escapeHtml(w.section)}</strong> (${Math.round(w.acc * 100)}% acc)`).join(", ");
        weakBanner.innerHTML = `💡 <strong>Focus Area for Revision:</strong> ${topWeak}. Tap <em>Retry Mistakes</em> to drill only your incorrect &amp; skipped questions.`;
        weakBanner.classList.remove("hidden");
      } else {
        weakBanner.classList.add("hidden");
      }
    }

    const mistakeBtn = $("btn-practice-mistakes");
    if (mistakeBtn) {
      const missCount = ev.details.filter((d) => d.outcome === "incorrect" || d.outcome === "unattempted").length;
      mistakeBtn.classList.toggle("hidden", missCount === 0);
      mistakeBtn.textContent = `Retry Mistakes (${missCount})`;
    }

    renderReviewCards("all");
  }

  function startMistakesRetry() {
    const ev = state.lastEvaluation;
    if (!ev) return;
    const missedQs = ev.details
      .filter((d) => d.outcome === "incorrect" || d.outcome === "unattempted")
      .map((d) => ({ ...d.question }));
    if (missedQs.length === 0) return;

    const totalSec = Math.max(5 * 60, missedQs.length * 90);
    const baseCfg = ev.config || state.exam?.config || { positiveMarks: 4, negativeMarks: 1 };
    const baseCand = ev.candidate || state.exam?.candidate || { name: "Candidate", rollNo: "263510004219" };
    state.exam = {
      setId: ev.setId || state.exam?.setId,
      setTitle: `${ev.setTitle} — Mistakes Drill (${missedQs.length} Qs)`,
      subjectCode: ev.subjectCode,
      questions: missedQs,
      responses: E.createInitialResponses(missedQs),
      currentIndex: 0,
      draftSelection: null,
      remainingSec: totalSec,
      totalDurationSec: totalSec,
      config: { ...baseCfg, practiceMode: true },
      candidate: { ...baseCand },
      activeSection: "ALL",
      paused: false,
      timerId: null
    };
    enterExamView();
  }

  function renderReviewCards(filter) {
    const ev = state.lastEvaluation;
    if (!ev) return;

    document.querySelectorAll("#review-filters .filter-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === filter);
    });

    const filtered = ev.details.filter((d) => {
      if (filter === "all") return true;
      if (filter === "marked") {
        return (
          d.response.status === E.Q_STATUS.MARKED ||
          d.response.status === E.Q_STATUS.ANSWERED_MARKED
        );
      }
      return d.outcome === filter;
    });

    if (filtered.length === 0) {
      $("review-list").innerHTML = `<p class="muted-text">No questions match this filter.</p>`;
      return;
    }

    $("review-list").innerHTML = filtered
      .map((d) => {
        const q = d.question;
        const badgeClass =
          d.outcome === "correct"
            ? "tag-correct"
            : d.outcome === "incorrect"
            ? "tag-incorrect"
            : "tag-unattempted";
        const badgeLabel =
          d.outcome === "correct"
            ? `Correct (+${d.marksAwarded})`
            : d.outcome === "incorrect"
            ? `Incorrect (${d.marksAwarded})`
            : d.outcome === "ungraded"
            ? "Recorded (No Key Yet)"
            : "Unattempted (0)";

        return `
        <div class="review-card">
          <div class="review-card-top">
            <div>
              <strong>Question ${d.index + 1}</strong>
              <span class="muted-text">[${escapeHtml(q.section || "CS")}] &bull; Time: ${
          d.response.timeSpentSec || 0
        }s</span>
            </div>
            <span class="review-tag ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="review-stem">${q.question}</div>
          <div class="review-options">
            ${q.options
              .map((opt, idx) => {
                const hasKey = q.correctIndex !== null && q.correctIndex !== undefined && q.correctIndex >= 0;
                const cls =
                  hasKey && idx === q.correctIndex
                    ? "is-correct"
                    : hasKey && idx === d.picked && idx !== q.correctIndex
                    ? "is-wrong-pick"
                    : idx === d.picked
                    ? "selected"
                    : "";
                const tag =
                  hasKey && idx === q.correctIndex
                    ? " ✓ Correct"
                    : idx === d.picked
                    ? hasKey
                      ? " ✗ Your Pick"
                      : " • Your Pick"
                    : "";
                return `<div class="review-opt ${cls}"><strong>(${OPTION_LETTERS[idx]})</strong> ${opt} <span style="font-size:12px">${tag}</span></div>`;
              })
              .join("")}
          </div>
          ${
            q.explanation
              ? `<div class="review-explanation"><strong>Explanation:</strong> ${q.explanation}</div>`
              : ""
          }
        </div>
      `;
      })
      .join("");
  }

  // ==================== QUESTION IMPORTER ====================
  function previewImportedQuestions() {
    const raw = $("imp-raw-text").value;
    const msg = $("imp-status-msg");
    const preview = $("imp-preview-box");
    const saveBtn = $("btn-save-imported-set");

    try {
      const parsed = E.parseQuestionInput(raw);
      state.pendingImport = parsed;
      if (!$("imp-title").value.trim() && parsed.meta?.title) {
        $("imp-title").value = parsed.meta.title;
      }
      msg.style.color = "#16a34a";
      msg.textContent = `Parsed ${parsed.questions.length} question(s) successfully!`;
      preview.classList.remove("hidden");
      preview.innerHTML = parsed.questions
        .slice(0, 8)
        .map(
          (q, i) => `
        <div style="margin-bottom:8px; padding-bottom:6px; border-bottom:1px solid #e2e8f0">
          <strong>Q${i + 1} [${escapeHtml(q.section)}]:</strong> ${q.question}
          <div class="muted-text">Answer: (${OPTION_LETTERS[q.correctIndex]}) ${
            q.options[q.correctIndex] || ""
          }</div>
        </div>
      `
        )
        .join("") + (parsed.questions.length > 8 ? `<div>...and ${parsed.questions.length - 8} more.</div>` : "");
      saveBtn.disabled = false;
    } catch (err) {
      state.pendingImport = null;
      msg.style.color = "#dc2626";
      msg.textContent = err.message;
      preview.classList.add("hidden");
      saveBtn.disabled = true;
    }
  }

  function saveImportedSet() {
    if (!state.pendingImport) return;
    const title =
      $("imp-title").value.trim() ||
      state.pendingImport.meta?.title ||
      `Custom SCQP09 Set (${new Date().toLocaleDateString()})`;

    const newSet = {
      id: `custom-${Date.now()}`,
      title,
      subjectCode: state.pendingImport.meta?.subjectCode || "SCQP09",
      subjectName:
        state.pendingImport.meta?.subjectName || "Computer Science and Information Technology",
      durationMinutes: state.pendingImport.meta?.durationMinutes || 90,
      positiveMarks: state.pendingImport.meta?.positiveMarks ?? 4,
      negativeMarks: state.pendingImport.meta?.negativeMarks ?? 1,
      questions: state.pendingImport.questions
    };

    let custom = [];
    try {
      custom = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_SETS) || "[]");
    } catch {
      custom = [];
    }
    custom.push(newSet);
    saveCustomSets(custom);

    state.selectedSetId = newSet.id;
    loadAllSets();
    closeModal("modal-importer");
  }

  function exportSelectedSet() {
    const s = getSelectedSet();
    if (!s) return;
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(s.title || "cuet-pg-set").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function deleteSelectedCustomSet() {
    const s = getSelectedSet();
    if (!s || !s.isCustom) return;
    if (!confirm(`Delete "${s.title}"?`)) return;
    let custom = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_SETS) || "[]");
    custom = custom.filter((item) => item.id !== s.id);
    saveCustomSets(custom);
    state.selectedSetId = null;
    loadAllSets();
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    $("select-test-set").addEventListener("change", (e) => {
      state.selectedSetId = e.target.value;
      updateSelectedSetMeta();
    });

    $("btn-proceed-instructions").addEventListener("click", prepareInstructions);
    $("btn-resume-saved").addEventListener("click", resumeSavedExam);
    $("btn-export-set").addEventListener("click", exportSelectedSet);
    $("btn-delete-set").addEventListener("click", deleteSelectedCustomSet);

    $("btn-clear-history").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_HISTORY);
      renderAttemptHistory();
    });

    $("btn-back-lobby").addEventListener("click", () => showView("view-lobby"));
    $("chk-agree-inst").addEventListener("change", (e) => {
      $("btn-start-exam").disabled = !e.target.checked;
    });
    $("btn-start-exam").addEventListener("click", startNewExam);

    // Live Exam Actions
    $("btn-save-next").addEventListener("click", handleSaveAndNext);
    $("btn-save-mark").addEventListener("click", handleSaveAndMark);
    $("btn-mark-next").addEventListener("click", handleMarkAndNext);
    $("btn-clear-response").addEventListener("click", handleClearResponse);
    $("btn-prev-q").addEventListener("click", movePrev);
    $("btn-next-q").addEventListener("click", moveNext);
    $("btn-submit-exam").addEventListener("click", openSubmitModal);
    $("btn-confirm-submit").addEventListener("click", () => finalizeAndSubmitExam(false));

    $("btn-question-paper").addEventListener("click", openQuestionPaperModal);
    $("btn-exam-instructions").addEventListener("click", () => openModal("modal-instructions"));
    $("btn-toggle-fullscreen").addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    $("btn-mobile-palette")?.addEventListener("click", openMobilePalette);
    $("btn-close-palette-mobile")?.addEventListener("click", closeMobilePalette);
    $("palette-backdrop")?.addEventListener("click", closeMobilePalette);

    $("btn-toggle-theme")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      applyTheme(cur === "dark" ? "light" : "dark");
    });
    $("btn-exam-theme")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      applyTheme(cur === "dark" ? "light" : "dark");
    });
    $("btn-font-dec")?.addEventListener("click", () => applyQuestionFontSize(state.qFontPx - 1));
    $("btn-font-inc")?.addEventListener("click", () => applyQuestionFontSize(state.qFontPx + 1));

    $("btn-pause-exam")?.addEventListener("click", () => {
      if (state.exam) setExamPaused(!state.exam.paused);
    });
    $("btn-resume-paused")?.addEventListener("click", () => setExamPaused(false));

    $("btn-scratchpad")?.addEventListener("click", () => openModal("modal-scratchpad"));
    $("btn-clear-scratchpad")?.addEventListener("click", () => {
      const sp = $("scratchpad-text");
      if (sp) sp.value = "";
    });
    $("qpaper-search")?.addEventListener("input", (e) => renderQuestionPaperItems(e.target.value));

    // Touch swipe left/right on question area for mobile navigation
    const qScroll = $("question-scroll-area");
    if (qScroll) {
      let touchX0 = null;
      let touchY0 = null;
      qScroll.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1 || e.target.closest("pre")) {
          touchX0 = null;
          return;
        }
        touchX0 = e.touches[0].clientX;
        touchY0 = e.touches[0].clientY;
      }, { passive: true });
      qScroll.addEventListener("touchend", (e) => {
        if (touchX0 === null || !state.exam || state.exam.paused) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - touchX0;
        const dy = Math.abs(t.clientY - touchY0);
        touchX0 = null;
        if (Math.abs(dx) >= 75 && dy <= 55) {
          if (dx < 0) moveNext();
          else movePrev();
        }
      }, { passive: true });
    }

    $("btn-practice-mistakes")?.addEventListener("click", startMistakesRetry);

    $("btn-toggle-sidebar").addEventListener("click", () => {
      const sb = $("exam-sidebar");
      sb.classList.toggle("collapsed");
      $("btn-toggle-sidebar").innerHTML = sb.classList.contains("collapsed") ? "&lsaquo;" : "&rsaquo;";
    });

    // Result Screen
    $("btn-print-scorecard").addEventListener("click", () => window.print());
    $("btn-download-result").addEventListener("click", () => {
      if (!state.lastEvaluation) return;
      const blob = new Blob([JSON.stringify(state.lastEvaluation, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cuet-pg-result-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
    $("btn-retake-exam").addEventListener("click", startNewExam);
    $("btn-result-home").addEventListener("click", () => {
      renderAttemptHistory();
      showView("view-lobby");
    });
    $("review-filters").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (btn) renderReviewCards(btn.dataset.filter);
    });

    // Header Menu Dropdown & About / Guide / Help / Privacy Modals
    const menuBtn = $("btn-lobby-menu");
    const menuDrop = $("lobby-menu-dropdown");
    const closeMenu = () => {
      menuDrop.classList.add("hidden");
      menuBtn.setAttribute("aria-expanded", "false");
    };
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = menuDrop.classList.contains("hidden");
      menuDrop.style.transform = "";
      menuDrop.classList.toggle("hidden", !willOpen);
      menuBtn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        const rect = menuDrop.getBoundingClientRect();
        let shiftX = 0;
        if (rect.left < 12) shiftX = 12 - rect.left;
        else if (rect.right > window.innerWidth - 12) shiftX = (window.innerWidth - 12) - rect.right;
        if (shiftX !== 0) menuDrop.style.transform = `translateX(${Math.round(shiftX)}px)`;
      }
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#lobby-menu-wrap")) closeMenu();
    });
    document.querySelectorAll("[data-open-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeMenu();
        openModal(btn.dataset.openModal);
      });
    });

    // Importer Modal
    $("btn-open-importer").addEventListener("click", () => {
      $("imp-status-msg").textContent = "";
      $("imp-preview-box").classList.add("hidden");
      $("btn-save-imported-set").disabled = true;
      openModal("modal-importer");
    });
    $("imp-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      $("imp-raw-text").value = await file.text();
      if (!$("imp-title").value.trim()) {
        $("imp-title").value = file.name.replace(/\.json$/i, "");
      }
      previewImportedQuestions();
    });
    $("btn-parse-preview").addEventListener("click", previewImportedQuestions);
    $("btn-save-imported-set").addEventListener("click", saveImportedSet);

    // Close modals (button, backdrop, or Escape key)
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", () => bd.closest(".modal").classList.add("hidden"));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeMenu();
        closeMobilePalette();
        document.querySelectorAll(".modal:not(.hidden)").forEach((m) => m.classList.add("hidden"));
        return;
      }
      const inExam = $("view-exam")?.classList.contains("active");
      const anyModalOpen = document.querySelector(".modal:not(.hidden)");
      const tag = (e.target?.tagName || "").toLowerCase();
      if (!inExam || anyModalOpen || tag === "input" || tag === "textarea" || tag === "select" || !state.exam || state.exam.paused) {
        return;
      }
      const k = e.key.toLowerCase();
      if (["1", "2", "3", "4"].includes(k)) {
        const idx = Number(k) - 1;
        if (idx < state.exam.questions[state.exam.currentIndex].options.length) {
          state.exam.draftSelection = idx;
          renderCurrentQuestion();
        }
      } else if (["a", "b", "c", "d"].includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const idx = k.charCodeAt(0) - 97;
        if (idx < state.exam.questions[state.exam.currentIndex].options.length) {
          state.exam.draftSelection = idx;
          renderCurrentQuestion();
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault(); moveNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault(); movePrev();
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault(); handleSaveAndNext();
      } else if (k === "m" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); handleMarkAndNext();
      }
    });
  }

  // ==================== INIT ====================
  function init() {
    try {
      applyTheme(localStorage.getItem(STORAGE_THEME) || "light");
      applyQuestionFontSize(localStorage.getItem(STORAGE_FONT_PX) || 15.5);
    } catch {
      applyTheme("light");
    }
    loadAllSets();
    renderAttemptHistory();
    checkResumeBanner();
    bindEvents();
  }

  init();
})();
