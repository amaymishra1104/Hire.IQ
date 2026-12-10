# Render Backend Deployment Guide

Deploy the Express API (`server/`) on Render so your Vercel frontend (`client/`) can call it in production.

```
Vercel (Next.js client)  →  Render (Express API)  →  Groq API + MongoDB Atlas
```

---

## Part 1 — MongoDB Atlas

1. Sign in at [cloud.mongodb.com](https://cloud.mongodb.com) and create a free **M0** cluster.
2. Create a database user and save the password.
3. Under **Network Access**, allow access from Render (`0.0.0.0/0`).
4. Copy the connection string and append your database name (e.g. `hireiq`) as `MONGO_URI`.

---

## Part 2 — Deploy on Render

1. Go to [dashboard.render.com](https://dashboard.render.com) → **New +** → **Web Service** (or Blueprint using `render.yaml`).
2. Configure:

   | Setting | Value |
   |---------|--------|
   | **Root Directory** | `server` |
   | **Runtime** | Node |
   | **Build Command** | `npm install` |
   | **Start Command** | `npm start` |
   | **Health Check Path** | `/health` |

3. Set **Environment Variables** in Render:

   | Key | Value |
   |-----|--------|
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | Your MongoDB Atlas connection string |
   | `GROQ_API_KEY` | Your Groq API key |
   | `GROQ_MODEL` | Optional; defaults to `openai/gpt-oss-20b` |
   | `CLERK_PUBLISHABLE_KEY` | Your Clerk publishable key (`pk_...`) |
   | `CLERK_SECRET_KEY` | Your Clerk secret key (`sk_...`) |
   | `CLIENT_ORIGIN` | Your Vercel frontend origin (comma-separated if multiple, e.g. `https://hire-iq-opal.vercel.app`) |

4. Deploy and verify `GET https://YOUR-SERVICE.onrender.com/health` returns `{"ok":true,"status":"ok","environment":"production"}`.

---

## Part 3 — Connect Vercel to Render

1. In your Vercel project → **Settings** → **Environment Variables**:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `NEXT_PUBLIC_API_URL` = `https://YOUR-SERVICE.onrender.com`
2. Redeploy the frontend.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Startup fails immediately | Check Render logs for missing `GROQ_API_KEY`, `CLERK_SECRET_KEY`, or `CLERK_PUBLISHABLE_KEY` |
| MongoDB connection error | Verify `MONGO_URI` password, database name, and Atlas IP allowlist (`0.0.0.0/0`) |
| CORS error in browser | Ensure `CLIENT_ORIGIN` on Render matches the exact Vercel origin (no trailing slash) |
| `401 Unauthorized` | Ensure `CLERK_SECRET_KEY` and `CLERK_PUBLISHABLE_KEY` on Render belong to the same Clerk application as Vercel |
| Slow first request | Render free tier sleeps when idle — wait 30–60s for cold start |
