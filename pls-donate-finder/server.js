/* =====================================================================
   Pls Donate Rich Server Finder — Express server
   ---------------------------------------------------------------------
   • Serves the single-page frontend (public/)
   • Provides /api/servers (in-memory simulated server list)
   • Provides /api/config (reads .env redirect variables)
   • Injects CUSTOM_REDIRECT_URL / CUSTOM_DISPLAY_URL into index.html
   ===================================================================== */

require("dotenv").config();

const path = require("path");
const fs = require("fs");
const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

/* ---------------------------- Configuration ------------------------ */
// Read the two admin-configurable env vars. Fallbacks keep the demo
// running even if the .env file is missing.
const CONFIG = {
  redirectUrl: process.env.CUSTOM_REDIRECT_URL || "https://example.com/join",
  displayUrl: process.env.CUSTOM_DISPLAY_URL || "https://example.com/actual-destination",
  addressText: process.env.CUSTOM_ADDRESS_TEXT || "LETS JOIN",
  addressBar: process.env.CUSTOM_ADDRESS_BAR || process.env.CUSTOM_DISPLAY_URL || "https://example.com",
};

/* ------------------------- Simulated servers ----------------------- */
// Realistic-sounding but entirely simulated server names.
const SERVER_NAMES = [
  "Mega Donation Hub",
  "Rich Kids Plaza",
  "Tax the Rich!",
  "Golden Hearts Lounge",
  "VIP Giveaway Central",
  "Noob Donate Station",
  "Dreamy Banners Hall",
  "Flex Simulator 3000",
  "Premium Perks Point",
  "The Donation Cove",
  "Whale Watchers Club",
  "Lucky Drop Zone",
  "Big Bux Bazaar",
  "Sweat Free Lobby",
  "Top Earner Tower",
  "Super Donate Arena",
  "Chesty Casino Row",
  "The Gifted Garden",
  "Neon Signs District",
  "Fast Cash Corner",
  "Rare Booster Bay",
  "The Spender's Suite",
  "Millions Market",
  "Happy Giver Hall",
];

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// Build the in-memory server list with a randomized starting population.
// Min 3 players, max capacity 20.
let servers = SERVER_NAMES.map((name, i) => ({
  id: `server-${i + 1}`,
  name,
  players: randomInt(3, 20),
  capacity: 20,
  status: "online", // all start online for a lively demo
  region: ["NA", "EU", "ASIA", "SA", "OC", "AF"][randomInt(0, 5)],
}));

/* ------------------------------ API --------------------------------- */
// Disable caching so every load/refresh picks up the latest assets & config.
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

app.get("/api/servers", (req, res) => {
  res.json({ success: true, servers });
});

app.get("/api/config", (req, res) => {
  res.json({
    success: true,
    redirectUrl: CONFIG.redirectUrl,
    displayUrl: CONFIG.displayUrl,
    addressText: CONFIG.addressText,
    addressBar: CONFIG.addressBar,
  });
});

/* ------------------------- Frontend serving ------------------------ */
// Serve index.html with the env-config values injected as a safe JSON
// blob. The client reads them via the CONFIG placeholder.
app.get("/", (req, res) => {
  const html = fs.readFileSync(path.join(__dirname, "public", "index.html"), "utf8");
  const injected = html.replace(
    "/*__CONFIG__*/",
    JSON.stringify({
      redirectUrl: CONFIG.redirectUrl,
      displayUrl: CONFIG.displayUrl,
      addressText: CONFIG.addressText,
      addressBar: CONFIG.addressBar,
    })
  );
  res.type("html").send(injected);
});


// Static assets (style.css, app.js, favicon).
app.use(express.static(path.join(__dirname, "public")));

app.listen(PORT, () => {
  console.log(`🚀 Pls Donate Rich Server Finder running at http://localhost:${PORT}`);
  console.log(`   Redirect URL: ${CONFIG.redirectUrl}`);
  console.log(`   Display URL : ${CONFIG.displayUrl}`);
  console.log(`   Address text: ${CONFIG.addressText}`);
  console.log(`   Address bar : ${CONFIG.addressBar}`);
});
