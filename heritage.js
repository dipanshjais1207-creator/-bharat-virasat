// routes/heritage.js
const express = require("express");
const db = require("../db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// GET /api/heritage/categories - distinct category + state lists, for building filters
router.get("/categories", (req, res) => {
  const categories = db
    .prepare("SELECT DISTINCT category FROM heritage_items ORDER BY category")
    .all()
    .map((r) => r.category);
  const states = db
    .prepare("SELECT DISTINCT state FROM heritage_items ORDER BY state")
    .all()
    .map((r) => r.state);
  res.json({ categories, states });
});

// GET /api/heritage?search=&category=&state=
router.get("/", (req, res) => {
  const { search, category, state } = req.query;
  let sql = "SELECT * FROM heritage_items WHERE 1=1";
  const params = [];

  if (category) {
    sql += " AND category = ?";
    params.push(category);
  }
  if (state) {
    sql += " AND state = ?";
    params.push(state);
  }
  if (search && search.trim()) {
    sql += " AND (title LIKE ? OR summary LIKE ? OR details LIKE ? OR state LIKE ?)";
    const like = `%${search.trim()}%`;
    params.push(like, like, like, like);
  }
  sql += " ORDER BY title ASC";

  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

// GET /api/heritage/:id
router.get("/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM heritage_items WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "That heritage item was not found." });
  res.json(row);
});

function validatePayload(body) {
  const { category, title, state, summary } = body || {};
  if (!category || !title || !state || !summary) {
    return "Category, title, state, and a short summary are all required.";
  }
  return null;
}

// POST /api/heritage (admin only)
router.post("/", requireAuth, requireAdmin, (req, res) => {
  const err = validatePayload(req.body);
  if (err) return res.status(400).json({ error: err });

  const { category, title, state, period, summary, details, emoji } = req.body;
  const info = db
    .prepare(
      `INSERT INTO heritage_items (category, title, state, period, summary, details, emoji, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(category, title, state, period || null, summary, details || null, emoji || "🏛️", req.user.id);

  const created = db.prepare("SELECT * FROM heritage_items WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json(created);
});

// PUT /api/heritage/:id (admin only)
router.put("/:id", requireAuth, requireAdmin, (req, res) => {
  const existing = db.prepare("SELECT * FROM heritage_items WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "That heritage item was not found." });

  const err = validatePayload(req.body);
  if (err) return res.status(400).json({ error: err });

  const { category, title, state, period, summary, details, emoji } = req.body;
  db.prepare(
    `UPDATE heritage_items
     SET category = ?, title = ?, state = ?, period = ?, summary = ?, details = ?, emoji = ?
     WHERE id = ?`
  ).run(category, title, state, period || null, summary, details || null, emoji || "🏛️", req.params.id);

  const updated = db.prepare("SELECT * FROM heritage_items WHERE id = ?").get(req.params.id);
  res.json(updated);
});

// DELETE /api/heritage/:id (admin only)
router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
  const existing = db.prepare("SELECT * FROM heritage_items WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "That heritage item was not found." });

  db.prepare("DELETE FROM heritage_items WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
