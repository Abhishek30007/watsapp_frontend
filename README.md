# CelebrateMate — Frontend

A React + Vite frontend for **CelebrateMate**, a scheduled **WhatsApp** wish and event reminder app with AI-generated wishes.

## Features
- Schedule and manage WhatsApp wishes (Twilio primary, Wappfly fallback)
- AI-generated wishes with relationship, tone, and language selectors (8 languages)
- CSV bulk contact import with drag-and-drop
- Delivery log with Twilio status sync and safe retry support
- Real-time backend API and Redis/BullMQ queue health status

## Tech Stack
- React 19 + Vite 8
- Axios, papaparse, lucide-react

## Setup

### 1. Clone and install
```bash
git clone https://github.com/Abhishek30007/watsapp_frontend.git
cd watsapp_frontend
npm install
```

### 2. Make sure the backend is running
- Local development: `http://localhost:5000` (plus Redis and `worker.js` for scheduled queues)
- Production: `https://watsapp-backend-td8c.onrender.com`

### 3. Start the dev server
```bash
npm run dev
```

Frontend runs on `http://localhost:3000/` locally (deployed at `https://social-frontend-git-main-abhishek30007s-projects.vercel.app/`).

## Environment
API routing is configured in `src/config.js`:
- On `localhost` / `127.0.0.1`, `API_BASE` automatically uses `http://localhost:5000/api`.
- Otherwise, it reads `VITE_API_BASE` and defaults to `https://watsapp-backend-td8c.onrender.com/api`.

