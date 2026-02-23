// controllers/animalController.js
// Feature 1: Animal Registration + Visual ID + QR Code

const { getDb, getStorage } = require('../config/firebase');
const { generateJeevaId } = require('../utils/jeevaId');
const { generateQRCode } = require('../utils/qrGenerator');
const { createRecordHash } = require('../utils/hashChain');

// ─────────────────────────────────────────
// REGISTER NEW ANIMAL
// POST /api/animals/register
// Body: { farmerId, species, breed, gender, dateOfBirth, photoUrls[] }
// ─────────────────────────────────────────
const registerAnimal = async (req, res) => {
  try {
    const { farmerId, species, breed, gender, dateOfBirth, photoUrls } = req.body;

    // Validate required fields
    if (!farmerId || !species || !photoUrls || photoUrls.length < 1) {
      return res.status(400).json({
        success: false,
        message: 'farmerId, species, and at least 1 photo are required',
      });
    }

    const db = getDb();

    // Check if farmer exists
    const farmerSnap = await db.collection('farmers').doc(farmerId).get();
    if (!farmerSnap.exists) {
      return res.status(404).json({ success: false, message: 'Farmer not found' });
    }

    // Generate unique Jeeva ID
    const jeevaId = await generateJeevaId();

    // Generate QR code linking to this animal's health passport
    const { qrDataUrl, url: passportUrl } = await generateQRCode(jeevaId);

    // Create tamper-proof hash for registration record
    const recordData = { jeevaId, farmerId, species, breed, gender, dateOfBirth };
    const { hash, timestamp } = createRecordHash(recordData);

    // Build animal document
    const animalDoc = {
      jeevaId,
      farmerId,
      species,           // cattle / sheep / goat / poultry
      breed: breed || 'Unknown',
      gender: gender || 'Unknown',
      dateOfBirth: dateOfBirth || null,
      photoUrls,         // array of photo URLs (uploaded via Firebase Storage)
      qrCodeBase64: qrDataUrl,
      passportUrl,
      registrationHash: hash,
      registeredAt: timestamp,
      previousOwners: [],
      status: 'active',  // active / transferred / deceased
    };

    // Save to Firestore
    await db.collection('animals').doc(jeevaId).set(animalDoc);

    // Update farmer's animal count
    await db.collection('farmers').doc(farmerId).update({
      animalCount: (farmerSnap.data().animalCount || 0) + 1,
    });

    return res.status(201).json({
      success: true,
      message: '🐄 Animal registered successfully',
      data: {
        jeevaId,
        passportUrl,
        qrCodeBase64: qrDataUrl,
        registeredAt: timestamp,
      },
    });
  } catch (err) {
    console.error('registerAnimal error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// GET ANIMAL FULL PASSPORT
// GET /api/animals/:jeevaId/passport
// Returns complete health history — shown when QR is scanned
// ─────────────────────────────────────────
const getAnimalPassport = async (req, res) => {
  try {
    const { jeevaId } = req.params;
    const db = getDb();

    // Get animal base data
    const animalSnap = await db.collection('animals').doc(jeevaId).get();
    if (!animalSnap.exists) {
      return res.status(404).json({ success: false, message: 'Animal not found' });
    }
    const animal = animalSnap.data();

    // Get all health records for this animal (sorted by date)
    const healthSnap = await db.collection('health_records')
      .where('animalId', '==', jeevaId)
      .orderBy('createdAt', 'asc')
      .get();
    const healthRecords = healthSnap.docs.map(d => d.data());

    // Get all breeding records
    const breedingSnap = await db.collection('breeding_records')
      .where('animalId', '==', jeevaId)
      .orderBy('createdAt', 'asc')
      .get();
    const breedingRecords = breedingSnap.docs.map(d => d.data());

    // Get ownership history
    const transferSnap = await db.collection('ownership_transfers')
      .where('animalId', '==', jeevaId)
      .orderBy('transferDate', 'asc')
      .get();
    const ownershipHistory = transferSnap.docs.map(d => d.data());

    return res.status(200).json({
      success: true,
      passport: {
        animal,
        healthRecords,
        breedingRecords,
        ownershipHistory,
        totalHealthEvents: healthRecords.length,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('getAnimalPassport error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────
// GET ALL ANIMALS OF A FARMER
// GET /api/animals/farmer/:farmerId
// ─────────────────────────────────────────
const getFarmerAnimals = async (req, res) => {
  try {
    const { farmerId } = req.params;
    const db = getDb();

    const snap = await db.collection('animals')
      .where('farmerId', '==', farmerId)
      .where('status', '==', 'active')
      .get();

    const animals = snap.docs.map(d => ({
      jeevaId: d.id,
      species: d.data().species,
      breed: d.data().breed,
      gender: d.data().gender,
      photoUrls: d.data().photoUrls,
      registeredAt: d.data().registeredAt,
    }));

    return res.status(200).json({ success: true, count: animals.length, animals });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { registerAnimal, getAnimalPassport, getFarmerAnimals };
