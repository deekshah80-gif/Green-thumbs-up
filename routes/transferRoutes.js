// routes/transferRoutes.js
const express = require('express');
const router = express.Router();
const { initiateTransfer, completeTransfer, getTransferHistory } = require('../controllers/transferController');

// POST  /api/transfer/initiate       → Seller starts transfer
// POST  /api/transfer/complete       → Buyer accepts ownership
// GET   /api/transfer/:animalId      → Get transfer history

router.post('/initiate', initiateTransfer);
router.post('/complete', completeTransfer);
router.get('/:animalId', getTransferHistory);

module.exports = router;
