// ─────────────────────────────────────────────
// JEEVA RECORD — Firestore Database Schema
// ─────────────────────────────────────────────

/*
COLLECTION: farmers
  Document ID: Firebase Auth UID
  Fields:
    - name: string
    - phone: string
    - village: string
    - district: string
    - animalIds: string[]
    - createdAt: string

COLLECTION: animals
  Document ID: auto
  Fields:
    - jeevaId: string          (JV-2026-XXXXX)
    - species: string          (Cattle | Sheep | Goat | Buffalo)
    - breed: string            (HF | Jersey | Gir | etc.)
    - dob: string | null
    - gender: string           (Male | Female)
    - color: string
    - markings: string
    - photoUrls: string[]      (3 photos from Firebase Storage)
    - farmerId: string         (current owner UID)
    - ownerHistory: string[]   (all previous owner UIDs)
    - qrUrl: string            (public URL that QR links to)
    - qrBase64: string         (QR image)
    - status: string           (Active | Sold | Deceased)
    - hash: string             (tamper-proof hash)
    - prevHash: string
    - timestamp: string
    - createdAt: string

COLLECTION: health_records
  Document ID: auto
  Fields:
    - jeevaId: string
    - type: string             (Vaccination | Treatment | Checkup | Deworming)
    - name: string             (FMD Vaccine | Antibiotic | etc.)
    - dose: string
    - notes: string
    - nextDueDate: string | null
    - loggedBy: string         (farmer UID)
    - vetId: string | null
    - isVetVerified: boolean
    - vetName: string | null
    - verifiedAt: string | null
    - hash: string
    - prevHash: string
    - timestamp: string

COLLECTION: breeding_records
  Document ID: auto
  Fields:
    - jeevaId: string
    - stage: string            (Mating | Pregnant | Delivered)
    - matingDate: string
    - matingType: string       (Natural | AI)
    - partnerId: string | null
    - expectedDelivery: string
    - actualDelivery: string | null
    - offspringCount: number | null
    - offspringGender: string[]
    - complications: string
    - notes: string
    - loggedBy: string
    - hash: string
    - prevHash: string
    - timestamp: string

COLLECTION: milk_yield
  Document ID: auto
  Fields:
    - jeevaId: string
    - date: string
    - morningLiters: number
    - eveningLiters: number
    - totalLiters: number
    - loggedBy: string
    - createdAt: string

COLLECTION: transfer_requests
  Document ID: auto
  Fields:
    - jeevaId: string
    - sellerId: string
    - buyerPhone: string
    - transferPin: string      (6-digit PIN, expires in 30 min)
    - expiresAt: string
    - status: string           (Pending | Completed | Expired | Rejected)
    - buyerId: string | null
    - createdAt: string

COLLECTION: transfers
  Document ID: auto
  Fields:
    - jeevaId: string
    - previousOwner: string
    - newOwner: string
    - transferType: string     (Sale | Gift | Inheritance)
    - transferDate: string
    - hash: string             (tamper-proof)
    - prevHash: string
    - timestamp: string

COLLECTION: reminders
  Document ID: auto
  Fields:
    - jeevaId: string
    - farmerId: string
    - type: string             (Vaccination | Deworming | Delivery | Checkup)
    - name: string
    - dueDate: string
    - sent: boolean
    - createdAt: string

COLLECTION: vets
  Document ID: Firebase Auth UID
  Fields:
    - name: string
    - phone: string
    - licenseNumber: string
    - district: string
    - verified: boolean        (set by admin)
    - createdAt: string
*/
