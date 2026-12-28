/**
 * CUET PG (SCQP09) NTA CBT Simulator — UI Controller
 */
(function () {
  const E = window.CBTEngine;
  const STORAGE_CUSTOM_SETS = "cuet_pg_custom_sets_v1";
  const STORAGE_HISTORY = "cuet_pg_attempt_history_v1";
  const STORAGE_SAVED_QUESTIONS = "cuet_pg_saved_questions_v1";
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

  const ICONS = {
    moon: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>',
    sun: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>',
    check: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    x: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    pause: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
    play: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>',
    menu: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    bulb: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6m-5 4h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.3 1 2.3h6c0-1 .3-1.7 1-2.3A7 7 0 0 0 12 2z"/></svg>',
    up: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>',
    down: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m6-6-6 6-6-6"/></svg>'
  };

  // ==================== THEME, FONT & MOBILE DRAWER ====================
  function applyTheme(theme) {
    const mode = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", mode);
    try { localStorage.setItem(STORAGE_THEME, mode); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "dark" ? "#0e1420" : "#1e293b");
    const lobbyBtn = $("btn-toggle-theme");
    if (lobbyBtn) {
      lobbyBtn.innerHTML = mode === "dark" ? `${ICONS.sun}<span>Light</span>` : `${ICONS.moon}<span>Dark</span>`;
    }
    const examBtn = $("btn-exam-theme");
    if (examBtn) {
      examBtn.innerHTML = mode === "dark" ? `${ICONS.sun}<span>Light Theme</span>` : `${ICONS.moon}<span>Dark Theme</span>`;
    }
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
    if (btn) {
      btn.innerHTML = state.exam.paused ? ICONS.play : ICONS.pause;
      btn.setAttribute("title", state.exam.paused ? "Resume Timer" : "Pause Timer");
    }
    persistActiveSession();
  }

  // ==================== VIEW MANAGEMENT ====================
  function showView(viewId) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $(viewId).classList.add("active");
    if (viewId === "view-lobby") renderSavedQuestions();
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

  function getSavedQuestions() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_SAVED_QUESTIONS) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function setSavedQuestions(arr) {
    try { localStorage.setItem(STORAGE_SAVED_QUESTIONS, JSON.stringify(arr)); } catch {}
  }

  function makeQuestionFingerprint(q) {
    const plain = String(q?.question || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
    return plain.slice(0, 180);
  }

  function isQuestionBookmarked(q) {
    const fp = makeQuestionFingerprint(q);
    return getSavedQuestions().some((item) => item.fp === fp);
  }

  function toggleBookmarkQuestion(q, metaTitle) {
    const fp = makeQuestionFingerprint(q);
    const list = getSavedQuestions();
    const existingIdx = list.findIndex((item) => item.fp === fp);
    if (existingIdx >= 0) {
      list.splice(existingIdx, 1);
      setSavedQuestions(list);
      return false;
    }
    list.unshift({
      fp,
      id: q.id || `sq-${Date.now()}`,
      question: q.question,
      options: Array.isArray(q.options) ? q.options.slice() : [],
      correctIndex: q.correctIndex,
      explanation: q.explanation || "",
      section: q.section || "General",
      setTitle: metaTitle || "Saved Set",
      savedAt: Date.now()
    });
    setSavedQuestions(list.slice(0, 200));
    return true;
  }

  function renderSavedQuestions() {
    const container = $("saved-questions-list");
    const countEl = $("saved-q-count");
    const practiceBtn = $("btn-practice-saved");
    const clearBtn = $("btn-clear-saved-q");
    if (!container) return;

    const list = getSavedQuestions();
    if (countEl) countEl.textContent = String(list.length);
    if (practiceBtn) practiceBtn.classList.toggle("hidden", list.length === 0);
    if (clearBtn) clearBtn.classList.toggle("hidden", list.length === 0);

    if (list.length === 0) {
      container.innerHTML = `<p class="muted-text">Tap the Save bookmark during a test to keep questions here for quick revision.</p>`;
      return;
    }

    container.innerHTML = "";
    list.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "saved-q-item";
      const stemDiv = document.createElement("div");
      stemDiv.className = "saved-q-stem";
      stemDiv.innerHTML = item.question;

      const meta = document.createElement("div");
      meta.className = "saved-q-meta";
      meta.textContent = `${item.section || "General"} • ${item.setTitle || "Saved"}`;

      const ansBox = document.createElement("div");
      ansBox.className = "saved-q-ans hidden";
      const hasKey = item.correctIndex !== null && item.correctIndex !== undefined && item.correctIndex >= 0;
      const optsHtml = (item.options || [])
        .map((o, oi) => `<div class="saved-q-opt ${hasKey && oi === item.correctIndex ? "is-correct" : ""}">(${OPTION_LETTERS[oi] || oi + 1}) ${o}</div>`)
        .join("");
      ansBox.innerHTML = optsHtml + (item.explanation ? `<div class="saved-q-exp">${item.explanation}</div>` : "");

      const actions = document.createElement("div");
      actions.className = "saved-q-actions";

      const togBtn = document.createElement("button");
      togBtn.type = "button";
      togBtn.className = "btn btn-xs btn-outline";
      togBtn.textContent = "Show Answer";
      togBtn.addEventListener("click", () => {
        const opening = ansBox.classList.contains("hidden");
        ansBox.classList.toggle("hidden", !opening);
        togBtn.textContent = opening ? "Hide Answer" : "Show Answer";
      });

      const remBtn = document.createElement("button");
      remBtn.type = "button";
      remBtn.className = "btn btn-xs btn-outline";
      remBtn.textContent = "Remove";
      remBtn.addEventListener("click", () => {
        const cur = getSavedQuestions();
        cur.splice(idx, 1);
        setSavedQuestions(cur);
        renderSavedQuestions();
      });

      actions.append(togBtn, remBtn);
      card.append(meta, stemDiv, ansBox, actions);
      container.appendChild(card);
    });
  }

  function startSavedQuestionsPractice() {
    const list = getSavedQuestions();
    if (!list.length) return;
    const questions = list.map((item, i) => ({
      id: `saved-${i + 1}`,
      section: item.section || "Saved Questions",
      question: item.question,
      options: item.options || [],
      correctIndex: item.correctIndex,
      explanation: item.explanation || ""
    }));
    const durMin = Math.max(5, Math.ceil(questions.length * 1.2));
    state.exam = {
      setId: "saved-questions",
      setTitle: "Saved Questions Revision",
      subjectCode: "SAVED",
      questions,
      responses: E.createInitialResponses(questions),
      currentIndex: 0,
      draftSelection: null,
      remainingSec: durMin * 60,
      totalDurationSec: durMin * 60,
      config: {
        positiveMarks: 4,
        negativeMarks: 1,
        showTopicDuringExam: true,
        practiceMode: isPracticeModeSelected()
      },
      candidate: {
        name: $("input-candidate-name")?.value.trim() || "Candidate",
        rollNo: $("input-roll-no")?.value.trim() || "263510004219"
      },
      activeSection: "ALL",
      paused: false,
      timerId: null
    };
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    enterExamView();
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

  function isPracticeModeSelected() {
    const picked = document.querySelector('input[name="test-mode"]:checked');
    return picked ? picked.value === "practice" : false;
  }

  function syncModeCardsUI() {
    const practice = isPracticeModeSelected();
    document.querySelectorAll(".mode-card").forEach((card) => {
      const mode = card.getAttribute("data-mode-card");
      card.classList.toggle("selected", (mode === "practice") === practice);
    });
    const procBtn = $("btn-proceed-instructions");
    if (procBtn) {
      procBtn.innerHTML = practice
        ? "Start Instant Practice Test &rarr;"
        : "Proceed to Exam Instructions &rarr;";
    }
  }

  // ==================== EXAM PREPARATION & INSTRUCTIONS ====================
  function prepareInstructions() {
    const s = getSelectedSet();
    if (!s || !s.questions.length) {
      alert("Please select or import a question set first.");
      return;
    }
    if (isPracticeModeSelected()) {
      startNewExam();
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
    const hasKey = q.correctIndex !== null && q.correctIndex !== undefined && q.correctIndex >= 0;
    const indexed = q.options.map((text, idx) => ({ text, isCorrect: hasKey && idx === q.correctIndex }));
    const shuffled = shuffleArray(indexed);
    return {
      ...q,
      options: shuffled.map((o) => o.text),
      correctIndex: hasKey ? shuffled.findIndex((o) => o.isCorrect) : null
    };
  }

  function startNewExam() {
    const s = getSelectedSet();
    if (!s) return;

    const shuffleQ = Boolean($("chk-shuffle-q")?.checked);
    const shuffleOpt = $("chk-shuffle-opt") ? Boolean($("chk-shuffle-opt").checked) : true;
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
        practiceMode: isPracticeModeSelected()
      },
      candidate: {
        name: $("input-candidate-name").value.trim() || "Candidate",
        rollNo: $("input-roll-no").value.trim() || "263510004219"
      },
      activeSection: "ALL",
      paused: false,
      timerId: null
    };

    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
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
    const titleTxt = `${ex.subjectCode} — ${ex.setTitle}`;
    const hdrEl = $("exam-header-title");
    if (hdrEl) hdrEl.textContent = titleTxt;
    const paperEl = $("sidebar-paper-title");
    if (paperEl) paperEl.textContent = titleTxt;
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
    const sel = $("exam-section-select");
    if (!sel) return;
    sel.innerHTML = "";
    sections.forEach((sec) => {
      const opt = document.createElement("option");
      opt.value = sec;
      if (sec === "ALL") {
        opt.textContent = `All Questions (${ex.questions.length})`;
      } else {
        const cnt = ex.questions.filter((q) => (q.section || "Computer Science") === sec).length;
        opt.textContent = `${sec} (${cnt})`;
      }
      if (ex.activeSection === sec) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function renderCurrentQuestion() {
    const ex = state.exam;
    const idx = ex.currentIndex;
    const q = ex.questions[idx];
    const resp = ex.responses[idx];
    const selected = ex.draftSelection !== undefined ? ex.draftSelection : resp.selectedIndex;

    $("q-number-label").textContent = `Question ${idx + 1} of ${ex.questions.length}`;
    const modePill = $("q-mode-pill");
    if (modePill) {
      const isPrac = Boolean(ex.config?.practiceMode);
      modePill.classList.toggle("hidden", !isPrac);
      modePill.classList.toggle("is-practice", isPrac);
      modePill.textContent = "Instant";
    }
    const unsavedPill = $("q-unsaved-pill");
    if (unsavedPill) {
      const hasUnsaved = !ex.config?.practiceMode && selected !== null && selected !== undefined && selected !== resp.selectedIndex;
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
    const isPractice = Boolean(ex.config?.practiceMode);
    const hasKey = q.correctIndex !== null && q.correctIndex !== undefined && q.correctIndex >= 0;
    const hasPicked = selected !== null && selected !== undefined;
    const isPracticeLocked = isPractice && resp.selectedIndex !== null && resp.selectedIndex !== undefined;

    q.options.forEach((optText, oIdx) => {
      const row = document.createElement("label");
      let extraCls = selected === oIdx ? "selected" : "";
      if (isPractice && hasPicked && hasKey) {
        if (oIdx === q.correctIndex) extraCls += " practice-correct";
        else if (oIdx === selected) extraCls += " practice-wrong";
      }
      if (isPracticeLocked) extraCls += " practice-locked";
      row.className = `q-option-row ${extraCls}`.trim();
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "cbt-option";
      radio.value = oIdx;
      radio.checked = selected === oIdx;
      if (isPracticeLocked) radio.disabled = true;

      // In Instant Practice Mode, lock choice immediately after first selection (cannot change!).
      // In Exam Mode, clicking the already-selected option toggles it OFF and clears it.
      row.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (isPractice) {
          if (isPracticeLocked) return;
          ex.draftSelection = oIdx;
          ex.responses[idx] = E.applySaveAndNext(ex.responses[idx], oIdx);
          renderCurrentQuestion();
          renderPalette();
          persistActiveSession();
          return;
        }
        if (selected === oIdx) {
          ex.draftSelection = null;
          ex.responses[idx] = E.applyClearResponse(ex.responses[idx]);
          renderCurrentQuestion();
          renderPalette();
          persistActiveSession();
          return;
        }
        ex.draftSelection = oIdx;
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
      mobilePalBtn.innerHTML = `${ICONS.menu}<span>${idx + 1}/${ex.questions.length}</span>`;
    }

    // Highlight header Mark (review flag) & Save (Dashboard bookmark) buttons
    const isMarked = resp.status === "marked" || resp.status === "answered_marked";
    const isSavedBookmarked = isQuestionBookmarked(q);
    const markBtn = $("btn-header-mark");
    if (markBtn) markBtn.classList.toggle("is-marked", isMarked);
    const saveBtn = $("btn-header-save");
    if (saveBtn) {
      saveBtn.classList.toggle("is-saved", isSavedBookmarked);
      saveBtn.setAttribute("title", isSavedBookmarked ? "Saved to Dashboard (click to remove)" : "Save question to Dashboard");
      const lbl = saveBtn.querySelector("span");
      if (lbl) lbl.textContent = isSavedBookmarked ? "Saved" : "Save";
    }

    // Show Prev disabled on Q1, and Submit ONLY on the last question
    const isFirst = idx === 0;
    const isLast = idx === ex.questions.length - 1;
    const prevBtn = $("btn-prev-q");
    if (prevBtn) prevBtn.disabled = isFirst;
    const saveNextBtn = $("btn-save-next");
    if (saveNextBtn) saveNextBtn.classList.toggle("hidden", isLast);
    const submitBtn = $("btn-submit-exam");
    if (submitBtn) submitBtn.classList.toggle("hidden", !isLast);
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
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong>${isOk ? `${ICONS.check} Correct` : `${ICONS.x} Incorrect`}</strong> &bull; Correct Answer: <strong>${rightAns}</strong></div>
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
    // Save any pending choice on the active (last) question before summarizing
    const ex = state.exam;
    if (ex && ex.draftSelection !== undefined && ex.draftSelection !== null) {
      ex.responses[ex.currentIndex] = E.applySaveAndNext(ex.responses[ex.currentIndex], ex.draftSelection);
      renderPalette();
      persistActiveSession();
    }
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
        weakBanner.innerHTML = `${ICONS.bulb}<span><strong>Focus Area for Revision:</strong> ${topWeak}. Tap <em>Retry Mistakes</em> to drill only your incorrect &amp; skipped questions.</span>`;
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
                    ? ` ${ICONS.check} Correct`
                    : idx === d.picked
                    ? hasKey
                      ? ` ${ICONS.x} Your Pick`
                      : " &bull; Your Pick"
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

  // ==================== QUESTION IMPORTER (PDF + TEXT + JSON + INLINE EDITOR) ====================
  const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const PDFJS_WORKER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  let pdfJsLoadingPromise = null;

  function ensurePdfJsLoaded() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsLoadingPromise) return pdfJsLoadingPromise;
    pdfJsLoadingPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = PDFJS_CDN;
      s.async = true;
      s.onload = () => {
        if (window.pdfjsLib) {
          if (window.location.protocol !== "file:") {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
          }
          resolve(window.pdfjsLib);
        } else {
          reject(new Error("PDF engine failed to initialize."));
        }
      };
      s.onerror = () => reject(new Error("Could not load PDF reader (check internet connection or paste text directly)."));
      document.head.appendChild(s);
    });
    return pdfJsLoadingPromise;
  }

  async function extractTextFromPdfFile(file, onProgress) {
    const pdfjsLib = await ensurePdfJsLoaded();
    const buffer = await file.arrayBuffer();
    let pdf;
    try {
      const disableWorker = window.location.protocol === "file:" || !pdfjsLib.GlobalWorkerOptions.workerSrc;
      pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer), disableWorker }).promise;
    } catch {
      pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer), disableWorker: true }).promise;
    }

    const pageTexts = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      if (onProgress) onProgress(p, pdf.numPages);
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const rows = new Map();
      for (const item of content.items || []) {
        const str = String(item.str || "");
        if (!str.trim()) continue;
        const x = item.transform ? item.transform[4] : 0;
        const y = item.transform ? Math.round(item.transform[5] / 4) * 4 : 0;
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push({ x, str });
      }
      const sortedY = [...rows.keys()].sort((a, b) => b - a);
      const lines = sortedY.map((y) =>
        rows
          .get(y)
          .sort((a, b) => a.x - b.x)
          .map((it) => it.str)
          .join(" ")
          .replace(/\s{2,}/g, " ")
          .trim()
      );
      pageTexts.push(lines.filter(Boolean).join("\n"));
    }
    return pageTexts.join("\n\n").trim();
  }

  function stripBrToNewline(html) {
    return String(html || "").replace(/<br\s*\/?>/gi, "\n");
  }

  function updateImporterStatusBanner() {
    const msg = $("imp-status-msg");
    const saveBtn = $("btn-save-imported-set");
    const qs = state.pendingImport?.questions || [];
    if (!qs.length) {
      if (saveBtn) saveBtn.disabled = true;
      return;
    }
    const missingAns = qs.filter((q) => q.correctIndex === null || q.correctIndex === undefined).length;
    if (msg) {
      msg.style.color = missingAns > 0 ? "#b45309" : "#16a34a";
      msg.textContent =
        missingAns > 0
          ? `Detected ${qs.length} question(s) — ${missingAns} missing answer key (set in preview below or keep ungraded).`
          : `Detected ${qs.length} question(s) ready! Review or edit any field below before saving.`;
    }
    if (saveBtn) saveBtn.disabled = false;
  }

  function renderImportPreviewEditor(onlyMissing = false) {
    const preview = $("imp-preview-box");
    if (!preview || !state.pendingImport) return;
    const qs = state.pendingImport.questions;
    preview.classList.remove("hidden");

    const missingCount = qs.filter((q) => q.correctIndex === null || q.correctIndex === undefined).length;
    const visibleIndices = qs
      .map((_, i) => i)
      .filter((i) => !onlyMissing || qs[i].correctIndex === null || qs[i].correctIndex === undefined);

    preview.innerHTML = "";

    const toolbar = document.createElement("div");
    toolbar.className = "imp-preview-toolbar";
    toolbar.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong>Preview &amp; Edit (${qs.length} Qs)</strong>
        ${missingCount > 0 ? `<span class="imp-warn-chip">${missingCount} missing answer</span>` : `<span style="color:#256d49;font-weight:700;font-size:12px;display:inline-flex;align-items:center;gap:4px;">${ICONS.check} All answer keys set</span>`}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${missingCount > 0 ? `<button type="button" id="btn-imp-filter-missing" class="btn btn-xs ${onlyMissing ? "btn-warning" : "btn-outline"}">${onlyMissing ? "Show All" : `Fix Missing (${missingCount})`}</button>` : ""}
        <button type="button" id="btn-imp-add-q" class="btn btn-xs btn-primary">+ Add Question</button>
      </div>
    `;
    preview.appendChild(toolbar);

    toolbar.querySelector("#btn-imp-filter-missing")?.addEventListener("click", () => {
      renderImportPreviewEditor(!onlyMissing);
    });
    toolbar.querySelector("#btn-imp-add-q")?.addEventListener("click", () => {
      qs.push({
        id: qs.length + 1,
        section: qs[qs.length - 1]?.section || "Computer Science",
        question: "New question text",
        options: ["Option A", "Option B", "Option C", "Option D"],
        correctIndex: 0,
        explanation: ""
      });
      updateImporterStatusBanner();
      renderImportPreviewEditor(false);
    });

    const listWrap = document.createElement("div");
    listWrap.className = "imp-editor-list";

    visibleIndices.forEach((idx) => {
      const q = qs[idx];
      while (!Array.isArray(q.options)) q.options = [];
      while (q.options.length < 4) q.options.push("");

      const missing = q.correctIndex === null || q.correctIndex === undefined;
      const card = document.createElement("div");
      card.className = `imp-q-card ${missing ? "missing-ans" : ""}`;

      // Header row: Q#, Section input, Up, Down, Delete
      const head = document.createElement("div");
      head.className = "imp-q-head";

      const headLeft = document.createElement("div");
      headLeft.className = "imp-q-head-left";
      const qNumBadge = document.createElement("span");
      qNumBadge.className = "imp-q-badge";
      qNumBadge.textContent = `Q${idx + 1}`;
      const secInput = document.createElement("input");
      secInput.type = "text";
      secInput.className = "form-control imp-q-sec-input";
      secInput.value = q.section || "Computer Science";
      secInput.placeholder = "Section / Topic";
      secInput.addEventListener("input", () => {
        q.section = secInput.value.trim() || "Computer Science";
      });
      headLeft.append(qNumBadge, secInput);
      if (missing) {
        const wChip = document.createElement("span");
        wChip.className = "imp-warn-chip";
        wChip.textContent = "Tap A/B/C/D";
        headLeft.appendChild(wChip);
      }

      const headActs = document.createElement("div");
      headActs.className = "imp-q-head-actions";
      const btnUp = document.createElement("button");
      btnUp.type = "button";
      btnUp.className = "btn btn-xs btn-outline";
      btnUp.innerHTML = ICONS.up;
      btnUp.title = "Move Up";
      btnUp.disabled = idx === 0;
      btnUp.addEventListener("click", () => {
        if (idx <= 0) return;
        [qs[idx - 1], qs[idx]] = [qs[idx], qs[idx - 1]];
        renderImportPreviewEditor(onlyMissing);
      });

      const btnDown = document.createElement("button");
      btnDown.type = "button";
      btnDown.className = "btn btn-xs btn-outline";
      btnDown.innerHTML = ICONS.down;
      btnDown.title = "Move Down";
      btnDown.disabled = idx >= qs.length - 1;
      btnDown.addEventListener("click", () => {
        if (idx >= qs.length - 1) return;
        [qs[idx], qs[idx + 1]] = [qs[idx + 1], qs[idx]];
        renderImportPreviewEditor(onlyMissing);
      });

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn btn-xs btn-danger-outline";
      btnDel.textContent = "Delete";
      btnDel.addEventListener("click", () => {
        qs.splice(idx, 1);
        updateImporterStatusBanner();
        renderImportPreviewEditor(onlyMissing);
      });
      headActs.append(btnUp, btnDown, btnDel);
      head.append(headLeft, headActs);

      // Question text area
      const stemArea = document.createElement("textarea");
      stemArea.className = "form-control";
      stemArea.rows = 2;
      stemArea.value = stripBrToNewline(q.question);
      stemArea.placeholder = "Question text";
      stemArea.addEventListener("input", () => {
        q.question = stemArea.value.replace(/\n/g, "<br>");
      });

      // Editable options + clickable answer key selector
      const optsGrid = document.createElement("div");
      optsGrid.className = "imp-opts-grid";
      OPTION_LETTERS.forEach((letter, oIdx) => {
        const optRow = document.createElement("div");
        optRow.className = "imp-opt-edit-row";

        const ansBtn = document.createElement("button");
        ansBtn.type = "button";
        ansBtn.className = `imp-ans-pill ${q.correctIndex === oIdx ? "active" : ""}`;
        ansBtn.innerHTML = q.correctIndex === oIdx ? `${letter} ${ICONS.check}` : letter;
        ansBtn.title = `Mark (${letter}) as correct answer`;
        ansBtn.addEventListener("click", () => {
          q.correctIndex = oIdx;
          updateImporterStatusBanner();
          renderImportPreviewEditor(onlyMissing);
        });

        const optInput = document.createElement("input");
        optInput.type = "text";
        optInput.className = "form-control";
        optInput.style.padding = "5px 8px";
        optInput.style.fontSize = "13px";
        optInput.value = q.options[oIdx] || "";
        optInput.placeholder = `Option ${letter}`;
        optInput.addEventListener("input", () => {
          q.options[oIdx] = optInput.value;
        });

        optRow.append(ansBtn, optInput);
        optsGrid.appendChild(optRow);
      });

      // Explanation input
      const expInput = document.createElement("input");
      expInput.type = "text";
      expInput.className = "form-control";
      expInput.style.padding = "5px 8px";
      expInput.style.fontSize = "12.5px";
      expInput.value = q.explanation || "";
      expInput.placeholder = "Optional explanation / solution note";
      expInput.addEventListener("input", () => {
        q.explanation = expInput.value;
      });

      card.append(head, stemArea, optsGrid, expInput);
      listWrap.appendChild(card);
    });

    preview.appendChild(listWrap);
  }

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
      updateImporterStatusBanner();
      renderImportPreviewEditor(false);
    } catch (err) {
      state.pendingImport = null;
      msg.style.color = "#dc2626";
      msg.textContent = err.message;
      preview.classList.add("hidden");
      saveBtn.disabled = true;
    }
  }

  async function handleImportedFile(file) {
    if (!file) return;
    const msg = $("imp-status-msg");
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!$("imp-title").value.trim()) {
      $("imp-title").value = file.name.replace(/\.(pdf|txt|md|json)$/i, "");
    }
    if (isPdf) {
      msg.style.color = "var(--nta-blue)";
      msg.textContent = "Reading PDF pages locally...";
      try {
        const text = await extractTextFromPdfFile(file, (cur, total) => {
          msg.textContent = `Reading PDF page ${cur} of ${total}...`;
        });
        if (!text || text.replace(/\s+/g, "").length < 15) {
          msg.style.color = "#dc2626";
          msg.textContent =
            "This PDF has no selectable text (looks scanned/image-only). Extract text with MLPocr (rahool.me) first, then paste below!";
          return;
        }
        $("imp-raw-text").value = text;
        const det = $("imp-raw-details");
        if (det) det.open = false;
        previewImportedQuestions();
      } catch (err) {
        msg.style.color = "#dc2626";
        msg.textContent = err?.message || "Could not read PDF file.";
      }
    } else {
      $("imp-raw-text").value = await file.text();
      previewImportedQuestions();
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

    document.querySelectorAll('input[name="test-mode"]').forEach((r) => {
      r.addEventListener("change", syncModeCardsUI);
    });
    syncModeCardsUI();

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

    // Live Exam Actions (single compact bar + Dashboard Bookmark Save)
    $("exam-section-select")?.addEventListener("change", (e) => {
      const ex = state.exam;
      if (!ex) return;
      const sec = e.target.value;
      ex.activeSection = sec;
      if (sec !== "ALL") {
        const firstIdx = ex.questions.findIndex((q) => (q.section || "Computer Science") === sec);
        if (firstIdx >= 0) navigateToQuestion(firstIdx);
      }
      renderPalette();
    });
    $("btn-save-next")?.addEventListener("click", handleSaveAndNext);
    $("btn-header-save")?.addEventListener("click", () => {
      const ex = state.exam;
      if (!ex) return;
      const q = ex.questions[ex.currentIndex];
      toggleBookmarkQuestion(q, ex.setTitle);
      renderCurrentQuestion();
      renderSavedQuestions();
    });
    $("btn-practice-saved")?.addEventListener("click", startSavedQuestionsPractice);
    $("btn-clear-saved-q")?.addEventListener("click", () => {
      if (!confirm("Remove all saved questions from your dashboard?")) return;
      setSavedQuestions([]);
      renderSavedQuestions();
    });
    $("btn-header-mark")?.addEventListener("click", () => {
      const ex = state.exam;
      if (!ex) return;
      const curResp = ex.responses[ex.currentIndex];
      const wasMarked = curResp.status === "marked" || curResp.status === "answered_marked";
      if (wasMarked) {
        const effSel = ex.draftSelection !== undefined ? ex.draftSelection : curResp.selectedIndex;
        ex.responses[ex.currentIndex] = (effSel !== null && effSel !== undefined)
          ? E.applySaveAndNext(curResp, effSel)
          : E.applyClearResponse(curResp);
      } else {
        ex.responses[ex.currentIndex] = E.applySaveAndMark(curResp, ex.draftSelection);
      }
      renderCurrentQuestion();
      renderPalette();
      persistActiveSession();
    });
    $("btn-save-mark")?.addEventListener("click", handleSaveAndMark);
    $("btn-mark-next")?.addEventListener("click", handleMarkAndNext);
    $("btn-clear-response")?.addEventListener("click", handleClearResponse);
    $("btn-prev-q")?.addEventListener("click", movePrev);
    $("btn-next-q")?.addEventListener("click", moveNext);
    $("btn-submit-exam")?.addEventListener("click", openSubmitModal);
    $("btn-confirm-submit")?.addEventListener("click", () => finalizeAndSubmitExam(false));

    $("btn-mobile-palette")?.addEventListener("click", () => {
      const sb = $("exam-sidebar");
      const view = $("view-exam");
      if (window.innerWidth > 920 && sb && sb.classList.contains("collapsed")) {
        sb.classList.remove("collapsed");
        if (view) view.classList.remove("palette-hidden");
        const tog = $("btn-toggle-sidebar");
        if (tog) tog.innerHTML = "&rsaquo;";
      } else {
        openMobilePalette();
      }
    });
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
    // Sync initial label for exam theme button inside Options menu
    applyTheme(document.documentElement.getAttribute("data-theme") || "light");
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
      const view = $("view-exam");
      const collapsed = sb.classList.toggle("collapsed");
      if (view) view.classList.toggle("palette-hidden", collapsed);
      $("btn-toggle-sidebar").innerHTML = collapsed ? "&lsaquo;" : "&rsaquo;";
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
      const det = $("imp-raw-details");
      if (det) det.open = true;
      openModal("modal-importer");
    });
    $("imp-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (file) await handleImportedFile(file);
    });
    const impDrop = $("imp-dropzone");
    if (impDrop) {
      impDrop.addEventListener("dragover", (e) => {
        e.preventDefault();
        impDrop.classList.add("dragover");
      });
      impDrop.addEventListener("dragleave", () => impDrop.classList.remove("dragover"));
      impDrop.addEventListener("drop", async (e) => {
        e.preventDefault();
        impDrop.classList.remove("dragover");
        const file = e.dataTransfer?.files?.[0];
        if (file) await handleImportedFile(file);
      });
    }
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
      const selectOptionByKey = (idx) => {
        if (idx >= state.exam.questions[state.exam.currentIndex].options.length) return;
        state.exam.draftSelection = idx;
        if (state.exam.config?.practiceMode) {
          state.exam.responses[state.exam.currentIndex] = E.applySaveAndNext(state.exam.responses[state.exam.currentIndex], idx);
          renderPalette();
          persistActiveSession();
        }
        renderCurrentQuestion();
      };
      if (["1", "2", "3", "4"].includes(k)) {
        selectOptionByKey(Number(k) - 1);
      } else if (["a", "b", "c", "d"].includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        selectOptionByKey(k.charCodeAt(0) - 97);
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
    renderSavedQuestions();
    checkResumeBanner();
    bindEvents();
  }

  init();
})();
