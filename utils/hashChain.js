// utils/hashChain.js
// Tamper-proof hash chaining for records
// Every record links to the previous one — fraud is mathematically detectable

const crypto = require('crypto');

// Generate SHA-256 hash of record data
const generateHash = (data) => {
  const str = JSON.stringify(data);
  return crypto.createHash('sha256').update(str).digest('hex');
};

// Create a new record hash that links to previous hash
const createRecordHash = (recordData, previousHash = '0000000000000000') => {
  const payload = {
    ...recordData,
    previousHash,
    timestamp: new Date().toISOString(),
  };
  const hash = generateHash(payload);
  return { hash, previousHash, timestamp: payload.timestamp };
};

// Verify record integrity — checks if hash matches data
const verifyRecordHash = (recordData, storedHash, previousHash) => {
  const payload = {
    ...recordData,
    previousHash,
    timestamp: recordData.timestamp,
  };
  const computedHash = generateHash(payload);
  return computedHash === storedHash;
};

module.exports = { generateHash, createRecordHash, verifyRecordHash };
