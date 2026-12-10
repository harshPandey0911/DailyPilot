import { Router } from "express";
import { getEnv } from "../../config/env.js";
import { scanFood } from "../../services/foodScanService.js";

const router = Router();
const MAX_SCANS = 15;
const WINDOW_MS = 10 * 60 * 1000;
const scans = new Map(); // ip -> timestamps; each scan costs money, so it is limited

router.get("/status", (_req, res) => res.json({ enabled: Boolean(getEnv().geminiApiKey) }));

router.post("/scan", async (req, res, next) => {
  try {
    const now = Date.now();
    const recent = (scans.get(req.ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= MAX_SCANS) return res.status(429).json({ message: "Too many scans. Please wait a few minutes." });
    scans.set(req.ip, [...recent, now]);

    const { geminiApiKey, geminiTextModel } = getEnv();
    return res.json(await scanFood(req.body?.image, { apiKey: geminiApiKey, model: geminiTextModel }));
  } catch (err) {
    return next(err);
  }
});

export default router;
