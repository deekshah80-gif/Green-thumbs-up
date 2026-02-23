// config/firebase.js
// Initialize Firebase Admin SDK

const admin = require('firebase-admin');
require('dotenv').config();

let db, storage;

const initFirebase = () => {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      }),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    });
  }
  db = admin.firestore();
  storage = admin.storage();
  console.log('✅ Firebase connected');
  return { db, storage };
};

const getDb = () => db;
const getStorage = () => storage;

module.exports = { initFirebase, getDb, getStorage };
