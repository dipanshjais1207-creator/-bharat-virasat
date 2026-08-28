// server.js
require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");

require("./db"); // initializes and seeds the database on startup

const authRoutes = require("./routes/auth");
const heritageRoutes = require("./routes/heritage");
const favoritesRoutes = require("./routes/favorites");
const quizRoutes = require("./routes/quiz");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/heritage", heritageRoutes);
app.use("/api/favorites", favoritesRoutes);
app.use("/api/quiz", quizRoutes);

app.use(express.static(path.join(__dirname, "public")));

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.listen(PORT, () => {
  console.log(`Bharat Virasat is running at http://localhost:${PORT}`);
});
