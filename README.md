# BriefReady

**BriefReady** is an AI-powered project requirement clarification website for freelancers and small teams. It takes a raw, incomplete client message and classifies information into **Confirmed**, **Unclear**, and **Missing**—with supporting evidence from the original text—to produce a structured brief, confirmed deliverables checklist, unresolved decisions, and prioritised clarification questions.

> **Current Stage:** Stage 1 — Project Initialisation (structure, dependencies, and basic frontend/backend connection). AI integration has **not** been implemented yet.

---

## Project Structure

```text
BriefReady/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Page-level views
│   │   ├── services/        # API communication helpers
│   │   ├── App.jsx          # Root component
│   │   ├── index.css        # Tailwind CSS entry point
│   │   └── main.jsx         # React entry point
│   ├── .env.example         # Example frontend environment variables
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── server/                  # Node.js + Express backend
│   ├── controllers/         # Request/response handling logic
│   ├── routes/              # Express API route definitions
│   ├── services/            # AI & external service integrations (placeholder for now)
│   ├── validators/          # Input validation middleware
│   ├── .env.example         # Example backend environment variables (copy to .env)
│   ├── package.json
│   └── server.js            # Express app entry point
│
├── .gitignore
└── README.md
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- `npm` (comes with Node.js)

---

## How to Run the Project

You will run the **backend** and **frontend** in **two separate terminals**.

### 1. Start the Backend (`server/`)

Open a terminal and run:

```bash
cd server
npm install
copy .env.example .env
npm run dev
```

*(On macOS/Linux, use `cp .env.example .env` instead of `copy .env.example .env`.)*

The backend server will start at: `http://localhost:5000`

You can test it by visiting: `http://localhost:5000/api/health`

### 2. Start the Frontend (`client/`)

Open a second terminal and run:

```bash
cd client
npm install
copy .env.example .env
npm run dev
```

*(On macOS/Linux, use `cp .env.example .env` instead of `copy .env.example .env`.)*

The frontend app will start at: `http://localhost:5173`

Open that URL in your browser to see the BriefReady starter page and confirm the frontend can reach the backend health endpoint.

---

## Available API Endpoints (Stage 1)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Checks if the Express backend is running. |
| `POST` | `/api/analyze` | Validates input and returns `501 Not Implemented` until AI integration is added in Stage 2. |

---

## Important Security Note

Never put API keys or secrets inside the `client/` directory. All LLM API keys will stay strictly inside `server/.env`, which is ignored by Git via `.gitignore`.
