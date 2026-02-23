// routes/animalRoutes.js
const express = require('express');
const router = express.Router();
const { registerAnimal, getAnimalPassport, getFarmerAnimals } = require('../controllers/animalController');

// POST   /api/animals/register          → Register new animal
// GET    /api/animals/:jeevaId/passport  → Get full health passport (QR scan lands here)
// GET    /api/animals/farmer/:farmerId   → Get all animals of a farmer

router.post('/register', registerAnimal);
router.get('/farmer/:farmerId', getFarmerAnimals);
router.get('/:jeevaId/passport', getAnimalPassport);

module.exports = router;
