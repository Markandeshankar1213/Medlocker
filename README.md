# MedLocker

MedLocker is a full-stack digital prescription and patient health records management platform with role-based access control, tamper-evident hash-chained prescriptions, AI medical summaries, QR-based patient lookup, and Hardhat blockchain verification.

## Key Features
- **Role-Based Dashboards**: Separate workflows for **Patient**, **Doctor**, **Pharmacy**, and **Admin** (`JWT` authentication).
- **Tamper-Evident Prescriptions**: Hash-chained prescriptions (`previous_hash` -> `current_hash`) stored in MongoDB via PyMongo.
- **Blockchain Ledger**: Solidity smart contract (`PrescriptionLedger.sol`) using Hardhat for on-chain hash storage (with automatic `offchain` fallback).
- **AI Summaries**: Patient history summaries and admin disease analytics supporting Groq, Gemini, and OpenAI.
- **QR & Dispensing**: QR code patient lookup and pharmacy dispensing tracking with audit logs.

## Tech Stack
- **Backend**: Python 3.12, FastAPI, MongoDB, PyMongo, Web3.py
- **Frontend**: React, Vite, Tailwind CSS, Axios, Recharts, `qrcode.react`
- **Blockchain**: Solidity (`0.8.19`), Hardhat, Ethers.js

## How to Run (Windows)

### 1. Backend (FastAPI)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt groq web3 python-multipart
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```
*(Add `backend/.env` with `MONGODB_URI`, `MONGODB_DB_NAME`, `SECRET_KEY`, and your AI API key before running.)*

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
*(Add `frontend/.env` with `VITE_API_URL=http://localhost:8000`.)*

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


DEVELOPED by Umashanker Markande