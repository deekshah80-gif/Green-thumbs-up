// middleware/auth.js
// ─────────────────────────────────────────────
// Firebase Auth Token Verification Middleware
// Protects all API routes
// ─────────────────────────────────────────────

const { admin } = require("../config/firebase");

async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized — no token provided" });
  }

  const token = authHeader.split("Bearer ")[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.user = decoded; // { uid, phone_number, ... }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Unauthorized — invalid token" });
  }
}

/**
 * Vet-only middleware
 * Only verified vet accounts can access these routes
 */
async function verifyVet(req, res, next) {
  const { db } = require("../config/firebase");
  try {
    const vetDoc = await db.collection("vets").doc(req.user.uid).get();
    if (!vetDoc.exists || !vetDoc.data().verified) {
      return res.status(403).json({ error: "Access denied — vet account required" });
    }
    req.vet = vetDoc.data();
    next();
  } catch (err) {
    return res.status(500).json({ error: "Vet verification failed" });
  }
}

module.exports = { verifyToken, verifyVet };
