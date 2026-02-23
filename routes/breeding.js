// routes/breeding.js
// ─────────────────────────────────────────────
// FEATURE 3: Breeding & Pregnancy Tracker
// ─────────────────────────────────────────────

const express = require("express");
const router = express.Router();
const { db } = require("../config/firebase");
const { createChainedRecord } = require("../utils/hashChain");
const { verifyToken } = require("../middleware/auth");

// Helper — calculate expected delivery date
// Cattle: ~283 days, Sheep: ~150 days, Goat: ~150 days, Buffalo: ~310 days
function calcExpectedDelivery(species, matingDate) {
  const gestation = {
    Cattle: 283,
    Buffalo: 310,
    Sheep: 150,
    Goat: 150,
  };
  const days = gestation[species] || 283;
  const date = new Date(matingDate);
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

// ─── POST /api/breeding/log-mating ───────────
// Log a mating event
// Body: { jeevaId, matingDate, matingType, partnerId? }
router.post("/log-mating", verifyToken, async (req, res) => {
  try {
    const {
      jeevaId,       // Female animal's Jeeva ID
      matingDate,    // "2026-01-15"
      matingType,    // "Natural" | "AI" (Artificial Insemination)
      partnerId,     // Optional — male animal's Jeeva ID
      notes,
    } = req.body;

    if (!jeevaId || !matingDate || !matingType) {
      return res.status(400).json({ error: "jeevaId, matingDate, matingType are required" });
    }

    // Get animal species for gestation calculation
    const animalSnap = await db
      .collection("animals")
      .where("jeevaId", "==", jeevaId)
      .limit(1)
      .get();

    if (animalSnap.empty) {
      return res.status(404).json({ error: "Animal not found" });
    }

    const animal = animalSnap.docs[0].data();

    if (animal.gender !== "Female") {
      return res.status(400).json({ error: "Breeding records only for female animals" });
    }

    const expectedDelivery = calcExpectedDelivery(animal.species, matingDate);

    // Get last breeding record hash
    const lastSnap = await db
      .collection("breeding_records")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "desc")
      .limit(1)
      .get();

    const prevHash = lastSnap.empty ? "GENESIS" : lastSnap.docs[0].data().hash;

    const breedingData = {
      jeevaId,
      stage: "Mating",           // Mating → Pregnant → Delivered
      matingDate,
      matingType,
      partnerId: partnerId || null,
      expectedDelivery,
      actualDelivery: null,
      offspringCount: null,
      notes: notes || "",
      loggedBy: req.user.uid,
    };

    const chainedRecord = createChainedRecord(breedingData, prevHash);
    const docRef = await db.collection("breeding_records").add(chainedRecord);

    // Set a delivery reminder
    await db.collection("reminders").add({
      jeevaId,
      farmerId: req.user.uid,
      type: "Delivery",
      name: "Expected Delivery",
      dueDate: expectedDelivery,
      sent: false,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({
      success: true,
      message: "Mating logged successfully",
      data: {
        docId: docRef.id,
        expectedDelivery,
        hash: chainedRecord.hash,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/breeding/confirm-pregnancy ─────
// Confirm pregnancy after mating
// Body: { jeevaId, breedingDocId, confirmationDate }
router.post("/confirm-pregnancy", verifyToken, async (req, res) => {
  try {
    const { jeevaId, breedingDocId, confirmationDate, notes } = req.body;

    await db.collection("breeding_records").doc(breedingDocId).update({
      stage: "Pregnant",
      pregnancyConfirmedAt: confirmationDate || new Date().toISOString(),
      pregnancyNotes: notes || "",
    });

    return res.status(200).json({
      success: true,
      message: "Pregnancy confirmed",
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/breeding/log-delivery ──────────
// Log actual delivery
// Body: { jeevaId, breedingDocId, deliveryDate, offspringCount, complications }
router.post("/log-delivery", verifyToken, async (req, res) => {
  try {
    const {
      jeevaId,
      breedingDocId,
      deliveryDate,
      offspringCount,
      offspringGender,   // ["Male", "Female"]
      complications,
      notes,
    } = req.body;

    await db.collection("breeding_records").doc(breedingDocId).update({
      stage: "Delivered",
      actualDelivery: deliveryDate || new Date().toISOString(),
      offspringCount: offspringCount || 1,
      offspringGender: offspringGender || [],
      complications: complications || "None",
      deliveryNotes: notes || "",
    });

    return res.status(200).json({
      success: true,
      message: "Delivery logged successfully",
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/breeding/log-milk-yield ────────
// Log daily milk yield for a cow
// Body: { jeevaId, date, morningLiters, eveningLiters }
router.post("/log-milk-yield", verifyToken, async (req, res) => {
  try {
    const { jeevaId, date, morningLiters, eveningLiters } = req.body;

    if (!jeevaId || !morningLiters) {
      return res.status(400).json({ error: "jeevaId and morningLiters are required" });
    }

    const totalLiters = (morningLiters || 0) + (eveningLiters || 0);

    await db.collection("milk_yield").add({
      jeevaId,
      date: date || new Date().toISOString().split("T")[0],
      morningLiters,
      eveningLiters: eveningLiters || 0,
      totalLiters,
      loggedBy: req.user.uid,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({
      success: true,
      message: "Milk yield logged",
      data: { totalLiters },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/breeding/:jeevaId ───────────────
// Get full breeding history for an animal
router.get("/:jeevaId", async (req, res) => {
  try {
    const { jeevaId } = req.params;

    const breedingSnap = await db
      .collection("breeding_records")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "asc")
      .get();

    const milkSnap = await db
      .collection("milk_yield")
      .where("jeevaId", "==", jeevaId)
      .orderBy("date", "desc")
      .limit(30) // last 30 days
      .get();

    return res.status(200).json({
      success: true,
      data: {
        breedingRecords: breedingSnap.docs.map(d => ({ docId: d.id, ...d.data() })),
        milkYield: milkSnap.docs.map(d => ({ docId: d.id, ...d.data() })),
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
