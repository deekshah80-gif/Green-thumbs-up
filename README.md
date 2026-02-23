# 🐄 JEEVA RECORD — Backend Setup Guide

## Project Structure
```
jeeva-record-backend/
├── server.js                  ← Main entry point
├── package.json
├── .env.example               ← Copy to .env and fill values
├── config/
│   └── firebase.js            ← Firebase connection
├── controllers/
│   ├── animalController.js    ← Feature 1: Registration + QR
│   ├── healthController.js    ← Feature 2: Vaccination & Health
│   ├── breedingController.js  ← Feature 3: Breeding & Pregnancy
│   └── transferController.js  ← Feature 4: Ownership Transfer
├── routes/
│   ├── animalRoutes.js
│   ├── healthRoutes.js
│   ├── breedingRoutes.js
│   └── transferRoutes.js
└── utils/
    ├── hashChain.js           ← Tamper-proof record hashing
    ├── qrGenerator.js         ← QR code generation
    └── jeevaId.js             ← Unique Jeeva ID generator
```

---

## ⚙️ Setup Steps

### Step 1 — Install Node.js
Download from: https://nodejs.org (version 18 or above)

### Step 2 — Create Firebase Project
1. Go to https://console.firebase.google.com
2. Click "Add Project" → Name it **jeeva-record**
3. Enable **Firestore Database** (start in test mode)
4. Enable **Storage** (for animal photos)
5. Go to **Project Settings → Service Accounts**
6. Click **"Generate New Private Key"** → download the JSON file
7. Copy values into your `.env` file

### Step 3 — Configure Environment
```bash
cp .env.example .env
# Now open .env and fill in your Firebase values
```

### Step 4 — Install & Run
```bash
npm install
npm run dev
```

Server runs at: **http://localhost:3000**

---

## 📡 API Endpoints

### 🐄 Animal Registration
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/animals/register` | Register new animal + generate QR |
| GET | `/api/animals/:jeevaId/passport` | Get full health passport |
| GET | `/api/animals/farmer/:farmerId` | Get all farmer's animals |

### 💉 Health Records
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/health/add` | Add vaccination / treatment |
| GET | `/api/health/:animalId` | Get all health records |
| GET | `/api/health/reminders/:farmerId` | Get upcoming reminders |
| GET | `/api/health/verify/:recordId` | Verify record is untampered |

### 🤰 Breeding & Pregnancy
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/breeding/add` | Add breeding record |
| PUT | `/api/breeding/:recordId/delivery` | Update delivery outcome |
| POST | `/api/breeding/milk` | Log daily milk yield |
| GET | `/api/breeding/:animalId` | Get breeding history |

### 🤝 Ownership Transfer
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/transfer/initiate` | Seller starts transfer |
| POST | `/api/transfer/complete` | Buyer accepts ownership |
| GET | `/api/transfer/:animalId` | Get transfer history |

---

## 📱 Flutter Integration
Copy `api_service.dart` into your Flutter project at `lib/services/api_service.dart`

Add to your `pubspec.yaml`:
```yaml
dependencies:
  http: ^1.1.0
```

Usage in Flutter:
```dart
// Register animal
final result = await ApiService.registerAnimal(
  farmerId: 'farmer123',
  species: 'cattle',
  breed: 'HF',
  gender: 'female',
  photoUrls: ['url1', 'url2', 'url3'],
);

// Add vaccination
final health = await ApiService.addHealthRecord(
  animalId: 'JV-2026-00001',
  farmerId: 'farmer123',
  type: 'vaccination',
  description: 'FMD Vaccine',
  medicine: 'FMD-S19',
  nextDueDate: '2026-08-20',
);

// Initiate transfer (seller)
final transfer = await ApiService.initiateTransfer(
  animalId: 'JV-2026-00001',
  fromFarmerId: 'farmer123',
  salePrice: 45000,
);

// Complete transfer (buyer)
final done = await ApiService.completeTransfer(
  transferId: transfer['data']['transferId'],
  toFarmerId: 'farmer456',
);
```

---

## 🔒 Firestore Database Collections
```
farmers/          → Farmer profiles
animals/          → Animal records + Jeeva ID
health_records/   → Vaccination & treatment logs
breeding_records/ → Pregnancy & breeding data
milk_records/     → Daily milk yield logs
ownership_transfers/ → Transfer history
reminders/        → Upcoming health alerts
counters/         → Auto-increment for Jeeva IDs
```
