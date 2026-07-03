# HeimDall OSINT Platform

**HeimDall** is a professional, modern, and highly modular Open Source Intelligence (OSINT) web application.

## Features

- **Case Management System**: Organize investigations into cases with tags and descriptions (SQLite/SQLAlchemy).
- **Authentication & Security**: Role-based access control with JWT and BCrypt password hashing.
- **Bulk CSV Operations**: Upload a CSV to dynamically spawn and track massive parallel investigations.
- **Scheduled Watchlists**: Automatically scan targets on a recurring basis via background `APScheduler` tasks.
- **Autonomous Agent**: An iterative OSINT loop powered by Gemini 1.5 Pro Function Calling that dynamically pivots off discoveries.
- **Interactive Graph UI**: Automatically builds a visual mapping of correlated entities (IPs, emails, domains) using React Flow and `dagre` auto-layout.
- **Risk Scoring Engine**: A deterministic scoring system evaluates findings to assign a standardized 0-100 risk score and level.
- **Modular Pydantic Plugins**: 10+ OSINT scripts with strict schema validation including:
  - Certificate Transparency (`crt.sh`)
  - WHOIS & DNS Typosquatting (`dnstwist`)
  - Wayback Machine & URLScan
  - HIBP, Hunter, Shodan, VirusTotal, Telegram Tracking
- **Live WebSocket Streams**: Receive real-time scan updates and agent reasoning without polling.

## Setup Instructions

### 1. Prerequisites
- Python 3.11+
- Node.js 20+

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in any API keys you possess (HaveIBeenPwned, Hunter, Shodan, VirusTotal, Google CSE, etc.).
**Note:** HeimDall degrades gracefully. If an API key is missing, that specific module simply skips execution.

### 3. Install Dependencies (one-time)
```bash
# Root (installs the launcher)
npm install

# Frontend
cd frontend && npm install --legacy-peer-deps && cd ..

# Backend
cd backend
python -m venv venv
# Windows: venv\Scripts\activate  |  Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
cd ..
```

### 4. Start Everything (single command! 🚀)
From the project root (`omnitrace/`):
```bash
npm run dev
```
This launches **both** the backend (uvicorn on port 8000) and frontend (Next.js on port 3000) simultaneously with color-coded logs.

> **Tip:** You can also start them individually:
> - Backend only: `npm run dev:backend`
> - Frontend only: `npm run dev:frontend`

### 5. Access
Open your browser to `http://localhost:3000`

---
*Disclaimer: For authorized legal and ethical OSINT investigations only.*
