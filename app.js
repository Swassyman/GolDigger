import express from "express";
import axios from "axios";
import cors from "cors";
import fs from "fs";
import path from "path";

const app = express();
const PORT = process.env.PORT || 5112;

// File path to store price history
const HISTORY_FILE = path.resolve(process.env.STORAGE_PATH || ".", "priceHistory.json");

// CORS configuration for production
app.use(cors());

app.use(express.static("public"));

let priceHistory = [];

// Load existing history from JSON file
function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const data = fs.readFileSync(HISTORY_FILE, "utf-8");
      priceHistory = JSON.parse(data);
      console.log(`📜 Loaded ${priceHistory.length} entries from history file.`);
    }
  } catch (err) {
    console.error("⚠️ Failed to load history:", err.message);
  }
}

// Save current history to JSON file
function saveHistory() {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(priceHistory, null, 2));
  } catch (err) {
    console.error("⚠️ Failed to save history:", err.message);
  }
}

const API_URL = "https://cem.mmtcpamp.com/pvt/getNonExecutableQuote";
const BUY_CONFIG = { currencyPair: "XAU/INR", type: "BUY" };
const SELL_CONFIG = { currencyPair: "XAU/INR", type: "SELL" };

async function fetchGoldRates() {
  try {
    const [buyRes, sellRes] = await Promise.all([
      axios.post(API_URL, BUY_CONFIG),
      axios.post(API_URL, SELL_CONFIG),
    ]);

    const buyRate = buyRes.data?.totalAmount || null;
    const sellRate = sellRes.data?.totalAmount || null;

    if (!buyRate || !sellRate) throw new Error("Invalid API response");

    const timestamp = new Date().toISOString();
    const rateData = { timestamp, buyRate, sellRate };

    priceHistory.push(rateData);
    if (priceHistory.length > 10000) priceHistory.shift();

    saveHistory(); // persist after every update

    console.log(
      `💰 Gold Buy: ₹${buyRate}, Sell: ₹${sellRate} @ ${new Date().toLocaleTimeString()}`
    );
    return rateData;
  } catch (err) {
    console.error("❌ Failed to fetch rates:", err.message);
    return null;
  }
}

// API routes
app.get("/api/current-price", async (req, res) => {
  const data = await fetchGoldRates();
  if (data) res.json(data);
  else res.status(500).json({ error: "Failed to fetch live gold rates" });
});

app.get("/api/price-history", (req, res) => res.json(priceHistory));

// Initialize history and periodic fetching
loadHistory();
setInterval(fetchGoldRates, 30 * 1000);
fetchGoldRates();

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
