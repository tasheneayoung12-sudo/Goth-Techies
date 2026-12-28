import express from "express";
import { getEmailMarketingStatus } from "../services/emailMarketingService.js";

const router = express.Router();

/**
 * @desc Read-only status of email forwarding & marketing placeholder (no secrets exposed)
 * @route GET /api/marketing/status
 */
router.get("/status", (req, res) => {
  res.json({
    success: true,
    ...getEmailMarketingStatus(),
    timestamp: new Date().toISOString()
  });
});

export default router;
