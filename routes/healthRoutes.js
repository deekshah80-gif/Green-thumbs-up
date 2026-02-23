// routes/healthRoutes.js
const express = require('express');
const router = express.Router();
const { addHealthRecord, getHealthRecords, getReminders, verifyRecord } = require('../controllers/healthController');

// POST  /api/health/add                    → Add vaccination / treatment
// GET   /api/health/:animalId              → Get all health records
// GET   /api/health/reminders/:farmerId    → Get upcoming reminders
// GET   /api/health/verify/:recordId       → Verify tamper-proof record

router.post('/add', addHealthRecord);
router.get('/reminders/:farmerId', getReminders);
router.get('/verify/:recordId', verifyRecord);
router.get('/:animalId', getHealthRecords);

module.exports = router;
