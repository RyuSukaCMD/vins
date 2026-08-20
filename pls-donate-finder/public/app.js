/* =====================================================================
   Pls Donate Rich Server Finder — client logic
   ---------------------------------------------------------------------
   • Loads simulated server list from /api/servers
   • Fluctuates each server's player count on its own random schedule
     (every 5–15s, changing by −5..+5, clamped to 0–80) with a smooth
     count-up/down animation
   • Search, online/offline filter, and sort controls
   • "Join" opens a card-style modal with a brief connecting state,
     then a "Continue" action that opens CUSTOM_DISPLAY_URL
   ===================================================================== */

(() => {
  "use strict";

  /* ---------------------------- Config ---------------------------- */
  // Injected by the server into index.html as a starting point. We then
  // refresh it from /api/config so changes in .env apply immediately even
  // if the HTML page itself was cached by the browser/preview.
  const CONFIG = Object.assign(
    {
      redirectUrl: "https://example.com/join",
      displayUrl: "https://example.com",
      addressText: "LETS JOIN",
      addressBar: "mywebsite.com",
    },
    window.APP_CONFIG || {}
  );

  async function loadConfig() {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.success) {
        Object.assign(CONFIG, {
          redirectUrl: data.redirectUrl,
          displayUrl: data.displayUrl,
          addressText: data.addressText,
          addressBar: data.addressBar,
        });
      }
    } catch (err) {
      console.warn("Could not load config, using injected values:", err);
    }
    footerConfig.textContent = `→ ${CONFIG.displayUrl}`;
  }

  /* ----------------------------- State ---------------------------- */
  const CAPACITY = 20; // max players per server
  const MIN_PLAYERS = 3; // floors player counts
  let servers = [];          // the "source of truth" targets
  let displayed = [];        // clone used for smooth transitions
  let filterStatus = "all";
  let sortMode = "players";  // 'players' | 'name'
  let timers = [];           // per-server fluctuation timeouts
  let selectedServer = null; // server awaiting the final "open" action

  const grid = document.getElementById("server-grid");
  const emptyState = document.getElementById("empty-state");
  const totalOnline = document.getElementById("total-online");
  const sortBtn = document.getElementById("sort-btn");
  const sortLabel = document.getElementById("sort-label");
  const footerConfig = document.getElementById("footer-config");

  const modalOverlay = document.getElementById("modal-overlay");
  const modalClose = document.getElementById("modal-close");
  const stepConnecting = document.getElementById("step-connecting");
  const stepReady = document.getElementById("step-ready");
  const connectServerName = document.getElementById("connect-server-name");
  const connectPlayerCount = document.getElementById("connect-player-count");
  const readyServerName = document.getElementById("ready-server-name");
  const readyPlayerCount = document.getElementById("ready-player-count");
  const readyRegion = document.getElementById("ready-region");
  const readyStatus = document.getElementById("ready-status");
  const finalJoinBtn = document.getElementById("final-join-btn");
  const destDisplay = document.getElementById("dest-display");

  // Browser-style card
  const browserOverlay = document.getElementById("browser-overlay");
  const browserClose = document.getElementById("browser-close");
  const addressUrl = document.getElementById("address-url");
  const tabTitle = document.getElementById("tab-title");
  const pageFrame = document.getElementById("page-frame");
  const frameLoading = document.getElementById("frame-loading");
  const refreshBtn = document.getElementById("refresh-btn");
  const popoutBtn = document.getElementById("popout-btn");

  /* --------------------------- Utilities -------------------------- */
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const formatCount = (n) => n.toLocaleString("en-US");
  const escapeHtml = (str) =>
    str.replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );

  // Auto-cut the address bar text when it's longer than maxLen chars.
  // Keeps the full value in the title/tooltip so it's still reachable.
  function trimUrl(str, maxLen = 38) {
    const s = String(str);
    if (s.length <= maxLen) return s;
    const head = Math.floor(maxLen * 0.6);
    const tail = maxLen - head - 1;
    return s.slice(0, head) + "…" + s.slice(s.length - tail);
  }

  // Server fullness → status styling.
  // 15–19 players → yellow "Busy", 20 (full) → red "Full", otherwise green "Online".
  function statusFor(players) {
    if (players >= CAPACITY) return { label: "Full", cls: "full", dot: "dot-red", bar: "full" };
    if (players >= 15) return { label: "Busy", cls: "busy", dot: "dot-yellow", bar: "busy" };
    return { label: "Online", cls: "online", dot: "dot-green", bar: "" };
  }

  /* --------------------------- Loading ---------------------------- */
  async function loadServers() {
    try {
      const res = await fetch("/api/servers");
      const data = await res.json();
      if (data.success) {
        servers = data.servers.map((s) => ({ ...s, capacity: CAPACITY }));
        displayed = servers.map((s) => ({ ...s }));
      }
    } catch (err) {
      console.warn("Could not load server list:", err);
      // Fallback demo data so the page still works if API is unavailable.
      const names = ["Mega Donation Hub", "Rich Kids Plaza", "VIP Giveaway Central", "Noob Donate Station"];
      servers = names.map((name, i) => ({
        id: `local-${i + 1}`, name, players: rand(MIN_PLAYERS, CAPACITY),
        capacity: CAPACITY, status: "online", region: ["NA", "EU", "ASIA"][i % 3],
      }));
      displayed = servers.map((s) => ({ ...s }));
    }
    scheduleAll();
    render();
  }

  /* -------------------- Player-count fluctuation ------------------ */
  function scheduleAll() {
    servers.forEach((s, i) => {
      // stagger the first tick slightly so they don't all move at once
      const first = rand(500, 2500);
      timers.push(setTimeout(() => tick(i), first));
    });
  }

  function tick(i) {
    const s = servers[i];
    if (!s) return;
    // Small organic drift: −5 .. +5, clamped to a realistic 3–20 range.
    const delta = rand(-5, 5);
    s.players = clamp(s.players + delta, MIN_PLAYERS, CAPACITY);
    // animate the displayed value toward the new target
    animateTo(i, s.players);
    // schedule the next update for THIS server independently (5–15s)
    timers[i] = setTimeout(() => tick(i), rand(5000, 15000));
    updateCard(i);
    updateTotal();
  }

  // Smoothly transition displayed count toward the target.
  function animateTo(i, target) {
    const el = grid.querySelector(`[data-id="${CSS.escape(servers[i].id)}"] .player-count`);
    if (!el) return;
    const start = displayed[i].players;
    const diff = target - start;
    if (diff === 0) return;
    const dur = 900;
    const t0 = performance.now();
    function frame(now) {
      const p = clamp((now - t0) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
      const val = Math.round(start + diff * eased);
      displayed[i].players = val;
      el.textContent = formatCount(val);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function updateCard(i) {
    const s = servers[i];
    const card = grid.querySelector(`[data-id="${CSS.escape(s.id)}"]`);
    if (!card) return;
    const countEl = card.querySelector(".player-count");
    countEl.textContent = formatCount(displayed[i].players);

    const st = statusFor(s.players);
    countEl.classList.remove("online", "busy", "full");
    if (st.bar) countEl.classList.add(st.bar);

    const barFill = card.querySelector(".bar-fill");
    barFill.style.width = Math.min(100, (s.players / CAPACITY) * 100) + "%";
    barFill.classList.remove("full", "busy");
    if (st.bar) barFill.classList.add(st.bar);
  }

  function updateTotal() {
    const total = servers.reduce((acc, s) => acc + displayed[servers.indexOf(s)].players, 0);
    totalOnline.textContent = formatCount(total) + " online";
  }

  /* ----------------------------- Render --------------------------- */
  const AVATARS = ["💎", "💰", "🏦", "🎁", "⭐", "🔥", "🚀", "🏆", "💵", "👑", "🧧", "✨"];

  function render() {
    let list = servers.slice();

    // Filter by status
    if (filterStatus !== "all") list = list.filter((s) => s.status === filterStatus);

    // Sort
    if (sortMode === "players") list.sort((a, b) => b.players - a.players);
    else list.sort((a, b) => a.name.localeCompare(b.name));

    const frag = document.createDocumentFragment();
    list.forEach((s, idx) => {
      const i = servers.indexOf(s);
      frag.appendChild(buildCard(s, idx));
    });

    grid.replaceChildren(frag);
    emptyState.hidden = list.length > 0;
    updateTotal();
  }

  function buildCard(s, idx) {
    const article = document.createElement("article");
    article.className = "card";
    article.dataset.id = s.id;

    const online = s.status === "online";
    const st = statusFor(s.players);
    const pct = Math.min(100, (s.players / CAPACITY) * 100);
    const playersNow = displayed[servers.indexOf(s)].players;

    article.innerHTML = `
      <div class="card-top">
        <div class="server-avatar">${AVATARS[idx % AVATARS.length]}</div>
        <div class="server-title">
          <h3>${escapeHtml(s.name)}</h3>
          <div class="server-region">🌐 ${s.region} · Capacity ${s.capacity}</div>
        </div>
        <span class="status-badge ${online ? st.cls : "offline"}">
          <span class="dot ${online ? st.dot : "dot-red"}"></span>${online ? st.label : "Offline"}
        </span>
      </div>
      <div class="player-block">
        <div class="player-label">Players online</div>
        <div class="count-row">
          <span class="player-count ${st.bar}">${formatCount(playersNow)}</span>
          <span class="capacity">/ ${s.capacity}</span>
        </div>
        <div class="bar" style="margin-top:10px">
          <div class="bar-fill ${st.bar}" style="width:${pct}%"></div>
        </div>
      </div>
      <button class="join-btn ${online ? "" : "offline"}" data-action="join" data-id="${s.id}" ${online ? "" : "disabled"}>
        ${online ? "▶ Join Server" : "Server Offline"}
      </button>
    `;

    article.querySelector('[data-action="join"]').addEventListener("click", () => openModal(s.id));
    return article;
  }

  /* ----------------------------- Modal ---------------------------- */
  function openModal(id) {
    const s = servers.find((x) => x.id === id);
    if (!s) return;

    // Reset to connecting step
    stepConnecting.hidden = false;
    stepReady.hidden = true;
    connectServerName.textContent = s.name;
    connectPlayerCount.textContent = formatCount(s.players);
    modalOverlay.hidden = false;

    // Brief connecting animation, then reveal the action step.
    const connectingTime = rand(900, 1800);
    setTimeout(() => showReady(s), connectingTime);
  }

  function showReady(s) {
    stepConnecting.hidden = true;
    stepReady.hidden = false;
    readyServerName.textContent = s.name;
    readyPlayerCount.textContent = formatCount(s.players);
    readyRegion.textContent = s.region;
    readyStatus.textContent = statusFor(s.players).label;

    // Store which server was selected; the Continue button will open the
    // browser-style card rather than navigating immediately.
    selectedServer = s;
    destDisplay.textContent = "Continue to preview & open your server link";
  }

  function closeModal() {
    modalOverlay.hidden = true;
    selectedServer = null;
  }

  /* ---------------- Browser-style card ---------------- */
  function openBrowserCard() {
    if (!selectedServer) return;

    // Show the address bar text (admin-configurable), auto-cut if too long.
    addressUrl.textContent = trimUrl(CONFIG.addressBar);
    addressUrl.title = CONFIG.addressBar;
    tabTitle.textContent = CONFIG.addressText + " — " + selectedServer.name;

    // Load the actual page from CUSTOM_DISPLAY_URL inside the frame.
    pageFrame.src = CONFIG.displayUrl;
    frameLoading.hidden = false;

    modalOverlay.hidden = true;
    browserOverlay.hidden = false;
  }

  function closeBrowserCard() {
    browserOverlay.hidden = true;
    pageFrame.src = "about:blank"; // stop the embedded page when closed
  }

  /* --------------------------- Controls --------------------------- */
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      filterStatus = btn.dataset.status;
      render();
    });
  });

  sortBtn.addEventListener("click", () => {
    sortMode = sortMode === "players" ? "name" : "players";
    sortLabel.textContent = sortMode === "players" ? "Most players" : "Name (A–Z)";
    render();
  });

  modalClose.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // "Continue to Server" opens the browser-style card instead of navigating.
  finalJoinBtn.addEventListener("click", openBrowserCard);

  browserClose.addEventListener("click", closeBrowserCard);
  browserOverlay.addEventListener("click", (e) => {
    if (e.target === browserOverlay) closeBrowserCard();
  });

  // Hide the loading overlay once the page finishes loading.
  pageFrame.addEventListener("load", () => {
    frameLoading.hidden = true;
  });

  // Reload the embedded page.
  refreshBtn.addEventListener("click", () => {
    frameLoading.hidden = false;
    pageFrame.src = CONFIG.displayUrl;
  });

  // Open the destination in a full browser tab.
  popoutBtn.addEventListener("click", () => {
    window.open(CONFIG.displayUrl, "_blank", "noopener,noreferrer");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!browserOverlay.hidden) closeBrowserCard();
      else closeModal();
    }
  });

  /* ---------------------------- Init ------------------------------ */
  loadConfig();
  loadServers();
})();
