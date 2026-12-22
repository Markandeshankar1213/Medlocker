# MedLocker

**MedLocker** is a full-stack, mobile-responsive digital prescription and health records platform connecting **Patients**, **Doctors**, **Pharmacies**, and **Administrators** with real-time updates, QR scanning, identity verification, AI health summaries, and built-in tamper-evident record protection.

## Live Demo
- **Frontend:** https://medlocker-lac.vercel.app
- **Health Check:** https://medlocker-smart.onrender.com/health

## Key Features

- **Role-Based Dashboards**: Dedicated workflows for **Patient**, **Doctor**, **Pharmacy**, and **Admin** with encrypted authentication and strict access controls. Admin self-registration is disabled (created via CLI script).
- **Google Sign-In with Smart Role Gate**: Existing users log in instantly; new users pick their role and complete verification before gaining clinical/dispensing access.
- **Doctor & Pharmacy Identity Verification**: Doctors and pharmacies must submit a license/certificate number and compressed certificate image during signup. Accounts remain pending until approved by an Admin (with live unlock & resubmission on rejection).
- **Real-Time Live Updates & Notifications**: Role- and user-scoped WebSocket updates push prescription creation, dispensing, and verification events without page refresh (using first-frame auth and excluding private diagnosis data from broadcast events).
- **Live Camera QR Scanner & Secure Tokens**: Payment-app-style QR scanner (`html5-qrcode`) with rear camera, torch toggle, and gallery upload fallback. Patients receive unique, unguessable `ml_...` QR tokens.
- **Allergy Conflict Warnings**: Live rule-based direct and cross-reactivity allergy checking highlights conflicting medicines on the Doctor Dashboard with a confirmation guard before saving.
- **Printable Digital Prescriptions (PDF)**: Patients can print or save any prescription as a clean, receipt-style PDF directly from the dashboard.
- **Tamper-Evident Record Verification**: Internal integrity checks verify prescription authenticity and sequence across Patient, Doctor, and Pharmacy dashboards (`Verify Records`) without exposing internal hashes or algorithms to users.
- **AI Health Summaries & Analytics**: Automated patient history summaries and Admin disease distribution charts with live insights.
- **Admin Audit Logs & Analytics**: Dedicated tabs for disease surveillance charts, verification review queue, and a filterable, searchable, live-updating system audit log.
- **Profile Settings & Avatars**: Unified Settings modal for editing profile info, changing passwords, and uploading compressed profile photos.
- **Installable PWA with Live Update Prompts**: Mobile-friendly installable app with a Service Worker and real-time in-app prompt whenever a new version is deployed.
- **Production Confidentiality Hardening**: Public API docs (`/docs`, `/redoc`, `/openapi.json`) are disabled by default in production, minimal `/health` output, sanitized error messages, and `SECRET_KEY` enforcement.

## Tech Stack

- **Backend**: Python 3.12, FastAPI, MongoDB (Atlas / local via PyMongo), Uvicorn, WebSockets, `python-jose`, `passlib`, `google-auth`, `httpx`
- **Frontend**: React 19, Vite, Tailwind CSS, Axios, Recharts, `lucide-react`, `qrcode.react`, `html5-qrcode`, `@react-oauth/google`
- **Optional Blockchain Module**: Solidity (`0.8.19`), Hardhat, Ethers.js (`blockchain/`)

## Project Structure

```text
Medlocker/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, scoped WebSocket, /health
│   │   ├── auth.py            # Auth, Google OAuth gate, profile, admin verifications
│   │   ├── patients.py        # Patient profiles, unguessable QR tokens, AI summary
│   │   ├── prescriptions.py   # Prescription creation & internal integrity verification
│   │   ├── dispense.py        # Atomic pharmacy dispensing
│   │   ├── analytics.py       # Admin disease stats, global insights, audit logs
│   │   ├── realtime.py        # Role/user-scoped WebSocket manager
│   │   ├── ai.py              # LLM summary helper (Gemini / Groq / OpenAI)
│   │   ├── blockchain.py      # Optional on-chain anchoring with off-chain fallback
│   │   ├── database.py        # MongoDB client & index setup
│   │   ├── models.py          # Collection name constants
│   │   ├── schemas.py         # Pydantic schemas
│   │   └── utils.py           # Internal integrity & QR token helpers
│   ├── create_admin.py        # CLI utility to create an admin account
│   └── requirements.txt
├── frontend/
│   ├── public/                # PWA manifest, icons, service worker
│   └── src/
│       ├── api/               # Axios client & API helpers
│       ├── components/        # Navbar, Settings, QR scanner/display, modals, admin panels
│       ├── hooks/             # useRealtimeUpdates WebSocket hook
│       ├── pages/             # Landing, Login, Register, PendingVerification & Dashboards
│       └── utils/             # Allergy check, image compression, print PDF receipt
└── blockchain/                # Optional Hardhat smart contract project
```

## Environment Variables

### Backend (`backend/.env`)
```env
MONGODB_URI=<your-mongodb-connection-string>
MONGODB_DB_NAME=medlocker
SECRET_KEY=<strong-random-secret>
CORS_ORIGINS=http://localhost:5173
GOOGLE_CLIENT_ID=<your-google-oauth-client-id>

# AI Provider (gemini | groq | openai)
LLM_PROVIDER=gemini
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-2.5-flash

# Optional
ENABLE_DOCS=false
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
```

## How to Run Locally (Windows)

### 1. Backend
```powershell
python -m venv venv
cd backend
..\venv\Scripts\python.exe -m pip install -r requirements.txt
..\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

To create an Admin account:
```powershell
cd backend
..\venv\Scripts\python.exe create_admin.py
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```

Build for production:
```powershell
cd frontend
npm run build
```

### 3. Blockchain *(Optional)*
```powershell
cd blockchain
npm install
npx hardhat node
```
In another terminal:
```powershell
cd blockchain
npm run deploy
```

## Deployment
- **Database:** MongoDB Atlas
- **Backend:** Render Web Service (Root Directory: `backend`, Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`)
- **Frontend:** Vercel (Root Directory: `frontend`, Framework Preset: `Vite`, SPA rewrite configured in `frontend/vercel.json`)

---

Developed by **Umashanker Markande**
