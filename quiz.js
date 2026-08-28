// routes/quiz.js
const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// GET /api/quiz/questions?count=10&category=Festivals
// Never sends the correct_option to the client.
router.get("/questions", (req, res) => {
  const count = Math.min(Math.max(parseInt(req.query.count, 10) || 10, 1), 25);
  let rows;
  if (req.query.category) {
    rows = db
      .prepare("SELECT id, category, question, option_a, option_b, option_c, option_d FROM quiz_questions WHERE category = ?")
      .all(req.query.category);
  } else {
    rows = db
      .prepare("SELECT id, category, question, option_a, option_b, option_c, option_d FROM quiz_questions")
      .all();
  }
  res.json(shuffle(rows).slice(0, count));
});

// POST /api/quiz/submit  { answers: [{ questionId, selected }] }
// Score is always computed on the server from the stored correct answers.
router.post("/submit", requireAuth, (req, res) => {
  const { answers } = req.body || {};
  if (!Array.isArray(answers) || answers.length === 0) {
    return res.status(400).json({ error: "Please submit at least one answer." });
  }

  const getAnswer = db.prepare("SELECT correct_option FROM quiz_questions WHERE id = ?");
  let score = 0;
  const results = answers.map((a) => {
    const row = getAnswer.get(a.questionId);
    const correct = row ? row.correct_option : null;
    const isCorrect = !!correct && correct === a.selected;
    if (isCorrect) score += 1;
    return { questionId: a.questionId, correct, selected: a.selected, isCorrect };
  });

  const total = answers.length;
  db.prepare("INSERT INTO quiz_attempts (user_id, score, total) VALUES (?, ?, ?)").run(
    req.user.id,
    score,
    total
  );

  res.json({ score, total, results });
});

// GET /api/quiz/history - the logged-in user's past attempts
router.get("/history", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      "SELECT id, score, total, taken_at FROM quiz_attempts WHERE user_id = ? ORDER BY taken_at DESC LIMIT 50"
    )
    .all(req.user.id);
  res.json(rows);
});

// GET /api/quiz/leaderboard - public, best single attempt per user
router.get("/leaderboard", (req, res) => {
  const rows = db
    .prepare(
      `SELECT u.name AS name,
              MAX(CAST(a.score AS FLOAT) / a.total) AS best_ratio,
              MAX(a.score) AS best_score,
              a.total AS total
       FROM quiz_attempts a
       JOIN users u ON u.id = a.user_id
       GROUP BY a.user_id
       ORDER BY best_ratio DESC, best_score DESC
       LIMIT 20`
    )
    .all();
  res.json(rows);
});

module.exports = router;
