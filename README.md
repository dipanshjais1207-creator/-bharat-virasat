# Bharat Virasat (भारत विरासत) — India's Living Heritage

A simple, fully-functional full-stack web app built as a student innovation project. It documents India's cultural heritage — festivals, monuments, classical dance, art & craft, cuisine, and languages — and lets people browse, save favourites, and take a scored quiz.

**No AI is used anywhere in this app.** Everything is a real, working backend:
- Passwords are hashed with **bcrypt** and never stored in plain text.
- Login uses real **JWT** session tokens, verified on the server for every protected request.
- Data lives in a real **SQLite** database on disk (`data/heritage.sqlite`), not in-memory mock arrays.
- Favorites and quiz scores are actually written to the database per user.
- Quiz scoring happens **on the server**, using the correct answers stored in the database — the browser is never told the correct answer in advance.

## Tech stack

- **Backend:** Node.js, Express, bcryptjs, jsonwebtoken
- **Frontend:** Plain HTML/CSS/JavaScript (no framework, no build step) — a small hash-router single-page app
- **Database:** SQLite, via Node's **built-in** `node:sqlite` module (a single file, no separate database server, and nothing to compile)

Because the database support is built into Node.js itself (available in Node 22.5+),
`npm install` never needs a C++ compiler or Visual Studio Build Tools — a common
stumbling block with other SQLite packages on Windows. **Requires Node.js 22.5 or
later** — check with `node --version`, and grab the current LTS from
[nodejs.org](https://nodejs.org) if you're on an older version.

## Features

1. **Real accounts** — sign up, log in, sessions persisted with JWT.
2. **Heritage catalog** — 34 seeded entries across 6 categories and multiple states, with search and filters.
3. **Favorites** — logged-in users can save/unsave items; saved per account in the database.
4. **Quiz** — 25 seeded questions, pick a category and question count, get scored server-side, with history saved.
5. **Leaderboard** — public ranking of best quiz scores across all users.
6. **Admin panel** — the seeded admin account can add, edit, and delete catalog entries through a real form backed by the API (not a demo/fake CRUD).

## Getting started

```bash
cd heritage-project
npm install
cp .env.example .env      # then edit .env if you want to change the JWT secret or admin login
npm start
```

Open **http://localhost:3000** in your browser.

The first time the server runs, it automatically:
- Creates the SQLite database file at `data/heritage.sqlite`
- Seeds it with heritage entries and quiz questions
- Creates one admin account using the values in `.env` (defaults to `admin@bharatvirasat.in` / `Admin@123` if you don't set your own — **change this password after your first login**)

## Project structure

```
heritage-project/
├── server.js              Express app entry point
├── db.js                  SQLite schema + one-time seeding
├── middleware/auth.js     JWT verification + admin check
├── routes/
│   ├── auth.js            register / login / me
│   ├── heritage.js        browse + admin CRUD for catalog items
│   ├── favorites.js       per-user saved items
│   └── quiz.js            questions, server-side scoring, history, leaderboard
├── data/
│   ├── heritage_seed.json seed content for the catalog
│   └── quiz_seed.json     seed quiz questions & answers
└── public/                the frontend (index.html, css/, js/)
```

## API reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create an account |
| POST | `/api/auth/login` | — | Log in, returns a JWT |
| GET | `/api/auth/me` | user | Current logged-in user |
| GET | `/api/heritage` | — | List/search/filter catalog items |
| GET | `/api/heritage/categories` | — | Distinct categories & states |
| GET | `/api/heritage/:id` | — | Single item |
| POST | `/api/heritage` | admin | Add a catalog item |
| PUT | `/api/heritage/:id` | admin | Edit a catalog item |
| DELETE | `/api/heritage/:id` | admin | Delete a catalog item |
| GET | `/api/favorites` | user | Your saved items |
| POST | `/api/favorites/:itemId` | user | Save an item |
| DELETE | `/api/favorites/:itemId` | user | Unsave an item |
| GET | `/api/quiz/questions` | — | Get quiz questions (answers withheld) |
| POST | `/api/quiz/submit` | user | Submit answers, scored on the server |
| GET | `/api/quiz/history` | user | Your past attempts |
| GET | `/api/quiz/leaderboard` | — | Top scores across all users |

## Extending it

- Add more entries: log in as admin and use the **Admin** tab, or add rows to `data/heritage_seed.json` and delete `data/heritage.sqlite` to reseed.
- Add more quiz questions the same way, via `data/quiz_seed.json`.
- Swap SQLite for another database later by only editing `db.js` — the routes just call `db.prepare(...)`, so the rest of the app doesn't need to change.

## Notes for presenting this as a college project

- Emphasize that authentication is real (bcrypt + JWT), not a hardcoded check.
- Emphasize that the quiz is scored server-side against a database table, so it can't be cheated by reading the page source.
- Emphasize that the admin panel performs real CRUD against SQLite, backed by role checks in the middleware.
