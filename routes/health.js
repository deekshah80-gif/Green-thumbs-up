// routes/health.js
// ─────────────────────────────────────────────
// FEATURE 2: Vaccination & Health Log
// ─────────────────────────────────────────────

const express = require("express");
const router = express.Router();
const { db } = require("../config/firebase");
const { createChainedRecord } = require("../utils/hashChain");
const { verifyToken, verifyVet } = require("../middleware/auth");

// ─── POST /api/health/log ─────────────────────
// Log a new health event (vaccination, treatment, checkup)
// Body: { jeevaId, type, details, nextDueDate, vetId? }
router.post("/log", verifyToken, async (req, res) => {
  try {
    const {
      jeevaId,      // Animal's Jeeva ID
      type,         // "Vaccination" | "Treatment" | "Checkup" | "Deworming"
      name,         // "FMD Vaccine" | "Antibiotic" | etc.
      dose,         // "2ml" | "1 tablet"
      notes,        // Any additional notes
      nextDueDate,  // "2026-06-10" — when next dose is due
      vetId,        // Optional — vet who administered
    } = req.body;

    if (!jeevaId || !type || !name) {
      return res.status(400).json({ error: "jeevaId, type and name are required" });
    }

    // Verify animal exists
    const animalSnap = await db
      .collection("animals")
      .where("jeevaId", "==", jeevaId)
      .limit(1)
      .get();

    if (animalSnap.empty) {
      return res.status(404).json({ error: "Animal not found" });
    }

    // Get last health record hash for chain
    const lastRecordSnap = await db
      .collection("health_records")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "desc")
      .limit(1)
      .get();

    const prevHash = lastRecordSnap.empty
      ? "GENESIS"
      : lastRecordSnap.docs[0].data().hash;

    // Build health record
    const healthData = {
      jeevaId,
      type,
      name,
      dose: dose || "",
      notes: notes || "",
      nextDueDate: nextDueDate || null,
      loggedBy: req.user.uid,
      vetId: vetId || null,
      isVetVerified: false, // becomes true when vet confirms
    };

    // Create chained record
    const chainedRecord = createChainedRecord(healthData, prevHash);

    // Save to Firestore
    const docRef = await db.collection("health_records").add(chainedRecord);

    // If nextDueDate provided — create a reminder document
    if (nextDueDate) {
      await db.collection("reminders").add({
        jeevaId,
        farmerId: req.user.uid,
        type,
        name,
        dueDate: nextDueDate,
        sent: false,
        createdAt: new Date().toISOString(),
      });
    }

    return res.status(201).json({
      success: true,
      message: "Health record logged successfully",
      data: { docId: docRef.id, hash: chainedRecord.hash },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── PATCH /api/health/verify/:docId ─────────
// Vet verifies a health record (marks it as officially verified)
router.patch("/verify/:docId", verifyToken, verifyVet, async (req, res) => {
  try {
    const { docId } = req.params;

    await db.collection("health_records").doc(docId).update({
      isVetVerified: true,
      vetId: req.user.uid,
      vetName: req.vet.name,
      verifiedAt: new Date().toISOString(),
    });

    return res.status(200).json({
      success: true,
      message: "Record verified by vet",
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/health/:jeevaId ─────────────────
// Get full health history for an animal
router.get("/:jeevaId", async (req, res) => {
  try {
    const { jeevaId } = req.params;

    const snapshot = await db
      .collection("health_records")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "asc")
      .get();

    const records = snapshot.docs.map(doc => ({
      docId: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      count: records.length,
      data: records,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/health/reminders/upcoming ───────
// Get upcoming vaccination reminders for logged in farmer
router.get("/reminders/upcoming", verifyToken, async (req, res) => {
  try {
    const farmerId = req.user.uid;
    const today = new Date().toISOString().split("T")[0];

    const snapshot = await db
      .collection("reminders")
      .where("farmerId", "==", farmerId)
      .where("sent", "==", false)
      .where("dueDate", ">=", today)
      .orderBy("dueDate", "asc")
      .get();

    const reminders = snapshot.docs.map(doc => ({
      docId: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      count: reminders.length,
      data: reminders,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
