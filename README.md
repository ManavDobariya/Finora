<h1 align="center">💰 Finora — Your Money. Your Momentum.</h1>

<p align="center">
  <strong>An intelligent personal finance platform to manage, track, and understand your money — all in one place.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active%20Development-orange?style=for-the-badge" alt="Project Status" />
  <img src="https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/Backend-Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Database-MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/AI-Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini AI" />
</p>

---

## 📖 About Finora

**Finora** is an AI-powered personal finance management platform designed to make managing money smarter, simpler, and more organized.

It brings your entire financial life together in one unified dashboard, helping you manage cash, bank accounts, UPI wallets, cards, and savings reserves without switching between multiple applications.

Whether you want to track daily expenses, control your budget, monitor savings, or understand your spending habits, Finora gives you the tools and insights to take control of your financial journey.

> **Our goal is simple:** Make personal finance management effortless, intelligent, and accessible.

---

## ✨ Key Features

- **💳 Unified Financial Management**
  - Manage cash, bank accounts, UPI wallets, cards, and savings reserves.
  - View your financial overview from a single unified dashboard.
  - Monitor integer-paise balances and manage multiple wallets with reconciliation.
- **📊 Transaction Management**
  - Record income, expenses, and wallet-to-wallet transfers (transfers never distort income/expense totals).
  - Categorize transactions for better organization and audit voiding.
  - Maintain a detailed, searchable, server-paginated transaction history.
- **🎯 Budget & Savings Goals**
  - Create personalized weekly, monthly, quarterly, or yearly budgets.
  - Monitor spending against budget limits with automated 75% and 100% threshold alerts.
  - Set savings targets and track progress in real time.
- **🔔 Subscription & Bill Tracking**
  - Track recurring subscriptions and upcoming payments.
  - Monitor bill due dates and overdue alerts in the Notification Center.
- **📈 Smart Analytics & Insights**
  - Visualize income and expenses through interactive Recharts visualizations.
  - Understand spending patterns, category shares, and cash-flow trends.
  - Export formula-injection-safe CSV reports.
- **📷 QR & Receipt Scanning**
  - Parse allowlisted UPI QR payment URIs into editable transaction drafts.
  - Extract transaction details using receipt OCR with human review before posting.
  - Import bank CSV statements with column mapping and duplicate fingerprinting.
- **🤖 AI Financial Assistant (Gemini RAG)**
  - Get intelligent financial insights powered by Google Gemini.
  - Retrieve verified INR totals, active notifications, and personalized money-problem solutions via Retrieval-Augmented Generation (RAG).
- **🎨 6 Switchable Cozy Themes**
  - Includes **Velvet Midnight**, **Pure Noir (Black)**, **Pure Alabaster (White)**, **Cozy Mocha**, **Matcha & Cream**, and **Soft Mist (Day)**.
- **🔐 Security & Privacy**
  - Secure user authentication with `HttpOnly` + `SameSite` cookies, refresh token rotation with reuse detection, and double-submit CSRF protection.
  - Password hashing with bcrypt, Zod request validation, and strict `userId`-scoped data isolation.

---

## 🛠️ Tech Stack

| Category | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite |
| **Styling** | Tailwind CSS v4 (6 Semantic Themes) |
| **Backend** | Node.js, Express, TypeScript |
| **Database** | MongoDB, Mongoose |
| **Authentication & Security** | JWT, bcrypt, HttpOnly Cookies, CSRF Protection, Zod |
| **AI Integration** | Google Gemini API (`@google/genai`) |
| **AI Architecture** | RAG (Retrieval-Augmented Generation) |
| **Animations** | GSAP, Framer Motion, Lenis |
| **Data Visualization** | Recharts |
| **Version Control** | Git, GitHub |

---

## 🏗️ Project Architecture

Finora follows a modular client-server architecture:

```text
Finora/
├── frontend/                   # React + TypeScript + Vite frontend
│   ├── public/
│   └── src/
│       ├── app/                # Router & root layout
│       ├── components/         # Brand mark, AppShell, ThemeSwitcher, UI primitives
│       ├── features/           # Dashboard, Transactions, Wallets, Budgets, Reports, Receipts, Imports, QR, AI Assistant, Settings
│       ├── lib/                # API client, INR currency & IST date utilities, motion helpers
│       ├── providers/          # AuthProvider, QueryProvider, ThemeProvider
│       ├── styles/             # Tailwind CSS v4 & 6 theme token definitions
│       └── types/              # Domain TypeScript interfaces
├── backend/                    # Node.js + Express + TypeScript backend
│   └── src/
│       ├── config/             # Environment validation & MongoDB connection
│       ├── docs/               # OpenAPI 3.1 specification
│       ├── middleware/         # Auth, CSRF, rate limits, Zod validation, error redaction
│       ├── models/             # Mongoose schemas & indexes
│       ├── modules/            # Auth, Users, Wallets, Categories, Transactions, Transfers, Budgets, Planning, Receipts, Imports, QR, Analytics, Notifications, Reports, AI RAG
│       ├── scripts/            # Database seed script
│       ├── services/           # Audit logging, background jobs, seed service
│       └── utils/              # Integer paise helpers, crypto, IST dates, logger
├── docs/
│   └── images/                 # Application preview screenshots
├── README.md
└── .gitignore
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v20+)
- [MongoDB](https://www.mongodb.com/)
- [Git](https://git-scm.com/)
- `npm`

### 1. Clone the Repository

```bash
git clone https://github.com/ManavDobariya/Finora.git
cd Finora
```

### 2. Install Dependencies

For the backend:

```bash
cd backend
npm install
```

For the frontend:

```bash
cd ../frontend
npm install
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` directory (you can copy `backend/.env.example`):

```env
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/finora
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Important:** Never commit your `.env` file or expose API keys and secrets publicly.

### 4. Run the Application

Start the backend (and optionally seed demo data):

```bash
cd backend
npm run seed
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

Open your browser and visit `http://localhost:5173` (Demo account: `demo@finora.app` / `FinoraDemo123`).

---

## 📸 Application Preview

Explore the Finora interface — a modern, cozy financial dashboard designed to give you complete clarity over your money.

### 🏠 Dashboard

Get a complete overview of your financial activity, including tracked balances, income, expenses, cash flow, and spending categories.

<p align="center">
  <img src="docs/images/dashboard.jpg" alt="Finora Dashboard" width="100%" />
</p>

### 📊 Financial Reports

Understand where your money goes with interactive financial reports, category-wise spending breakdowns, and income vs. expense visualizations.

<p align="center">
  <img src="docs/images/reports.jpg" alt="Finora Financial Reports" width="100%" />
</p>

### 🤖 FINORA AI RAG Assistant

Ask natural-language questions about your spending, active notifications, and budget health to receive grounded INR facts and actionable money solutions.

<p align="center">
  <img src="docs/images/ai-rag.png" alt="Finora AI RAG Assistant" width="100%" />
</p>

---

## 🗺️ Development Roadmap

- [x] Modern, cozy, and responsive dashboard with 6 themes
- [x] User authentication, session rotation, and authorization
- [x] Multiple wallet and account management
- [x] Income, expense, and atomic transfer tracking
- [x] Budget management, bill reminders, subscriptions, and savings goals
- [x] Interactive financial analytics & formula-safe CSV exports
- [x] QR-based draft parsing & CSV statement import preview
- [x] Receipt scanning and OCR review workflow
- [x] Gemini-powered AI financial assistant with RAG retrieval
- [x] Mobile-friendly floating navigation experience

---

## 🎨 Design Philosophy

- **Cozy & Smooth:** Clean squircle surfaces without unnecessary clutter.
- **Data-Driven:** Financial information presented through clear visualizations and tabular numerals.
- **Responsive:** Designed for desktop, tablet, and mobile devices.
- **Smooth Interactions:** Thoughtful GSAP, Framer Motion, and Lenis transitions.
- **User-Centric:** Making complex financial information easy to understand.

---

## 🔮 Future Vision

- Intelligent spending predictions and anomaly forecasting.
- Personalized automated financial recommendations.
- Deeper semantic RAG over user notes and historical receipts.
- Dedicated mobile companion application.

---

## 🤝 Contributing

Contributions, suggestions, and ideas are welcome!

1. Fork this repository.
2. Create a new feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes (`git commit -m "Add your feature"`).
4. Push your branch (`git push origin feature/your-feature`).
5. Open a Pull Request.

---

## 👨‍💻 Developer

**Manav Dobariya**  
GitHub: [@ManavDobariya](https://github.com/ManavDobariya)

---

## 📄 License

This project is currently under active development. Licensing details will be added later.

<p align="center">
  <strong>Finora — Your Money. Your Momentum.</strong><br />
  <sub>Take control of your finances. Make smarter decisions. Build a better financial future.</sub>
</p>
