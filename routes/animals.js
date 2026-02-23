// routes/animals.js
// ─────────────────────────────────────────────
// FEATURE 1: Animal Registration + Jeeva ID + QR
// ─────────────────────────────────────────────

const express = require("express");
const router = express.Router();
const { db } = require("../config/firebase");
const { generateJeevaId, generateAnimalQR } = require("../utils/qrGenerator");
const { createChainedRecord } = require("../utils/hashChain");
const { verifyToken } = require("../middleware/auth");

// ─── POST /api/animals/register ──────────────
// Register a new animal and generate Jeeva ID + QR
// Body: { species, breed, dob, gender, color, markings, photoUrls[], farmerId }
router.post("/register", verifyToken, async (req, res) => {
  try {
    const {
      species,    // "Cattle" | "Sheep" | "Goat" | "Buffalo"
      breed,      // "HF", "Jersey", "Gir", etc.
      dob,        // "2023-05-10"
      gender,     // "Male" | "Female"
      color,      // "Brown", "Black & White", etc.
      markings,   // "White patch on left ear"
      photoUrls,  // Array of 3 photo download URLs from Firebase Storage
    } = req.body;

    const farmerId = req.user.uid;

    // Validate required fields
    if (!species || !breed || !gender || !photoUrls || photoUrls.length < 3) {
      return res.status(400).json({
        error: "species, breed, gender and at least 3 photoUrls are required"
      });
    }

    // Generate unique Jeeva ID
    const jeevaId = generateJeevaId();

    // Generate QR code
    const { qrBase64, url } = await generateAnimalQR(jeevaId);

    // Build animal data
    const animalData = {
      jeevaId,
      species,
      breed,
      dob: dob || null,
      gender,
      color: color || "",
      markings: markings || "",
      photoUrls,
      farmerId,
      ownerHistory: [farmerId],
      qrUrl: url,
      qrBase64,
      status: "Active", // Active | Sold | Deceased
      createdAt: new Date().toISOString(),
    };

    // Create tamper-proof record
    const chainedRecord = createChainedRecord(animalData, "GENESIS");

    // Save to Firestore
    const docRef = await db.collection("animals").add(chainedRecord);

    // Also save to farmer's animal list
    await db.collection("farmers").doc(farmerId).set(
      { animalIds: db.FieldValue ? db.FieldValue.arrayUnion(jeevaId) : [jeevaId] },
      { merge: true }
    );

    return res.status(201).json({
      success: true,
      message: "Animal registered successfully",
      data: {
        docId: docRef.id,
        jeevaId,
        qrBase64,
        qrUrl: url,
      },
    });
  } catch (err) {
    console.error("Registration error:", err);
    return res.status(500).json({ error: "Registration failed: " + err.message });
  }
});

// ─── GET /api/animals/:jeevaId ───────────────
// Get full animal profile by Jeeva ID (public — for QR scan)
router.get("/:jeevaId", async (req, res) => {
  try {
    const { jeevaId } = req.params;

    const snapshot = await db
      .collection("animals")
      .where("jeevaId", "==", jeevaId)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({ error: "Animal not found" });
    }

    const animal = snapshot.docs[0].data();

    // Fetch health records
    const healthSnap = await db
      .collection("health_records")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "asc")
      .get();

    const healthRecords = healthSnap.docs.map(d => d.data());

    // Fetch breeding records
    const breedingSnap = await db
      .collection("breeding_records")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "asc")
      .get();

    const breedingRecords = breedingSnap.docs.map(d => d.data());

    return res.status(200).json({
      success: true,
      data: {
        profile: animal,
        healthRecords,
        breedingRecords,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/animals/farmer/my-herd ─────────
// Get all animals for logged in farmer
router.get("/farmer/my-herd", verifyToken, async (req, res) => {
  try {
    const farmerId = req.user.uid;

    const snapshot = await db
      .collection("animals")
      .where("farmerId", "==", farmerId)
      .where("status", "==", "Active")
      .get();

    const animals = snapshot.docs.map(doc => ({
      docId: doc.id,
      jeevaId: doc.data().jeevaId,
      species: doc.data().species,
      breed: doc.data().breed,
      gender: doc.data().gender,
      photoUrls: doc.data().photoUrls,
      status: doc.data().status,
    }));

    return res.status(200).json({ success: true, count: animals.length, data: animals });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
