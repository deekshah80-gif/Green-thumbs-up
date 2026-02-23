// routes/transfer.js
// ─────────────────────────────────────────────
// FEATURE 4: QR-Based Ownership Transfer
// ─────────────────────────────────────────────

const express = require("express");
const router = express.Router();
const { db } = require("../config/firebase");
const { createChainedRecord } = require("../utils/hashChain");
const { verifyToken } = require("../middleware/auth");

// ─── POST /api/transfer/initiate ──────────────
// Seller initiates transfer — generates a transfer token
// Body: { jeevaId, buyerPhone }
router.post("/initiate", verifyToken, async (req, res) => {
  try {
    const { jeevaId, buyerPhone } = req.body;
    const sellerId = req.user.uid;

    if (!jeevaId || !buyerPhone) {
      return res.status(400).json({ error: "jeevaId and buyerPhone are required" });
    }

    // Verify seller owns this animal
    const animalSnap = await db
      .collection("animals")
      .where("jeevaId", "==", jeevaId)
      .where("farmerId", "==", sellerId)
      .limit(1)
      .get();

    if (animalSnap.empty) {
      return res.status(403).json({ error: "You do not own this animal" });
    }

    const animal = animalSnap.docs[0].data();

    if (animal.status !== "Active") {
      return res.status(400).json({ error: "Animal is not available for transfer" });
    }

    // Generate a 6-digit transfer PIN (expires in 30 minutes)
    const transferPin = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 min

    // Save transfer request
    const transferDoc = await db.collection("transfer_requests").add({
      jeevaId,
      sellerId,
      buyerPhone,
      transferPin,
      expiresAt,
      status: "Pending",  // Pending → Accepted → Completed | Rejected
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({
      success: true,
      message: "Transfer initiated — share the PIN with the buyer",
      data: {
        transferId: transferDoc.id,
        transferPin,
        expiresAt,
        // In production: send PIN via SMS to buyer's phone
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/transfer/accept ────────────────
// Buyer accepts transfer using PIN
// Body: { jeevaId, transferPin }
router.post("/accept", verifyToken, async (req, res) => {
  try {
    const { jeevaId, transferPin } = req.body;
    const buyerId = req.user.uid;

    if (!jeevaId || !transferPin) {
      return res.status(400).json({ error: "jeevaId and transferPin are required" });
    }

    // Find the pending transfer
    const transferSnap = await db
      .collection("transfer_requests")
      .where("jeevaId", "==", jeevaId)
      .where("transferPin", "==", transferPin)
      .where("status", "==", "Pending")
      .limit(1)
      .get();

    if (transferSnap.empty) {
      return res.status(404).json({ error: "Invalid PIN or transfer not found" });
    }

    const transferDoc = transferSnap.docs[0];
    const transfer = transferDoc.data();

    // Check PIN expiry
    if (new Date() > new Date(transfer.expiresAt)) {
      await transferDoc.ref.update({ status: "Expired" });
      return res.status(400).json({ error: "Transfer PIN has expired" });
    }

    // Get animal document
    const animalSnap = await db
      .collection("animals")
      .where("jeevaId", "==", jeevaId)
      .limit(1)
      .get();

    const animalDoc = animalSnap.docs[0];
    const animal = animalDoc.data();

    // Get previous transfer hash for chain
    const lastTransferSnap = await db
      .collection("transfers")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "desc")
      .limit(1)
      .get();

    const prevHash = lastTransferSnap.empty
      ? "GENESIS"
      : lastTransferSnap.docs[0].data().hash;

    // Create tamper-proof transfer record
    const transferRecord = createChainedRecord({
      jeevaId,
      previousOwner: transfer.sellerId,
      newOwner: buyerId,
      transferType: "Sale",
      transferDate: new Date().toISOString(),
    }, prevHash);

    // Save transfer to history
    await db.collection("transfers").add(transferRecord);

    // Update animal — new owner
    await animalDoc.ref.update({
      farmerId: buyerId,
      ownerHistory: [...(animal.ownerHistory || []), buyerId],
      lastTransferDate: new Date().toISOString(),
    });

    // Mark transfer as completed
    await transferDoc.ref.update({ status: "Completed", buyerId });

    return res.status(200).json({
      success: true,
      message: "Ownership transferred successfully!",
      data: {
        jeevaId,
        newOwnerId: buyerId,
        previousOwnerId: transfer.sellerId,
        hash: transferRecord.hash,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/transfer/history/:jeevaId ───────
// Get full ownership transfer history for an animal
router.get("/history/:jeevaId", async (req, res) => {
  try {
    const { jeevaId } = req.params;

    const snapshot = await db
      .collection("transfers")
      .where("jeevaId", "==", jeevaId)
      .orderBy("timestamp", "asc")
      .get();

    const history = snapshot.docs.map(doc => ({
      docId: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
