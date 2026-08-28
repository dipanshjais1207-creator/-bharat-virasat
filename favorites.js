// routes/favorites.js
const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// All favorites routes require login
router.use(requireAuth);

// GET /api/favorites - the logged-in user's saved items, with full item details
router.get("/", (req, res) => {
  const rows = db
    .prepare(
      `SELECT h.* FROM favorites f
       JOIN heritage_items h ON h.id = f.item_id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(req.user.id);
  res.json(rows);
});

// POST /api/favorites/:itemId - add a favorite
router.post("/:itemId", (req, res) => {
  const item = db.prepare("SELECT id FROM heritage_items WHERE id = ?").get(req.params.itemId);
  if (!item) return res.status(404).json({ error: "That heritage item was not found." });

  try {
    db.prepare("INSERT INTO favorites (user_id, item_id) VALUES (?, ?)").run(
      req.user.id,
      req.params.itemId
    );
  } catch (e) {
    // UNIQUE constraint means it's already favorited - treat as success
  }
  res.status(201).json({ success: true });
});

// DELETE /api/favorites/:itemId - remove a favorite
router.delete("/:itemId", (req, res) => {
  db.prepare("DELETE FROM favorites WHERE user_id = ? AND item_id = ?").run(
    req.user.id,
    req.params.itemId
  );
  res.json({ success: true });
});

module.exports = router;
