# Melde's Experiment 3D Lab

This project is split cleanly into **`frontend/`** (for **Vercel**) and **`backend/`** (for **Render**), while still running together inside this workspace preview.

## Folder Structure

```text
frontend/        React + Vite + Three.js 3D simulation (deploy to Vercel)
backend/         Express + TypeScript physics & resonance API with CORS (deploy to Render)
render.yaml      Render Blueprint configuration pointing to backend/
server.ts        Local full-stack wrapper for the workspace preview (port 3000)
```

## 1. Deploy Backend to Render

1. Push this repository to GitHub.
2. On [Render](https://render.com/), create a **New Web Service** (or click **Blueprints** to use `render.yaml`).
3. Use these settings:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Add environment variables in Render:
   - `NODE_ENV` = `production`
   - `FRONTEND_URL` = your deployed Vercel URL (for example `https://melde-lab.vercel.app`, **no trailing slash**)
   - `ALLOWED_ORIGINS` = comma-separated origins (for example `https://melde-lab.vercel.app,https://melde-lab-*.vercel.app` to allow your Vercel preview URLs safely)
5. Copy the live Render URL (for example `https://melde-experiment-backend.onrender.com`).

## 2. Deploy Frontend to Vercel

1. On [Vercel](https://vercel.com/), click **Add New → Project** and select the same GitHub repository.
2. Set **Root Directory** to `frontend` (Vercel automatically reads `frontend/vercel.json`).
3. Add the environment variable:
   - `VITE_API_URL` = your live Render URL (for example `https://melde-experiment-backend.onrender.com`, **no trailing slash**)
4. Deploy. Once Vercel gives you the production URL, paste it into Render's `FRONTEND_URL` / `ALLOWED_ORIGINS` and trigger a quick redeploy on Render if you changed it after the first deploy.

## API Endpoints

- `GET /api/health` — service health check
- `GET /api/config` — experiment aim, variable fork frequency bounds (`30–180 Hz`, default `60 Hz`), loop bounds (`1–10`), parameter limits, and thread materials
- `POST /api/calculate` — validates parameters and returns standing-wave metrics and slotted weight discs
- `POST /api/auto-tune` — computes the resonant length, hanging mass, and (if needed) fork frequency for the nearest or target loop count (`1–10`)

## Local Development (Two Terminals)

Terminal 1 (Backend on port `4000`):
```bash
cd backend && npm install && npm run dev
```

Terminal 2 (Frontend on port `5173`, proxying `/api` to port `4000`):
```bash
cd frontend && npm install && npm run dev
```
