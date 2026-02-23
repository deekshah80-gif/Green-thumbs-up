// utils/jeevaId.js
// Generates unique Jeeva ID for each animal
// Format: JV-2026-XXXXX (e.g. JV-2026-00142)

const { getDb } = require('../config/firebase');

const generateJeevaId = async () => {
  const year = new Date().getFullYear();
  const db = getDb();

  // Get current count from counter document
  const counterRef = db.collection('counters').doc('animals');
  const counterSnap = await counterRef.get();
  let count = 1;

  if (counterSnap.exists) {
    count = counterSnap.data().count + 1;
  }

  // Update counter atomically
  await counterRef.set({ count }, { merge: true });

  // Format: JV-2026-00142
  const paddedCount = String(count).padStart(5, '0');
  return `JV-${year}-${paddedCount}`;
};

module.exports = { generateJeevaId };
