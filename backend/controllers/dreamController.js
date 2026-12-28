import { Dream } from "../models/Dream.js";
import { processLeadAndNotify } from "../services/emailMarketingService.js";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";

const LOCAL_DREAMS_FILE = path.join(process.cwd(), "local_dreams.json");

function getLocalDreams() {
  try {
    if (fs.existsSync(LOCAL_DREAMS_FILE)) {
      return JSON.parse(fs.readFileSync(LOCAL_DREAMS_FILE, "utf-8"));
    }
  } catch (err) {
    console.error("Local dreams read error:", err);
  }
  return [];
}

function saveLocalDream(dream) {
  const dreams = getLocalDreams();
  dreams.unshift(dream);
  try {
    fs.writeFileSync(LOCAL_DREAMS_FILE, JSON.stringify(dreams, null, 2));
  } catch (err) {
    console.error("Local dream save error:", err);
  }
  return dreams;
}

/**
 * @desc Inject a new dream/suggestion
 * @route POST /api/dreams/inject
 */
export const injectDream = async (req, res, next) => {
  try {
    const { email, senderName, category, title, targetYear, description, isAnonymous, location } = req.body;

    if (!title || typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({ success: false, error: "Title cannot be empty." });
    }

    const anonymous = isAnonymous === true || isAnonymous === "true";
    const trimmedEmail = (email && typeof email === "string" && email.includes("@"))
      ? email.trim().toLowerCase()
      : "anonymous@community.local";
    const displayName = anonymous
      ? "Anonymous"
      : ((senderName && typeof senderName === "string" && senderName.trim()) ? senderName.trim() : "Community Member");
    const trimmedTitle = title.trim();
    const trimmedCategory = (category || "ANIME").toUpperCase();
    const year = targetYear || String(new Date().getFullYear());
    const desc = (description || "").trim();
    const loc = (location || "Online Visitor").trim();

    // Forward community recommendation notification
    const delivery = await processLeadAndNotify({
      email: trimmedEmail,
      firstName: displayName,
      formType: "Community Recommendation",
      subject: `${displayName} - Recommendation (${trimmedCategory}): ${trimmedTitle}`,
      eventName: "Submitted Community Recommendation",
      subscribeToList: false,
      fields: {
        Category: trimmedCategory,
        Title: trimmedTitle,
        Description: desc || "None provided",
        PostedBy: displayName
      }
    });

    if (mongoose.connection.readyState === 1) {
      const dreamDoc = await Dream.create({
        email: trimmedEmail,
        senderName: displayName,
        category: trimmedCategory,
        title: trimmedTitle,
        description: desc,
        targetYear: year,
        isAnonymous: anonymous,
        location: loc
      });

      const returnedDoc = dreamDoc.toObject();
      if (anonymous) {
        returnedDoc.email = "ANONYMOUS_NODE";
        returnedDoc.senderName = "Anonymous";
      }

      return res.status(201).json({
        success: true,
        message: "Recommendation added to the community wall!",
        delivery,
        dream: returnedDoc
      });
    }

    // Fallback to local
    const newDream = {
      id: `dream_${Date.now()}`,
      category: trimmedCategory,
      title: trimmedTitle,
      description: desc,
      targetYear: year,
      status: "INJECTED_NODE",
      email: trimmedEmail,
      senderName: displayName,
      isAnonymous: anonymous,
      location: loc,
      timestamp: new Date().toISOString()
    };

    saveLocalDream(newDream);

    const returnedDream = { ...newDream };
    if (anonymous) {
      returnedDream.email = "ANONYMOUS_NODE";
      returnedDream.senderName = "Anonymous";
    }

    return res.json({
      success: true,
      message: "Recommendation added to the community wall!",
      database: "Local File DB",
      delivery,
      dream: returnedDream
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get all dreams/suggestions
 * @route GET /api/dreams/all
 */
export const getAllDreams = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const dreams = await Dream.find().sort({ createdAt: -1 }).limit(100);
      const sanitized = dreams.map((d) => {
        const obj = d.toObject();
        if (obj.isAnonymous) {
          obj.email = "ANONYMOUS_NODE";
          obj.senderName = "Anonymous";
        }
        return obj;
      });
      return res.json({ success: true, count: sanitized.length, dreams: sanitized });
    }

    const localDreams = getLocalDreams().map((doc) => {
      const d = { ...doc };
      if (d.isAnonymous) {
        d.email = "ANONYMOUS_NODE";
        d.senderName = "Anonymous";
      }
      return d;
    });
    return res.json({ success: true, count: localDreams.length, dreams: localDreams, database: "Local File DB" });
  } catch (error) {
    next(error);
  }
};
