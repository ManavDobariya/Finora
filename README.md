# Finora

A full-stack personal expense & money tracking platform built with **Node.js, Express, TypeScript, MongoDB/Mongoose** and **React, TypeScript, Vite, Tailwind CSS, GSAP, Framer Motion, Lenis**, featuring **Gemini RAG** personal finance coaching.

## Key Features

- **Integer-Paise Ledger**: All INR amounts are stored and calculated in integer paise (`Asia/Kolkata` timezone boundaries).
- **Wallets & Atomic Transfers**: Track Bank, Cash, UPI, Card, and Savings wallets; transfers never distort income/expense totals.
- **Security & Auth**: Normalized email auth, bcrypt password hashing, `HttpOnly` + `SameSite` cookies, double-submit CSRF protection, and refresh-token rotation with reuse detection.
- **Budgets, Bills, Subscriptions & Alerts**: Automatic 75% / 100% budget warnings and due-date reminders with idempotent event keys.
- **Receipt OCR, Bank CSV Import & QR Draft Parsing**: Human-in-the-loop draft review before posting transactions; spreadsheet formula-injection-safe CSV exports.
- **Gemini RAG Assistant**: Retrieves verified backend totals, active notifications, and money-problem solution playbooks, grounded via Zod validation.
- **6 Switchable Themes**: Velvet Midnight, Pure Noir (Black), Pure Alabaster (White), Cozy Mocha, Matcha & Cream, and Soft Mist.

## Local Setup (Windows PowerShell)

```powershell
# 1. Configure backend environment
cd backend
copy .env.example .env
# Add your GEMINI_API_KEY and secrets to backend/.env
npm install
npm run build
npm run seed
npm run start

# 2. Start frontend (new terminal)
cd frontend
npm install
npm run dev
```
