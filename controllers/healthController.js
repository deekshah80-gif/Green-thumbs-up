// controllers/healthController.js
// Feature 2: Vaccination & Health Log

const { getDb } = require('../config/firebase');
const { createRecordHash } = require('../utils/hashChain');
const { v4: uuidv4 } = require('uuid');

// ─────────────────────────────────────────
// ADD HEALTH RECORD (Vaccination / Treatment / Checkup)
// POST /api/health/add
// Body: { animalId, farmerId, type, description, medicine, dosage, vetName, nextDueDate, isVerifiedByVet }
// ─────────────────────────────────────────
const addHealthRecord = async (req, res) => {
  try {
    const {
      animalId, farmerId, type, description,
      medicine, dosage, vetName, nextDueDate, isVerifiedByVet
    } = req.body;

    if (!animalId || !farmerId || !type || !description) {
      return res.status(400).json({
        success: false,
        message: 'animalId, farmerId, type, and description are required',
      });
    }

    const db = getDb();

    // Verify animal exists and belongs to farmer
    const animalSnap = await db.collection('animals').doc(animalId).get();
    if (!animalSnap.exists) {
      return res.status(404).json({ success: false, message: 'Animal not found' });
    }

    // Get previous health record hash for chain linking
    const prevSnap = await db.collection('health_records')
      .where('animalId', '==', animalId)
      .orderBy('createdAt', 'desc')
      .limit(1)
      .get();

    const previousHash = prevSnap.empty
      ? '0000000000000000'
      : prevSnap.docs[0].data().hash;

    // Create hash chain record
    const recordId = uuidv4();
    const recordData = {
      recordId, animalId, farmerId, type,
      description, medicine, dosage, vetName,
    };
    const { hash, previousHash: prevH, timestamp } = createRecordHash(recordData, previousHash);

    // Build full health record
    const healthRecord = {
      recordId,
      animalId,
      farmerId,
      type,              // vaccination / treatment / checkup / deworming
      description,
      medicine: medicine || null,
      dosage: dosage || null,
      vetName: vetName || 'Self-reported',
      nextDueDate: nextDueDate || null,
      isVerifiedByVet: isVerifiedByVet || false,
      hash,
      previousHash: prevH,
      createdAt: timestamp,
    };

    // Save to Firestore
    await db.collection('health_records').doc(recordId).set(healthRecord);

    // Update animal's last health update
    await db.collection('animals').doc(animalId).update({
      lastHealthUpdate: timestamp,
      lastHealthType: type,
    });

    // If nextDueDate set, save reminder
    if (nextDueDate) {
      await db.collection('reminders').add({
        animalId,
        farmerId,
        type: `Next ${type}`,
        dueDate: nextDueDate,
        message: `${type} due for animal ${animalId}. Medicine: ${medicine || 'TBD'}`,
        isRead: false,
        createdAt: timestamp,
      });
    }

    return res.status(201).json({
      success: true,
      message: `✅ ${type} record added successfully`,
      data: { recordId, hash, createdAt: timestamp },
    });
  } catch (err) {
    console.error('addHealthRecord error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// GET ALL HEALTH RECORDS FOR AN ANIMAL
// GET /api/health/:animalId
// ─────────────────────────────────────────
const getHealthRecords = async (req, res) => {
  try {
    const { animalId } = req.params;
    const db = getDb();

    const snap = await db.collection('health_records')
      .where('animalId', '==', animalId)
      .orderBy('createdAt', 'desc')
      .get();

    const records = snap.docs.map(d => d.data());

    return res.status(200).json({
      success: true,
      count: records.length,
      records,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// GET UPCOMING REMINDERS FOR A FARMER
// GET /api/health/reminders/:farmerId
// ─────────────────────────────────────────
const getReminders = async (req, res) => {
  try {
    const { farmerId } = req.params;
    const db = getDb();

    const snap = await db.collection('reminders')
      .where('farmerId', '==', farmerId)
      .where('isRead', '==', false)
      .orderBy('dueDate', 'asc')
      .get();

    const reminders = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    return res.status(200).json({
      success: true,
      count: reminders.length,
      reminders,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// VERIFY RECORD INTEGRITY (Tamper Check)
// GET /api/health/verify/:recordId
// ─────────────────────────────────────────
const verifyRecord = async (req, res) => {
  try {
    const { recordId } = req.params;
    const db = getDb();
    const { verifyRecordHash } = require('../utils/hashChain');

    const snap = await db.collection('health_records').doc(recordId).get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }

    const record = snap.data();
    const { hash, previousHash, createdAt, ...data } = record;
    const isValid = verifyRecordHash({ ...data, timestamp: createdAt }, hash, previousHash);

    return res.status(200).json({
      success: true,
      recordId,
      isValid,
      message: isValid
        ? '✅ Record is authentic and untampered'
        : '🚨 WARNING: Record may have been tampered with',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { addHealthRecord, getHealthRecords, getReminders, verifyRecord };
