// routes/breedingRoutes.js
const express = require('express');
const router = express.Router();
const { addBreedingRecord, updateDelivery, logMilkYield, getBreedingHistory } = require('../controllers/breedingController');

// POST  /api/breeding/add               → Add breeding record
// PUT   /api/breeding/:recordId/delivery → Update delivery outcome
// POST  /api/breeding/milk              → Log daily milk yield
// GET   /api/breeding/:animalId         → Get breeding history

router.post('/add', addBreedingRecord);
router.post('/milk', logMilkYield);
router.put('/:recordId/delivery', updateDelivery);
router.get('/:animalId', getBreedingHistory);

module.exports = router;
