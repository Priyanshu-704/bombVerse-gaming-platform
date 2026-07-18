# Hidden Bomb – Live or Die 💣

A high-intensity, multiplayer grid-based game built on the **MERN Stack** (MongoDB, Express, React, Node.js) with Socket.io real-time battle arenas, JWT security profiles, platform economy, daily bonuses, and achievements.

---

## 🚀 Features

- **High Fidelity Animations**: Smooth Framer Motion flips, screen shake rumble effects, and dynamic particle canvas explosions on hit.
- **Audio Synthesizer Engine**: Synthesized game SFX (clicks, timer ticks, coin claims, victories, explosions) generated dynamically in-browser via **Web Audio API** (no assets to download).
- **Security-First Anti-Cheat**: Active multiplayer grid generation and bomb layouts are stored strictly on the server—clients receive only revealed state details.
- **Cosmetics Shop**: Unlock custom bomb skins, UI color themes (Volcanic, Matrix terminal), custom username text glow profiles, and profile badge avatars.
- **Real-Time Multiplayer Lobbies**: Share invite codes, spectate active duels, chat in matches, and request instant turn-based rematches.
- **Platform Moderation**: Admin Dashboard mapping economic coin counts, active user list status, wiping statistics, and toggling player bans.

---

## 🛠️ Tech Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS, Framer Motion, Axios, React Hot Toast, Lucide Icons.
- **Backend**: Node.js, Express, TypeScript, Socket.io, Mongoose (MongoDB), Bcrypt, Winston, Helmet, Rate Limiters.
- **Deployment**: Docker, Docker Compose, Nginx.

---

## 📦 Getting Started

### Prerequisites

Ensure you have Node.js (v18+) and npm installed. MongoDB is optional for local development (the server features fallback logic).

---

### Option A: Running Locally (Development Mode)

#### 1. Setup Backend Server
```bash
cd backend
npm install
npm run dev
```
*The backend connects to `mongodb://localhost:27017/bombverse` by default. If MongoDB is not running, the application will issue a console warning but continue to function gracefully.*

#### 2. Setup Frontend Client
```bash
cd ../frontend
npm install
npm run dev
```
*The React Vite client will launch on `http://localhost:3000` with hot-reloading.*

---

### Option B: Running with Docker Compose (Production Ready)

Launch the database, API server, and web client instantly:
```bash
docker-compose up --build
```
- **Web App URL**: `http://localhost` (Nginx maps port 80 and proxies api/sockets to backend).
- **Backend API URL**: `http://localhost:5000`
- **MongoDB URL**: `mongodb://localhost:27017`

---

## 🕹️ Gameplay Rules

1. **Mission Goal**: Clear all safe grid cells (represented by gems `💎`) before clicking on a hidden bomb `💥`.
2. **Scoring**: Revealing a safe tile awards **+10 points**. Higher difficulties feature multiple bombs and increase payouts:
   - **Easy**: 5x5 Grid (1 Bomb)
   - **Medium**: 7x7 Grid (3 Bombs)
   - **Hard**: 10x10 Grid (8 Bombs)
   - **Extreme**: 15x15 Grid (20 Bombs)
3. **Multiplayer Duel**: Turn-based grid selection. Clicking a bomb triggers immediate defeat and ends the match. Clearing all safe cells awards the victory to the player with the highest accumulated score.
