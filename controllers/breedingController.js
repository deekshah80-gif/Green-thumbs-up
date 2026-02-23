// controllers/breedingController.js
// Feature 3: Breeding & Pregnancy Tracker

const { getDb } = require('../config/firebase');
const { v4: uuidv4 } = require('uuid');

// ─────────────────────────────────────────
// ADD BREEDING RECORD
// POST /api/breeding/add
// Body: { animalId, farmerId, matingDate, pregnancyConfirmed, milkYieldLiters }
// ─────────────────────────────────────────
const addBreedingRecord = async (req, res) => {
  try {
    const {
      animalId, farmerId, matingDate,
      pregnancyConfirmed, milkYieldLiters, complications
    } = req.body;

    if (!animalId || !farmerId || !matingDate) {
      return res.status(400).json({
        success: false,
        message: 'animalId, farmerId, and matingDate are required',
      });
    }

    const db = getDb();
    const recordId = uuidv4();
    const now = new Date().toISOString();

    // Calculate expected delivery (283 days for cattle / 152 days for sheep)
    const animalSnap = await db.collection('animals').doc(animalId).get();
    if (!animalSnap.exists) {
      return res.status(404).json({ success: false, message: 'Animal not found' });
    }
    const species = animalSnap.data().species;
    const gestationDays = species === 'cattle' ? 283 : species === 'sheep' ? 152 : 114;

    const mating = new Date(matingDate);
    const expectedDelivery = new Date(mating.getTime() + gestationDays * 24 * 60 * 60 * 1000);

    const breedingRecord = {
      recordId,
      animalId,
      farmerId,
      matingDate,
      pregnancyConfirmed: pregnancyConfirmed || false,
      expectedDelivery: pregnancyConfirmed ? expectedDelivery.toISOString() : null,
      actualDelivery: null,
      offspringCount: null,
      offspringIds: [],
      milkYieldLiters: milkYieldLiters || null,
      complications: complications || null,
      status: 'ongoing',   // ongoing / delivered / failed
      createdAt: now,
    };

    await db.collection('breeding_records').doc(recordId).set(breedingRecord);

    // Set delivery reminder if pregnancy confirmed
    if (pregnancyConfirmed) {
      await db.collection('reminders').add({
        animalId,
        farmerId,
        type: 'Expected Delivery',
        dueDate: expectedDelivery.toISOString(),
        message: `🤰 Animal ${animalId} expected delivery around ${expectedDelivery.toDateString()}`,
        isRead: false,
        createdAt: now,
      });
    }

    return res.status(201).json({
      success: true,
      message: '✅ Breeding record added',
      data: {
        recordId,
        expectedDelivery: breedingRecord.expectedDelivery,
        gestationDays,
      },
    });
  } catch (err) {
    console.error('addBreedingRecord error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// UPDATE DELIVERY OUTCOME
// PUT /api/breeding/:recordId/delivery
// Body: { actualDelivery, offspringCount, complications }
// ─────────────────────────────────────────
const updateDelivery = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { actualDelivery, offspringCount, complications } = req.body;
    const db = getDb();

    await db.collection('breeding_records').doc(recordId).update({
      actualDelivery,
      offspringCount,
      complications: complications || null,
      status: 'delivered',
    });

    return res.status(200).json({
      success: true,
      message: '✅ Delivery outcome recorded',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// LOG DAILY MILK YIELD
// POST /api/breeding/milk
// Body: { animalId, farmerId, date, liters, session (morning/evening) }
// ─────────────────────────────────────────
const logMilkYield = async (req, res) => {
  try {
    const { animalId, farmerId, date, liters, session } = req.body;
    const db = getDb();

    await db.collection('milk_records').add({
      animalId,
      farmerId,
      date: date || new Date().toISOString(),
      liters,
      session: session || 'morning',
      loggedAt: new Date().toISOString(),
    });

    return res.status(201).json({
      success: true,
      message: `✅ Milk yield logged: ${liters}L`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// GET BREEDING HISTORY FOR ANIMAL
// GET /api/breeding/:animalId
// ─────────────────────────────────────────
const getBreedingHistory = async (req, res) => {
  try {
    const { animalId } = req.params;
    const db = getDb();

    const snap = await db.collection('breeding_records')
      .where('animalId', '==', animalId)
      .orderBy('createdAt', 'desc')
      .get();

    const records = snap.docs.map(d => d.data());

    // Also get milk records
    const milkSnap = await db.collection('milk_records')
      .where('animalId', '==', animalId)
      .orderBy('date', 'desc')
      .limit(30)
      .get();

    const milkRecords = milkSnap.docs.map(d => d.data());
    const totalMilk = milkRecords.reduce((sum, r) => sum + (r.liters || 0), 0);

    return res.status(200).json({
      success: true,
      breedingRecords: records,
      recentMilkRecords: milkRecords,
      totalMilkLast30Days: totalMilk,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { addBreedingRecord, updateDelivery, logMilkYield, getBreedingHistory };
