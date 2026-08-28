// db.js
// Sets up the SQLite database, creates tables if they don't exist yet,
// and seeds it with heritage content + quiz questions + an admin account
// the very first time the app is run. Everything after that persists on
// disk in data/heritage.sqlite - this is a real database, not mock data.

const path = require("path");
const bcrypt = require("bcryptjs");
const { DatabaseSync } = require("node:sqlite"); // built into Node.js - nothing to compile or install

const DB_PATH = path.join(__dirname, "data", "heritage.sqlite");
const rawDb = new DatabaseSync(DB_PATH);

// A tiny wrapper so the rest of this file can use the same simple
// prepare().run/get/all() style regardless of which SQLite driver is used.
const db = {
  exec(sql) {
    rawDb.exec(sql);
  },
  pragma(str) {
    try {
      rawDb.exec(`PRAGMA ${str}`);
    } catch (e) {
      /* not all pragmas matter here; safe to ignore */
    }
  },
  prepare(sql) {
    const stmt = rawDb.prepare(sql);
    return {
      run: (...params) => {
        const info = stmt.run(...params);
        return { lastInsertRowid: info.lastInsertRowid, changes: info.changes };
      },
      get: (...params) => stmt.get(...params),
      all: (...params) => stmt.all(...params),
    };
  },
  transaction(fn) {
    return (arr) => {
      rawDb.exec("BEGIN");
      try {
        fn(arr);
        rawDb.exec("COMMIT");
      } catch (e) {
        rawDb.exec("ROLLBACK");
        throw e;
      }
    };
  },
};

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS heritage_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    state TEXT NOT NULL,
    period TEXT,
    summary TEXT NOT NULL,
    details TEXT,
    emoji TEXT DEFAULT '🏛️',
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES heritage_items(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_option TEXT NOT NULL CHECK(correct_option IN ('a','b','c','d'))
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    taken_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// ---------- One-time seeding ----------

const itemCount = db.prepare("SELECT COUNT(*) AS n FROM heritage_items").get().n;
if (itemCount === 0) {
  const insertItem = db.prepare(`
    INSERT INTO heritage_items (category, title, state, period, summary, details, emoji)
    VALUES (@category, @title, @state, @period, @summary, @details, @emoji)
  `);
  const items = require("./data/heritage_seed.json");
  const insertMany = db.transaction((rows) => {
    for (const row of rows) insertItem.run(row);
  });
  insertMany(items);
  console.log(`Seeded ${items.length} heritage items.`);
}

const questionCount = db.prepare("SELECT COUNT(*) AS n FROM quiz_questions").get().n;
if (questionCount === 0) {
  const insertQ = db.prepare(`
    INSERT INTO quiz_questions (category, question, option_a, option_b, option_c, option_d, correct_option)
    VALUES (@category, @question, @option_a, @option_b, @option_c, @option_d, @correct_option)
  `);
  const questions = require("./data/quiz_seed.json");
  const insertMany = db.transaction((rows) => {
    for (const row of rows) insertQ.run(row);
  });
  insertMany(questions);
  console.log(`Seeded ${questions.length} quiz questions.`);
}

const userCount = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
if (userCount === 0) {
  const name = process.env.ADMIN_NAME || "Admin";
  const email = process.env.ADMIN_EMAIL || "admin@bharatvirasat.in";
  const password = process.env.ADMIN_PASSWORD || "Admin@123";
  const hash = bcrypt.hashSync(password, 10);
  db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')"
  ).run(name, email, hash);
  console.log(`Seeded admin account -> ${email} / ${password} (change this password after first login)`);
}

module.exports = db;
