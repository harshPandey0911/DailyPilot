import { Router } from "express";
import { getEnv } from "../../config/env.js";
import { scanFood } from "../../services/foodScanService.js";
import { findByBarcode, findByName, scanFoodLocal } from "../../services/localFoodScan.js";

const router = Router();
const MAX_SCANS = 15;
const WINDOW_MS = 10 * 60 * 1000;
const scans = new Map(); // ip -> timestamps; Gemini scans cost money, so scanning is limited

// Always available: without a Gemini key the free local scanner is used.
router.get("/status", (_req, res) => res.json({ enabled: true }));

const lookup = (fn) => async (req, res, next) => {
  try {
    res.json(await fn(req));
  } catch (err) {
    next(err);
  }
};
router.get("/search", lookup((req) => findByName(req.query.q, getEnv())));
router.get("/barcode/:code", lookup((req) => findByBarcode(req.params.code)));

router.post("/scan", async (req, res, next) => {
  try {
    const now = Date.now();
    const recent = (scans.get(req.ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= MAX_SCANS) return res.status(429).json({ message: "Too many scans. Please wait a few minutes." });
    scans.set(req.ip, [...recent, now]);

    const { geminiApiKey, geminiTextModel, usdaApiKey } = getEnv();
    if (!geminiApiKey) return res.json(await scanFoodLocal(req.body?.image, { usdaApiKey }));
    try {
      return res.json(await scanFood(req.body?.image, { apiKey: geminiApiKey, model: geminiTextModel }));
    } catch (err) {
      // a bad photo is the user's to fix; if Gemini itself is busy or failing, use the free scanner
      if (![429, 502, 504].includes(err?.status)) throw err;
      console.warn("Gemini scan failed, using the local scanner:", err.message);
      return res.json(await scanFoodLocal(req.body?.image, { usdaApiKey }));
    }
  } catch (err) {
    return next(err);
  }
});

export default router;
