// utils/qrGenerator.js
// Generates QR codes for each animal's health passport

const QRCode = require('qrcode');

// Generate QR code as base64 image string
const generateQRCode = async (animalId) => {
  const url = `${process.env.QR_BASE_URL}/${animalId}/passport`;
  const qrDataUrl = await QRCode.toDataURL(url, {
    errorCorrectionLevel: 'H',
    margin: 2,
    color: { dark: '#1B3A1F', light: '#FFFFFF' },
    width: 400,
  });
  return { qrDataUrl, url };
};

// Generate QR code as SVG string (for embedding in HTML)
const generateQRCodeSVG = async (animalId) => {
  const url = `${process.env.QR_BASE_URL}/${animalId}/passport`;
  const svg = await QRCode.toString(url, { type: 'svg' });
  return { svg, url };
};

module.exports = { generateQRCode, generateQRCodeSVG };
