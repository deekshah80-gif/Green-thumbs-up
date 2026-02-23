// controllers/transferController.js
// Feature 4: QR-Based Ownership Transfer

const { getDb } = require('../config/firebase');
const { createRecordHash } = require('../utils/hashChain');
const { generateQRCode } = require('../utils/qrGenerator');
const { v4: uuidv4 } = require('uuid');

// ─────────────────────────────────────────
// INITIATE OWNERSHIP TRANSFER
// POST /api/transfer/initiate
// Seller starts transfer — generates a transfer token
// Body: { animalId, fromFarmerId, salePrice }
// ─────────────────────────────────────────
const initiateTransfer = async (req, res) => {
  try {
    const { animalId, fromFarmerId, salePrice } = req.body;

    if (!animalId || !fromFarmerId) {
      return res.status(400).json({
        success: false,
        message: 'animalId and fromFarmerId are required',
      });
    }

    const db = getDb();

    // Verify animal belongs to this farmer
    const animalSnap = await db.collection('animals').doc(animalId).get();
    if (!animalSnap.exists) {
      return res.status(404).json({ success: false, message: 'Animal not found' });
    }
    if (animalSnap.data().farmerId !== fromFarmerId) {
      return res.status(403).json({ success: false, message: 'You do not own this animal' });
    }

    // Create transfer token (valid for 24 hours)
    const transferId = uuidv4();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const now = new Date().toISOString();

    const transferDoc = {
      transferId,
      animalId,
      fromFarmerId,
      toFarmerId: null,
      salePrice: salePrice || 0,
      status: 'pending',    // pending / completed / expired / cancelled
      expiresAt,
      transferDate: null,
      transferHash: null,
      initiatedAt: now,
    };

    await db.collection('ownership_transfers').doc(transferId).set(transferDoc);

    // Mark animal as transfer-pending
    await db.collection('animals').doc(animalId).update({ status: 'transfer-pending' });

    return res.status(201).json({
      success: true,
      message: '✅ Transfer initiated. Share transferId with buyer.',
      data: {
        transferId,
        animalId,
        expiresAt,
        instructions: 'Buyer must call /api/transfer/complete with this transferId',
      },
    });
  } catch (err) {
    console.error('initiateTransfer error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// COMPLETE OWNERSHIP TRANSFER
// POST /api/transfer/complete
// Buyer scans QR or enters transferId to accept ownership
// Body: { transferId, toFarmerId }
// ─────────────────────────────────────────
const completeTransfer = async (req, res) => {
  try {
    const { transferId, toFarmerId } = req.body;

    if (!transferId || !toFarmerId) {
      return res.status(400).json({
        success: false,
        message: 'transferId and toFarmerId are required',
      });
    }

    const db = getDb();
    const now = new Date().toISOString();

    // Get transfer record
    const transferSnap = await db.collection('ownership_transfers').doc(transferId).get();
    if (!transferSnap.exists) {
      return res.status(404).json({ success: false, message: 'Transfer not found' });
    }

    const transfer = transferSnap.data();

    // Validate status and expiry
    if (transfer.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Transfer is already ${transfer.status}`,
      });
    }
    if (new Date(transfer.expiresAt) < new Date()) {
      await db.collection('ownership_transfers').doc(transferId).update({ status: 'expired' });
      return res.status(400).json({ success: false, message: 'Transfer link has expired' });
    }

    // Verify buyer exists
    const buyerSnap = await db.collection('farmers').doc(toFarmerId).get();
    if (!buyerSnap.exists) {
      return res.status(404).json({ success: false, message: 'Buyer farmer not found' });
    }

    // Create tamper-proof transfer hash
    const hashData = {
      transferId,
      animalId: transfer.animalId,
      fromFarmerId: transfer.fromFarmerId,
      toFarmerId,
      salePrice: transfer.salePrice,
      transferDate: now,
    };
    const { hash } = createRecordHash(hashData);

    // Get previous owner data for history
    const animalSnap = await db.collection('animals').doc(transfer.animalId).get();
    const animal = animalSnap.data();
    const previousOwners = animal.previousOwners || [];
    previousOwners.push({
      farmerId: transfer.fromFarmerId,
      ownedFrom: animal.registeredAt,
      ownedUntil: now,
    });

    // Generate new QR for new owner
    const { qrDataUrl } = await generateQRCode(transfer.animalId);

    // Update animal ownership
    await db.collection('animals').doc(transfer.animalId).update({
      farmerId: toFarmerId,
      previousOwners,
      status: 'active',
      qrCodeBase64: qrDataUrl,
      lastTransferredAt: now,
    });

    // Complete the transfer record
    await db.collection('ownership_transfers').doc(transferId).update({
      toFarmerId,
      status: 'completed',
      transferDate: now,
      transferHash: hash,
    });

    // Update animal counts for both farmers
    await db.collection('farmers').doc(transfer.fromFarmerId).update({
      animalCount: Math.max((animal.animalCount || 1) - 1, 0),
    });
    await db.collection('farmers').doc(toFarmerId).update({
      animalCount: (buyerSnap.data().animalCount || 0) + 1,
    });

    return res.status(200).json({
      success: true,
      message: '🤝 Ownership transferred successfully!',
      data: {
        animalId: transfer.animalId,
        newOwner: toFarmerId,
        transferHash: hash,
        transferDate: now,
        fullHistoryUrl: `${process.env.QR_BASE_URL}/${transfer.animalId}/passport`,
      },
    });
  } catch (err) {
    console.error('completeTransfer error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// GET TRANSFER HISTORY FOR ANIMAL
// GET /api/transfer/:animalId
// ─────────────────────────────────────────
const getTransferHistory = async (req, res) => {
  try {
    const { animalId } = req.params;
    const db = getDb();

    const snap = await db.collection('ownership_transfers')
      .where('animalId', '==', animalId)
      .where('status', '==', 'completed')
      .orderBy('transferDate', 'asc')
      .get();

    const history = snap.docs.map(d => d.data());

    return res.status(200).json({ success: true, transferHistory: history });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { initiateTransfer, completeTransfer, getTransferHistory };
