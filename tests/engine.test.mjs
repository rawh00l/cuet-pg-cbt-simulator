import assert from "node:assert/strict";
import "../engine.js";

const E = globalThis.CBTEngine;

// 1. Test NTA status transitions & scoring (+4 / -1, answered_marked evaluated, marked NOT evaluated)
const sampleQuestions = [
  { id: 1, section: "OS", question: "Q1", options: ["a", "b", "c", "d"], correctIndex: 1 },
  { id: 2, section: "OS", question: "Q2", options: ["a", "b", "c", "d"], correctIndex: 0 },
  { id: 3, section: "DBMS", question: "Q3", options: ["a", "b", "c", "d"], correctIndex: 2 },
  { id: 4, section: "CN", question: "Q4", options: ["a", "b", "c", "d"], correctIndex: 3 }
];

let resps = E.createInitialResponses(sampleQuestions);
resps[0] = E.applySaveAndNext(resps[0], 1); // Correct -> +4
resps[1] = E.applySaveAndMark(resps[1], 2); // Wrong & Marked -> -1 (evaluated!)
resps[2] = E.applySaveAndMark(resps[2], null); // Marked without answer -> 0 (not evaluated)
// resps[3] remains not_visited -> 0

const counts = E.computePaletteCounts(resps);
assert.equal(counts.answered, 1);
assert.equal(counts.answered_marked, 1);
assert.equal(counts.marked, 1);
assert.equal(counts.not_visited, 1);

const ev = E.evaluateExam(sampleQuestions, resps, { positiveMarks: 4, negativeMarks: 1 });
assert.equal(ev.correct, 1);
assert.equal(ev.incorrect, 1);
assert.equal(ev.unattempted, 2);
assert.equal(ev.netScore, 3);
assert.equal(ev.maxMarks, 16);

// 2. Test Plain-Text MCQ Parser
const rawText = `
1. [Operating Systems] Which scheduling can cause starvation?
A) FCFS
B) SJF
C) Round Robin
D) None
Answer: B
Explanation: SJF can starve long jobs.

2. [DBMS] Default MySQL port?
A) 5432
B) 3306
C) 1521
D) 27017
Ans: B
`;

const parsed = E.parseQuestionInput(rawText);
assert.equal(parsed.questions.length, 2);
assert.equal(parsed.questions[0].section, "Operating Systems");
assert.equal(parsed.questions[0].correctIndex, 1);
assert.equal(parsed.questions[1].correctIndex, 1);

// 3. Test PDF-style inline options, page noise, and trailing Answer Key table
const pdfLikeText = `
Page 1 of 2
Q1. [CN] What is the port of HTTPS?
(A) 21  (B) 80  (C) 443  (D) 22
Q2: Which structure follows FIFO?
a) Stack (b) Queue (c) Tree (d) Graph
Q3. Missing key question?
A) One
B) Two
C) Three
D) Four

Answer Key
1-C, 2. B
`;
const parsedPdf = E.parseQuestionInput(pdfLikeText);
assert.equal(parsedPdf.questions.length, 3);
assert.equal(parsedPdf.questions[0].section, "CN");
assert.equal(parsedPdf.questions[0].options[2], "443");
assert.equal(parsedPdf.questions[0].correctIndex, 2);
assert.equal(parsedPdf.questions[1].correctIndex, 1);
assert.equal(parsedPdf.questions[2].correctIndex, null);

// 4. Test section-scoped Next/Back navigation
assert.equal(E.getAdjacentIndex(sampleQuestions, 0, "OS", 1), 1);
assert.equal(E.getAdjacentIndex(sampleQuestions, 1, "OS", 1), 0); // wraps inside OS only!
assert.equal(E.getAdjacentIndex(sampleQuestions, 0, "OS", -1), 1);
assert.equal(E.getAdjacentIndex(sampleQuestions, 1, "ALL", 1), 2);

console.log("ALL CBT ENGINE TESTS PASSED");
