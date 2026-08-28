// app.js — Bharat Virasat frontend
// A small hash-router SPA in vanilla JS. Talks to the real Express/SQLite
// backend over fetch(); no mock data lives in this file.

const app = document.getElementById("app");
const authArea = document.getElementById("authArea");
const mainNav = document.getElementById("mainNav");

// ---------------- State ----------------
const state = {
  token: localStorage.getItem("bv_token") || null,
  user: JSON.parse(localStorage.getItem("bv_user") || "null"),
};

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem("bv_token", token);
  localStorage.setItem("bv_user", JSON.stringify(user));
  updateAuthUI();
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("bv_token");
  localStorage.removeItem("bv_user");
  updateAuthUI();
}

function updateAuthUI() {
  document.body.classList.toggle("is-authed", !!state.token);
  document.body.classList.toggle("is-admin", !!(state.user && state.user.role === "admin"));

  authArea.innerHTML = "";
  if (state.user) {
    const hi = document.createElement("span");
    hi.textContent = `Namaste, ${state.user.name}`;
    const logoutBtn = document.createElement("button");
    logoutBtn.className = "btn btn-outline btn-sm";
    logoutBtn.textContent = "Log out";
    logoutBtn.onclick = () => {
      clearSession();
      toast("You have been logged out.");
      location.hash = "#/";
    };
    authArea.append(hi, logoutBtn);
  } else {
    const loginBtn = document.createElement("a");
    loginBtn.href = "#/login";
    loginBtn.className = "btn btn-outline btn-sm";
    loginBtn.textContent = "Log in";
    const registerBtn = document.createElement("a");
    registerBtn.href = "#/register";
    registerBtn.className = "btn btn-primary btn-sm";
    registerBtn.textContent = "Sign up";
    authArea.append(loginBtn, registerBtn);
  }
}

// ---------------- API helper ----------------
async function api(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && state.token) headers.Authorization = `Bearer ${state.token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    /* no body */
  }

  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }
  return data;
}

// ---------------- Toast ----------------
let toastTimer = null;
function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

// ---------------- Item card rendering ----------------
function renderItemCard(item, { favorited = false, showAdminControls = false } = {}) {
  const tpl = document.getElementById("tpl-heritage-card");
  const node = tpl.content.cloneNode(true);
  const card = node.querySelector(".item-card");

  node.querySelector(".item-emoji").textContent = item.emoji || "🏛️";
  node.querySelector(".tag-category").textContent = item.category;
  node.querySelector(".tag-state").textContent = item.state;
  node.querySelector(".item-title").textContent = item.title;
  node.querySelector(".item-period").textContent = item.period || "";
  node.querySelector(".item-summary").textContent = item.summary;
  node.querySelector(".item-details").textContent = item.details || "";

  card.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    card.classList.toggle("expanded");
  });

  const favBtn = node.querySelector(".fav-btn");
  favBtn.textContent = favorited ? "♥ Saved" : "♡ Save";
  favBtn.classList.toggle("active", favorited);
  favBtn.addEventListener("click", async () => {
    if (!state.token) {
      toast("Log in to save favorites.");
      location.hash = "#/login";
      return;
    }
    try {
      if (favBtn.classList.contains("active")) {
        await api(`/favorites/${item.id}`, { method: "DELETE", auth: true });
        favBtn.classList.remove("active");
        favBtn.textContent = "♡ Save";
        toast(`Removed "${item.title}" from favorites.`);
      } else {
        await api(`/favorites/${item.id}`, { method: "POST", auth: true });
        favBtn.classList.add("active");
        favBtn.textContent = "♥ Saved";
        toast(`Saved "${item.title}" to favorites.`);
      }
    } catch (err) {
      toast(err.message);
    }
  });

  const adminSlot = node.querySelector(".admin-actions");
  if (showAdminControls) {
    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-ghost btn-sm";
    editBtn.textContent = "Edit";
    editBtn.onclick = () => loadItemIntoAdminForm(item);
    const delBtn = document.createElement("button");
    delBtn.className = "btn btn-danger btn-sm";
    delBtn.textContent = "Delete";
    delBtn.onclick = () => deleteItem(item.id);
    adminSlot.append(editBtn, delBtn);
  }

  return node;
}

// ---------------- Views ----------------
const views = {
  "#/": renderHome,
  "#/explore": renderExplore,
  "#/quiz": renderQuiz,
  "#/leaderboard": renderLeaderboard,
  "#/favorites": renderFavorites,
  "#/admin": renderAdmin,
  "#/login": renderLogin,
  "#/register": renderRegister,
};

async function renderHome() {
  app.innerHTML = "";
  let stats = { categories: [], states: [] };
  let itemCount = 0;
  try {
    stats = await api("/heritage/categories");
    const items = await api("/heritage");
    itemCount = items.length;
  } catch (e) {}

  app.innerHTML = `
    <section class="hero">
      <div>
        <span class="eyebrow">A student project · unity in diversity</span>
        <h1>India's heritage, told simply.</h1>
        <p class="lead">Bharat Virasat is a small, honest catalog of India's festivals, monuments, dance forms, crafts, cuisine and languages — browse it, save your favourites, and test what you know.</p>
        <div class="hero-actions">
          <a href="#/explore" class="btn btn-primary">Explore the catalog</a>
          <a href="#/quiz" class="btn btn-ghost">Take the quiz</a>
        </div>
        <div class="stat-row">
          <div class="stat"><b>${itemCount}</b><span>Heritage entries</span></div>
          <div class="stat"><b>${stats.categories.length}</b><span>Categories</span></div>
          <div class="stat"><b>${stats.states.length}</b><span>States &amp; UTs covered</span></div>
        </div>
      </div>
      <div class="hero-swatches" aria-hidden="true">
        <div class="swatch">🪔</div><div class="swatch">🕌</div><div class="swatch">💃</div>
        <div class="swatch">🎨</div><div class="swatch">🍛</div><div class="swatch">📜</div>
      </div>
    </section>
    <div class="thread-divider"></div>
    <section>
      <div class="section-head">
        <h2>Browse by category</h2>
      </div>
      <div class="chip-row" id="homeCategoryChips"></div>
    </section>
  `;

  const chipRow = document.getElementById("homeCategoryChips");
  stats.categories.forEach((c) => {
    const chip = document.createElement("a");
    chip.className = "chip";
    chip.textContent = c;
    chip.href = `#/explore?category=${encodeURIComponent(c)}`;
    chipRow.appendChild(chip);
  });
}

async function renderExplore() {
  const hash = location.hash.split("?")[1] || "";
  const initialParams = new URLSearchParams(hash);

  app.innerHTML = `
    <div class="section-head">
      <h2>Explore the catalog</h2>
    </div>
    <div class="filter-bar">
      <input type="text" id="searchInput" placeholder="Search festivals, monuments, dances..." value="${initialParams.get("search") || ""}" />
      <select id="categorySelect"><option value="">All categories</option></select>
      <select id="stateSelect"><option value="">All states</option></select>
    </div>
    <div class="item-grid" id="itemGrid"><p>Loading...</p></div>
  `;

  const categorySelect = document.getElementById("categorySelect");
  const stateSelect = document.getElementById("stateSelect");
  const searchInput = document.getElementById("searchInput");
  const grid = document.getElementById("itemGrid");

  let cats = { categories: [], states: [] };
  try {
    cats = await api("/heritage/categories");
  } catch (e) {}
  cats.categories.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    if (initialParams.get("category") === c) opt.selected = true;
    categorySelect.appendChild(opt);
  });
  cats.states.forEach((s) => {
    const opt = document.createElement("option");
    opt.value = s;
    opt.textContent = s;
    stateSelect.appendChild(opt);
  });

  let myFavIds = new Set();
  if (state.token) {
    try {
      const favs = await api("/favorites", { auth: true });
      myFavIds = new Set(favs.map((f) => f.id));
    } catch (e) {}
  }

  async function load() {
    grid.innerHTML = "<p>Loading...</p>";
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set("search", searchInput.value.trim());
    if (categorySelect.value) params.set("category", categorySelect.value);
    if (stateSelect.value) params.set("state", stateSelect.value);

    try {
      const items = await api(`/heritage?${params.toString()}`);
      grid.innerHTML = "";
      if (items.length === 0) {
        grid.innerHTML = `<div class="empty-state">No heritage entries match those filters yet. Try a different search or category.</div>`;
        return;
      }
      items.forEach((item) => {
        grid.appendChild(
          renderItemCard(item, {
            favorited: myFavIds.has(item.id),
            showAdminControls: state.user && state.user.role === "admin",
          })
        );
      });
    } catch (err) {
      grid.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  }

  let debounceTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(load, 300);
  });
  categorySelect.addEventListener("change", load);
  stateSelect.addEventListener("change", load);

  load();
}

async function renderFavorites() {
  if (!state.token) {
    app.innerHTML = `<div class="empty-state">Please <a href="#/login">log in</a> to see your saved favorites.</div>`;
    return;
  }
  app.innerHTML = `
    <div class="section-head"><h2>Your favorites</h2></div>
    <div class="item-grid" id="favGrid"><p>Loading...</p></div>
  `;
  const grid = document.getElementById("favGrid");
  try {
    const items = await api("/favorites", { auth: true });
    grid.innerHTML = "";
    if (items.length === 0) {
      grid.innerHTML = `<div class="empty-state">You haven't saved anything yet. Head to <a href="#/explore">Explore</a> and tap "Save" on anything you like.</div>`;
      return;
    }
    items.forEach((item) => grid.appendChild(renderItemCard(item, { favorited: true })));
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

// ---------------- Quiz ----------------
let quizState = null;

async function renderQuiz() {
  app.innerHTML = `
    <div class="section-head"><h2>Heritage quiz</h2></div>
    <div class="quiz-card" id="quizCard">
      <p>Test what you know about India's festivals, monuments, dance, art, cuisine and languages.</p>
      <div class="field">
        <label for="quizCategory">Category</label>
        <select id="quizCategory"><option value="">All categories (mixed)</option></select>
      </div>
      <div class="field">
        <label for="quizCount">Number of questions</label>
        <select id="quizCount">
          <option value="5">5</option>
          <option value="10" selected>10</option>
          <option value="15">15</option>
        </select>
      </div>
      <button class="btn btn-primary" id="startQuizBtn">Start quiz</button>
    </div>
  `;
  try {
    const qCats = new Set();
    const questions = await api("/quiz/questions?count=25");
    questions.forEach((q) => qCats.add(q.category));
    const sel = document.getElementById("quizCategory");
    [...qCats].sort().forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
    });
  } catch (e) {}

  document.getElementById("startQuizBtn").addEventListener("click", startQuiz);
}

async function startQuiz() {
  const category = document.getElementById("quizCategory").value;
  const count = document.getElementById("quizCount").value;
  const params = new URLSearchParams({ count });
  if (category) params.set("category", category);

  try {
    const questions = await api(`/quiz/questions?${params.toString()}`);
    if (questions.length === 0) {
      toast("No questions found for that category.");
      return;
    }
    quizState = { questions, index: 0, answers: [] };
    renderQuestion();
  } catch (err) {
    toast(err.message);
  }
}

function renderQuestion() {
  const { questions, index } = quizState;
  const q = questions[index];
  const card = document.getElementById("quizCard");
  card.innerHTML = `
    <div class="quiz-progress">Question ${index + 1} of ${questions.length} · ${q.category}</div>
    <h3>${escapeHtml(q.question)}</h3>
    <div class="quiz-options" id="quizOptions">
      ${["a", "b", "c", "d"]
        .map((k) => `<button data-key="${k}">${escapeHtml(q["option_" + k])}</button>`)
        .join("")}
    </div>
  `;
  card.querySelectorAll(".quiz-options button").forEach((btn) => {
    btn.addEventListener("click", () => selectAnswer(btn.dataset.key));
  });
}

function selectAnswer(key) {
  const { questions, index, answers } = quizState;
  answers.push({ questionId: questions[index].id, selected: key });

  if (index + 1 < questions.length) {
    quizState.index += 1;
    renderQuestion();
  } else {
    finishQuiz();
  }
}

async function finishQuiz() {
  const card = document.getElementById("quizCard");
  card.innerHTML = "<p>Scoring your quiz...</p>";
  try {
    if (!state.token) {
      card.innerHTML = `
        <div class="quiz-result">
          <p>You finished the quiz! Log in to save your score to the leaderboard.</p>
          <a href="#/login" class="btn btn-primary">Log in</a>
        </div>
      `;
      return;
    }
    const result = await api("/quiz/submit", {
      method: "POST",
      auth: true,
      body: { answers: quizState.answers },
    });
    card.innerHTML = `
      <div class="quiz-result">
        <div class="score">${result.score} / ${result.total}</div>
        <p>Nice work! Your score has been saved.</p>
        <div class="hero-actions" style="justify-content:center">
          <a href="#/quiz" class="btn btn-primary">Try again</a>
          <a href="#/leaderboard" class="btn btn-ghost">View leaderboard</a>
        </div>
      </div>
    `;
  } catch (err) {
    card.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------------- Leaderboard ----------------
async function renderLeaderboard() {
  app.innerHTML = `
    <div class="section-head"><h2>Leaderboard</h2></div>
    <div id="leaderboardWrap"><p>Loading...</p></div>
  `;
  const wrap = document.getElementById("leaderboardWrap");
  try {
    const rows = await api("/quiz/leaderboard");
    if (rows.length === 0) {
      wrap.innerHTML = `<div class="empty-state">No quiz attempts yet — be the first! <a href="#/quiz">Take the quiz</a>.</div>`;
      return;
    }
    const table = document.createElement("table");
    table.className = "data-table";
    table.innerHTML = `<thead><tr><th>Rank</th><th>Name</th><th>Best score</th><th>Accuracy</th></tr></thead>`;
    const tbody = document.createElement("tbody");
    rows.forEach((r, i) => {
      const tr = document.createElement("tr");
      const pct = Math.round(r.best_ratio * 100);
      tr.innerHTML = `<td class="rank-badge">#${i + 1}</td><td>${escapeHtml(r.name)}</td><td>${r.best_score} / ${r.total}</td><td>${pct}%</td>`;
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.innerHTML = "";
    wrap.appendChild(table);
  } catch (err) {
    wrap.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

// ---------------- Auth forms ----------------
function renderLogin() {
  app.innerHTML = `
    <div class="auth-card">
      <h2>Log in</h2>
      <div id="formMsg"></div>
      <form id="loginForm">
        <div class="field"><label for="email">Email</label><input type="email" id="email" required /></div>
        <div class="field"><label for="password">Password</label><input type="password" id="password" required /></div>
        <button class="btn btn-primary" type="submit" style="width:100%">Log in</button>
      </form>
      <p class="switch-link">New here? <a href="#/register">Create an account</a></p>
    </div>
  `;
  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    try {
      const data = await api("/auth/login", { method: "POST", body: { email, password } });
      saveSession(data.token, data.user);
      toast(`Welcome back, ${data.user.name}!`);
      location.hash = "#/";
    } catch (err) {
      showFormMsg(err.message, "error");
    }
  });
}

function renderRegister() {
  app.innerHTML = `
    <div class="auth-card">
      <h2>Create an account</h2>
      <div id="formMsg"></div>
      <form id="registerForm">
        <div class="field"><label for="name">Name</label><input type="text" id="name" required /></div>
        <div class="field"><label for="email">Email</label><input type="email" id="email" required /></div>
        <div class="field"><label for="password">Password</label><input type="password" id="password" minlength="6" required /></div>
        <button class="btn btn-primary" type="submit" style="width:100%">Sign up</button>
      </form>
      <p class="switch-link">Already have an account? <a href="#/login">Log in</a></p>
    </div>
  `;
  document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("name").value;
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    try {
      const data = await api("/auth/register", { method: "POST", body: { name, email, password } });
      saveSession(data.token, data.user);
      toast(`Welcome, ${data.user.name}!`);
      location.hash = "#/";
    } catch (err) {
      showFormMsg(err.message, "error");
    }
  });
}

function showFormMsg(msg, type) {
  const el = document.getElementById("formMsg");
  if (!el) return;
  el.innerHTML = `<div class="form-msg ${type}">${escapeHtml(msg)}</div>`;
}

// ---------------- Admin ----------------
async function renderAdmin() {
  if (!state.token || !state.user || state.user.role !== "admin") {
    app.innerHTML = `<div class="empty-state">Admin access is required to view this page.</div>`;
    return;
  }
  app.innerHTML = `
    <div class="section-head"><h2>Admin · Manage heritage catalog</h2></div>
    <form class="admin-form" id="itemForm">
      <input type="hidden" id="itemId" />
      <div class="grid-2">
        <div class="field"><label for="fCategory">Category</label><input id="fCategory" required /></div>
        <div class="field"><label for="fState">State / UT</label><input id="fState" required /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label for="fTitle">Title</label><input id="fTitle" required /></div>
        <div class="field"><label for="fPeriod">Period (optional)</label><input id="fPeriod" /></div>
      </div>
      <div class="field"><label for="fEmoji">Emoji (optional)</label><input id="fEmoji" placeholder="🏛️" /></div>
      <div class="field"><label for="fSummary">Short summary</label><textarea id="fSummary" required></textarea></div>
      <div class="field"><label for="fDetails">Details (optional)</label><textarea id="fDetails"></textarea></div>
      <div id="adminFormMsg"></div>
      <div style="display:flex; gap:0.6rem;">
        <button class="btn btn-primary" type="submit" id="saveBtn">Add item</button>
        <button class="btn btn-ghost" type="button" id="cancelEditBtn" style="display:none">Cancel edit</button>
      </div>
    </form>
    <div class="item-grid" id="adminGrid"><p>Loading...</p></div>
  `;

  document.getElementById("itemForm").addEventListener("submit", submitAdminForm);
  document.getElementById("cancelEditBtn").addEventListener("click", resetAdminForm);

  loadAdminGrid();
}

async function loadAdminGrid() {
  const grid = document.getElementById("adminGrid");
  try {
    const items = await api("/heritage");
    grid.innerHTML = "";
    items.forEach((item) => grid.appendChild(renderItemCard(item, { showAdminControls: true })));
  } catch (err) {
    grid.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function loadItemIntoAdminForm(item) {
  location.hash = "#/admin";
  setTimeout(() => {
    document.getElementById("itemId").value = item.id;
    document.getElementById("fCategory").value = item.category;
    document.getElementById("fState").value = item.state;
    document.getElementById("fTitle").value = item.title;
    document.getElementById("fPeriod").value = item.period || "";
    document.getElementById("fEmoji").value = item.emoji || "";
    document.getElementById("fSummary").value = item.summary;
    document.getElementById("fDetails").value = item.details || "";
    document.getElementById("saveBtn").textContent = "Save changes";
    document.getElementById("cancelEditBtn").style.display = "inline-flex";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, 50);
}

function resetAdminForm() {
  const form = document.getElementById("itemForm");
  if (!form) return;
  form.reset();
  document.getElementById("itemId").value = "";
  document.getElementById("saveBtn").textContent = "Add item";
  document.getElementById("cancelEditBtn").style.display = "none";
}

async function submitAdminForm(e) {
  e.preventDefault();
  const id = document.getElementById("itemId").value;
  const payload = {
    category: document.getElementById("fCategory").value,
    state: document.getElementById("fState").value,
    title: document.getElementById("fTitle").value,
    period: document.getElementById("fPeriod").value,
    emoji: document.getElementById("fEmoji").value,
    summary: document.getElementById("fSummary").value,
    details: document.getElementById("fDetails").value,
  };
  try {
    if (id) {
      await api(`/heritage/${id}`, { method: "PUT", auth: true, body: payload });
      toast("Item updated.");
    } else {
      await api("/heritage", { method: "POST", auth: true, body: payload });
      toast("Item added.");
    }
    resetAdminForm();
    loadAdminGrid();
  } catch (err) {
    document.getElementById("adminFormMsg").innerHTML = `<div class="form-msg error">${escapeHtml(err.message)}</div>`;
  }
}

async function deleteItem(id) {
  if (!confirm("Delete this heritage item? This cannot be undone.")) return;
  try {
    await api(`/heritage/${id}`, { method: "DELETE", auth: true });
    toast("Item deleted.");
    loadAdminGrid();
  } catch (err) {
    toast(err.message);
  }
}

// ---------------- Router ----------------
function route() {
  const path = (location.hash || "#/").split("?")[0];
  const render = views[path] || renderHome;
  mainNav.classList.remove("open");
  document.querySelectorAll(".main-nav a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href").split("?")[0] === path);
  });
  render();
}

window.addEventListener("hashchange", route);
document.getElementById("navToggle").addEventListener("click", () => {
  mainNav.classList.toggle("open");
});

// ---------------- Init ----------------
(async function init() {
  updateAuthUI();
  if (state.token) {
    try {
      await api("/auth/me", { auth: true }); // validate stored token
    } catch (e) {
      clearSession();
    }
  }
  route();
})();
