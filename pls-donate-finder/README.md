# 🎮 Pls Donate Rich Server Finder

A **demonstration / portfolio** web application that simulates a server browser for a popular Roblox donation game. It showcases a modern dark UI, **dynamic simulated player counts** that fluctuate organically, and **admin-configurable redirects** driven by environment variables.

> ⚠️ **Disclaimer:** This is a demo project. All server names, player counts, and activity are **entirely simulated** and are *not* connected to real Roblox APIs.

---

## ✨ Features

- **Simulated server list** with realistic names, region tags, and online/offline status badges (green/red).
- **Dynamic player counts**:
  - Start at random values between 3–20.
  - Fluctuate independently per server every **5–15 seconds**.
  - Change by small organic steps (−5 to +5).
  - Stay clamped within a realistic **0–80** range.
  - Animate with a **smooth count-up/count-down transition** (no jarring jumps).
- **Join flow**:
  - Clicking **Join Server** opens a browser-style **card modal** (UI overlay, not a page redirect).
  - Shows a brief **"Connecting…" loading animation**, then a **Continue** action.
  - Clicking **Continue to Server** shows a **browser-style card** (a mock browser window) that displays the `.env` destination URL, with an admin-customizable **address bar** label (e.g. `LETS JOIN`).
  - A final button on that card opens the configured `CUSTOM_DISPLAY_URL` in a new tab.
- **Configurable redirects** via `.env`:
  - `CUSTOM_DISPLAY_URL` — the actual destination that opens in the browser (shown in the address bar).
  - `CUSTOM_REDIRECT_URL` — an optional intermediate/logging URL.
- **Modern, responsive dark theme** with a Roblox-inspired green accent. Works on desktop and mobile.
- **Real-time updates** with no page refresh (JavaScript timers + animation frames).
- No database — all data lives **in-memory** in the Express server.

---

## 🛠 Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Backend  | Node.js + Express                   |
| Frontend | Vanilla HTML / CSS / JavaScript     |
| Config   | `dotenv` (`.env` file)              |

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org) **16+** (npm comes with it)

### 1. Install dependencies

```bash
npm install
```

### 2. Create your `.env` file

Copy the example and fill in your own URLs:

```bash
cp .env.example .env
```

Edit `.env`:

```env
CUSTOM_REDIRECT_URL=https://example.com/join
CUSTOM_DISPLAY_URL=https://example.com/actual-destination
```

| Variable                | Purpose                                                                   |
|-------------------------|---------------------------------------------------------------------------|
| `CUSTOM_DISPLAY_URL`    | The URL that opens when the user clicks **Continue** in the modal. This is what the browser address bar shows. |
| `CUSTOM_REDIRECT_URL`   | An optional intermediate URL (e.g., for logging or tracking). Can be different from the display URL. |
| `CUSTOM_ADDRESS_TEXT`   | Text shown in the **address bar** of the browser-style card (e.g. `LETS JOIN`). Also used as the label on the final open button. |
| `PORT` *(optional)*     | Port to run on. Defaults to `3000`.                                        |

### 3. Start the server

```bash
npm start
```

You should see:

```
🚀 Pls Donate Rich Server Finder running at http://localhost:3000
```

Open **http://localhost:3000** in your browser.

---

## 🖱 How to Use

1. Browse the grid of simulated servers.
2. Watch player counts fluctuate live (they update every few seconds with smooth animations).
3. Use the **search box**, **Online/Offline filters**, and the **sort** button to arrange servers.
4. Click **▶ Join Server** on any card.
5. A **card modal** opens with a brief *Connecting…* spinner.
6. Click **Continue to Server** — a **browser-style card** appears showing the URL set in `CUSTOM_DISPLAY_URL`, with your custom **address bar** label (e.g. `LETS JOIN`).
7. Click the big green button on that card — this opens `CUSTOM_DISPLAY_URL` in a new tab.

---

## 🔧 Configuration Details

The two URLs are read from the `.env` file **at server startup**. The server injects them into the page and also exposes them at:

- `GET /api/config` → `{ redirectUrl, displayUrl, addressText }`

The **Join → Continue** button uses `CUSTOM_DISPLAY_URL` as its `href` and target, so the browser navigates to that exact destination. `CUSTOM_REDIRECT_URL` is available for any intermediate/logging step you might want to wire in (e.g., a hit-logger before the final redirect).

### API Endpoints

| Endpoint        | Description                                          |
|-----------------|------------------------------------------------------|
| `GET /api/servers` | Returns the full in-memory simulated server list with current player counts. |
| `GET /api/config`  | Returns the configured redirect & display URLs.      |

---

## 📁 Project Structure

```
pls-donate-finder/
├── server.js            # Express server + API + config injection
├── package.json
├── .env.example         # Template for your env config
├── .env                 # Your local config (git-ignored in real projects)
└── public/
    ├── index.html       # Single page UI + modal
    ├── style.css        # Dark gaming theme, fully responsive
    └── app.js           # Fluctuation logic, rendering, modal, redirects
```

---

## 🧠 How It Works (briefly)

- On load, the browser fetches the simulated server list from `/api/servers`.
- Each server gets its own `setTimeout` schedule (5–15s). On each tick, the server's target player count drifts by −5 to +5, clamped to 0–80.
- The displayed number is tweened to the new target with `requestAnimationFrame` and an ease-out curve, so updates feel smooth and organic.
- Clicking **Join** shows a two-step modal (Connecting → Ready). The final button's `href` is `CUSTOM_DISPLAY_URL`, so clicking it opens the configured destination in a new tab.

---

## 📄 License

MIT — free to use and adapt for your portfolio.
