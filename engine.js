/**
 * Pure CBT Engine: NTA state transitions, evaluation/scoring, time formatting,
 * and smart JSON / Plain-Text MCQ parser.
 * Attaches to globalThis.CBTEngine so it works via <script> on file:// AND in Node tests.
 */
(function (root) {
  const Q_STATUS = {
    NOT_VISITED: "not_visited",
    NOT_ANSWERED: "not_answered",
    ANSWERED: "answered",
    MARKED: "marked",
    ANSWERED_MARKED: "answered_marked"
  };

  function createInitialResponses(questions) {
    return questions.map((q) => ({
      questionId: q.id,
      selectedIndex: null,
      status: Q_STATUS.NOT_VISITED,
      timeSpentSec: 0
    }));
  }

  function markVisited(response) {
    if (response.status === Q_STATUS.NOT_VISITED) {
      return { ...response, status: Q_STATUS.NOT_ANSWERED };
    }
    return response;
  }

  function applySaveAndNext(response, selectedIndex) {
    const hasSelection = selectedIndex !== null && selectedIndex !== undefined;
    return {
      ...response,
      selectedIndex: hasSelection ? selectedIndex : null,
      status: hasSelection ? Q_STATUS.ANSWERED : Q_STATUS.NOT_ANSWERED
    };
  }

  function applySaveAndMark(response, selectedIndex) {
    const hasSelection = selectedIndex !== null && selectedIndex !== undefined;
    return {
      ...response,
      selectedIndex: hasSelection ? selectedIndex : null,
      status: hasSelection ? Q_STATUS.ANSWERED_MARKED : Q_STATUS.MARKED
    };
  }

  function applyClearResponse(response) {
    return {
      ...response,
      selectedIndex: null,
      status: Q_STATUS.NOT_ANSWERED
    };
  }

  function computePaletteCounts(responses) {
    const counts = {
      answered: 0,
      not_answered: 0,
      not_visited: 0,
      marked: 0,
      answered_marked: 0
    };
    for (const r of responses) {
      if (counts[r.status] !== undefined) {
        counts[r.status] += 1;
      }
    }
    return counts;
  }

  function evaluateExam(questions, responses, config = {}) {
    const pos = Number(config.positiveMarks ?? 4);
    const neg = Number(config.negativeMarks ?? 1);

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let totalTimeSec = 0;
    const topicMap = new Map();
    const details = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const r = responses[i] || {
        selectedIndex: null,
        status: Q_STATUS.NOT_VISITED,
        timeSpentSec: 0
      };
      const section = q.section || "General CS";
      const isEvaluatedStatus =
        r.status === Q_STATUS.ANSWERED || r.status === Q_STATUS.ANSWERED_MARKED;
      const picked =
        isEvaluatedStatus && r.selectedIndex !== null ? r.selectedIndex : null;

      let outcome = "unattempted";
      let delta = 0;
      if (picked !== null) {
        if (q.correctIndex === null || q.correctIndex === undefined || q.correctIndex < 0) {
          outcome = "ungraded";
          delta = 0;
        } else if (picked === q.correctIndex) {
          outcome = "correct";
          correct += 1;
          delta = pos;
        } else {
          outcome = "incorrect";
          incorrect += 1;
          delta = -neg;
        }
      } else {
        unattempted += 1;
      }

      const timeSec = r.timeSpentSec || 0;
      totalTimeSec += timeSec;

      if (!topicMap.has(section)) {
        topicMap.set(section, {
          section,
          total: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          score: 0,
          timeSec: 0
        });
      }
      const t = topicMap.get(section);
      t.total += 1;
      if (t[outcome] !== undefined) t[outcome] += 1;
      t.score += delta;
      t.timeSec += timeSec;

      details.push({
        index: i,
        question: q,
        response: r,
        picked,
        outcome,
        marksAwarded: delta
      });
    }

    const maxMarks = questions.length * pos;
    const netScore = correct * pos - incorrect * neg;
    const attempted = correct + incorrect;
    const accuracy =
      attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : 0;
    const percentage =
      maxMarks > 0 ? Math.round((netScore / maxMarks) * 1000) / 10 : 0;

    return {
      totalQuestions: questions.length,
      maxMarks,
      netScore,
      correct,
      incorrect,
      unattempted,
      attempted,
      accuracy,
      percentage,
      totalTimeSec,
      positiveTotal: correct * pos,
      negativeTotal: incorrect * neg,
      topics: Array.from(topicMap.values()),
      details
    };
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function formatMinSec(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }

  function normalizeQuestion(q, idx) {
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o ?? "").trim()) : [];
    let correctIndex = null;
    if (q.correctIndex !== null && q.correctIndex !== undefined && q.correctIndex !== "") {
      const parsedIdx = Number(q.correctIndex);
      if (!Number.isNaN(parsedIdx) && parsedIdx >= 0 && parsedIdx < options.length) {
        correctIndex = parsedIdx;
      }
    } else if (q.answerIndex !== null && q.answerIndex !== undefined && q.answerIndex !== "") {
      const parsedIdx = Number(q.answerIndex);
      if (!Number.isNaN(parsedIdx) && parsedIdx >= 0 && parsedIdx < options.length) {
        correctIndex = parsedIdx;
      }
    }
    if (typeof q.answer === "string" && q.answer.trim()) {
      const ch = q.answer.trim().toUpperCase();
      if (["A", "B", "C", "D"].includes(ch)) {
        const ai = ch.charCodeAt(0) - 65;
        if (ai < options.length) correctIndex = ai;
      }
    }
    return {
      id: q.id ?? idx + 1,
      section: q.section || "Computer Science",
      question: String(q.question || "").replace(/\n/g, "<br>"),
      options,
      correctIndex,
      explanation: q.explanation ? String(q.explanation) : ""
    };
  }

  function splitInlineOptions(line) {
    // Split lines like "(A) opt1 (B) opt2" or "A) opt1  B) opt2" into separate option lines
    const markerRe = /(?:^|\s)\(?([A-Da-d])(?:\)|\.|\s\))\s+/g;
    const hits = [];
    let m;
    while ((m = markerRe.exec(line)) !== null) {
      hits.push({
        letter: m[1].toUpperCase(),
        matchStart: m.index,
        textStart: m.index + m[0].length
      });
    }
    if (hits.length < 2) return null;
    const out = [];
    const prefix = line.slice(0, hits[0].matchStart).trim();
    if (prefix) out.push(prefix);
    for (let i = 0; i < hits.length; i++) {
      const end = i + 1 < hits.length ? hits[i + 1].matchStart : line.length;
      const body = line.slice(hits[i].textStart, end).trim();
      out.push(`${hits[i].letter}) ${body}`);
    }
    return out;
  }

  function parseAnswerKeyBlock(rawLines) {
    const map = new Map();
    const pairRe = /(?:^|[\s,;|])(?:Q(?:uestion)?\.?\s*)?(\d{1,3})\s*(?:[.):\-=>\s]+)\(?([A-Da-d])\)?(?=$|[\s,;|.])/gi;
    for (const ln of rawLines) {
      let m;
      while ((m = pairRe.exec(ln)) !== null) {
        const qNum = Number(m[1]);
        const ansIdx = m[2].toUpperCase().charCodeAt(0) - 65;
        if (qNum > 0 && ansIdx >= 0 && ansIdx <= 3) {
          map.set(qNum, ansIdx);
        }
      }
    }
    return map;
  }

  function parseQuestionInput(rawText) {
    const trimmed = (rawText || "").trim();
    if (!trimmed) {
      throw new Error("Input is empty.");
    }

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error(
          "JSON must be an array of questions or an object with a 'questions' array."
        );
      }
      return {
        meta: Array.isArray(parsed) ? {} : parsed,
        questions: list.map((q, idx) => normalizeQuestion(q, idx))
      };
    }

    const rawLines = trimmed.replace(/\r\n/g, "\n").split("\n");
    const lines = [];
    const trailingAnswerLines = [];
    let inAnswerKeySection = false;

    for (const rawLine of rawLines) {
      const t = rawLine.trim();
      if (!t) continue;
      if (/^(?:---\s*)?(?:page\s*\d+(?:\s*of\s*\d+)?|\d+\s*\/\s*\d+)(?:\s*---)?$/i.test(t)) {
        continue;
      }
      if (/^(?:answer\s*key|solutions?\s*key|answers\s*table)\s*[:\-]?$/i.test(t)) {
        inAnswerKeySection = true;
        continue;
      }
      if (inAnswerKeySection) {
        trailingAnswerLines.push(t);
        continue;
      }
      const splitOpts = splitInlineOptions(t);
      if (splitOpts) {
        lines.push(...splitOpts);
      } else {
        lines.push(t);
      }
    }

    const trailingKeyMap = parseAnswerKeyBlock(trailingAnswerLines);
    const questions = [];
    let cur = null;
    let lastTarget = null;
    let lastOptIdx = -1;

    const flushCurrent = () => {
      if (!cur) return;
      if (!cur.question.trim() || cur.options.length < 2) {
        throw new Error(
          `Could not parse question "${cur.question.slice(0, 40)}..." — needs question text and at least 2 options.`
        );
      }
      while (cur.options.length < 4) cur.options.push("N/A");
      if (!cur._hasExplicitAns && trailingKeyMap.has(cur.id)) {
        cur.correctIndex = trailingKeyMap.get(cur.id);
        cur._hasExplicitAns = true;
      }
      if (!cur._hasExplicitAns) {
        cur.correctIndex = null;
      }
      questions.push(normalizeQuestion(cur, questions.length));
      cur = null;
      lastTarget = null;
      lastOptIdx = -1;
    };

    for (const line of lines) {
      const qMatch = line.match(/^(?:Q(?:uestion)?\.?\s*)?(\d+)\s*[.):\-]\s+(.*)$/i);
      if (qMatch && (!cur || cur.options.length >= 2 || cur._hasExplicitAns)) {
        flushCurrent();
        let stem = qMatch[2].trim();
        let section = "Computer Science";
        const secMatch = stem.match(/^\[([^\]]+)\]\s*(.*)$/);
        if (secMatch) {
          section = secMatch[1].trim();
          stem = secMatch[2].trim();
        }
        cur = {
          id: Number(qMatch[1]) || questions.length + 1,
          section,
          question: stem,
          options: [],
          correctIndex: null,
          _hasExplicitAns: false,
          explanation: ""
        };
        lastTarget = "question";
        continue;
      }

      if (!cur) {
        cur = {
          id: 1,
          section: "Computer Science",
          question: line,
          options: [],
          correctIndex: null,
          _hasExplicitAns: false,
          explanation: ""
        };
        lastTarget = "question";
        continue;
      }

      const ansMatch = line.match(
        /^(?:Ans(?:wer)?|Correct(?:\s*(?:Option|Answer))?|Key)\s*[:.\-]\s*(?:Option\s*)?\(?([A-Da-d1-4])\)?/i
      );
      if (ansMatch) {
        const tok = ansMatch[1].toUpperCase();
        cur.correctIndex = ["A", "B", "C", "D"].includes(tok)
          ? tok.charCodeAt(0) - 65
          : Number(tok) - 1;
        cur._hasExplicitAns = true;
        lastTarget = null;
        continue;
      }

      const expMatch = line.match(
        /^(?:Exp(?:lanation)?|Solution|Hint)\s*[:\-]\s*(.*)$/i
      );
      if (expMatch) {
        cur.explanation = expMatch[1].trim();
        lastTarget = "explanation";
        continue;
      }

      const optMatch = line.match(/^\(?([A-Da-d])\)?[.):]\s+(.*)$/);
      if (optMatch) {
        const optIdx = optMatch[1].toUpperCase().charCodeAt(0) - 65;
        cur.options[optIdx] = optMatch[2].trim();
        lastTarget = "option";
        lastOptIdx = optIdx;
        continue;
      }

      if (lastTarget === "question") {
        cur.question += "\n" + line;
      } else if (lastTarget === "option" && lastOptIdx >= 0) {
        cur.options[lastOptIdx] += " " + line;
      } else if (lastTarget === "explanation") {
        cur.explanation += " " + line;
      }
    }

    flushCurrent();
    if (questions.length === 0) {
      throw new Error("No questions detected. Check the format and try again.");
    }
    return { meta: {}, questions };
  }

  function getAdjacentIndex(questions, currentIndex, activeSection, step) {
    if (!questions || questions.length === 0) return -1;
    const indices = [];
    for (let i = 0; i < questions.length; i++) {
      const sec = questions[i].section || "Computer Science";
      if (!activeSection || activeSection === "ALL" || sec === activeSection) {
        indices.push(i);
      }
    }
    if (indices.length === 0) return currentIndex;
    const pos = indices.indexOf(currentIndex);
    if (pos === -1) return indices[0];
    return indices[(pos + step + indices.length) % indices.length];
  }

  root.CBTEngine = {
    Q_STATUS,
    createInitialResponses,
    markVisited,
    applySaveAndNext,
    applySaveAndMark,
    applyClearResponse,
    computePaletteCounts,
    evaluateExam,
    formatClock,
    formatMinSec,
    parseQuestionInput,
    getAdjacentIndex
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
