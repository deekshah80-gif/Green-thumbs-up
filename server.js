// server.js
// JEEVA RECORD — Main Backend Server
// ─────────────────────────────────────────
// Run: npm install && npm run dev

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { initFirebase } = require('./config/firebase');

// Import routes
const animalRoutes = require('./routes/animalRoutes');
const healthRoutes = require('./routes/healthRoutes');
const breedingRoutes = require('./routes/breedingRoutes');
const transferRoutes = require('./routes/transferRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));  // 10mb for base64 photos
app.use(express.urlencoded({ extended: true }));

// ─── Initialize Firebase ─────────────────
initFirebase();

// ─── Routes ──────────────────────────────
app.use('/api/animals', animalRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/breeding', breedingRoutes);
app.use('/api/transfer', transferRoutes);

// ─── Health Check ─────────────────────────
app.get('/', (req, res) => {
  res.json({
    app: '🐄 Jeeva Record API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      animals: '/api/animals',
      health: '/api/health',
      breeding: '/api/breeding',
      transfer: '/api/transfer',
    },
  });
});

// ─── Animal Passport Page (QR Scan Lands Here) ───
// When someone scans QR code, they see full health passport
app.get('/animal/:jeevaId/passport', async (req, res) => {
  const { jeevaId } = req.params;
  res.json({
    message: `Jeeva Health Passport for ${jeevaId}`,
    fullData: `Call GET /api/animals/${jeevaId}/passport for full data`,
  });
});

// ─── Error Handler ────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// ─── Start Server ─────────────────────────
app.listen(PORT, () => {
  console.log(`
  🌿 ─────────────────────────────────────
     JEEVA RECORD Backend Running
     Port: ${PORT}
     URL: http://localhost:${PORT}
  🌿 ─────────────────────────────────────
  `);
});
