# Hire.IQ — AI Interview Copilot

> **Live Demo:** [hire-iq-opal.vercel.app](https://hire-iq-opal.vercel.app/)

Hire.IQ is a full-stack AI technical and behavioral interview simulator built with Next.js, Express, MongoDB, Clerk, and Groq (`openai/gpt-oss-20b` via `groq-sdk`). Authenticated candidates can configure target roles, company styles, interviewer personas, and optional client-parsed resume context, then complete 5-question adaptive interviews with Server-Sent Events (SSE) streaming, rubric-based `0–10` answer evaluation, a Monaco code workspace executed via Piston, and optional voice input/output via Deepgram and ElevenLabs or Web Speech API.

---

## Tech Stack

| Layer | Technology (from `package.json`) |
|---|---|
| Frontend | Next.js `16.2.1` (App Router), React `19.2.4`, Framer Motion `12.38.0`, Recharts `3.9.0`, jsPDF `4.2.1` |
| Frontend Auth | Clerk (`@clerk/nextjs` `^7.0.7`) |
| Code Editor & Runner | Monaco Editor (`@monaco-editor/react` `^4.7.0`) + Piston API (`emkc.org`) |
| Voice Input / Output | Deepgram WebSocket STT (`nova-2`, optional browser session key) + ElevenLabs TTS (`eleven_multilingual_v2`, optional browser session key) / Browser `speechSynthesis` fallback |
| Backend | Node.js (`26.x`), Express `^5.2.1`, `express-rate-limit` `^8.7.5`, `cors` `^2.8.6` |
| Backend Auth | Clerk (`@clerk/express` `^2.1.106`) |
| LLM Engine | Groq (`groq-sdk` `^1.6.0`, default model `openai/gpt-oss-20b`, configurable via `GROQ_MODEL`) |
| Database | MongoDB via Mongoose `^9.3.3` |
| Deployment | Vercel (`client`) + Render (`server`) + MongoDB Atlas |

---

## Architecture

```mermaid
flowchart LR
    Browser["Next.js Client (Vercel)<br/>Clerk Session + Monaco + Voice"]
    Express["Express API (Render)<br/>CORS + clerkMiddleware + Rate Limiter"]
    Clerk["Clerk Auth<br/>JWT Verification"]
    Groq["Groq API<br/>openai/gpt-oss-20b"]
    Mongo["MongoDB Atlas<br/>Sessions & Roadmaps"]

    Browser -->|"Authorization: Bearer &lt;token&gt;<br/>HTTP + SSE (POST)"| Express
    Express -->|"Verify session token<br/>derive req.auth.userId"| Clerk
    Express -->|"Stream & JSON completions"| Groq
    Express -->|"Scoped by verified userId"| Mongo
```

---

## Interview Pipeline & Streaming Endpoints

Sessions run up to `5` questions (`MAX_QUESTIONS = 5`) across `Technical`, `HR & Culture`, `System Design`, and `Coding Round` modes.

| Endpoint | Transport | Purpose |
|---|---|---|
| `POST /interview/stream-start` | SSE (`text/event-stream`) | Creates a session owned by the verified user and streams the opening question chunks (`session`, `chunk`, `done`, `error` events). |
| `POST /interview/evaluate` | JSON | Evaluates an answer on the `0–10` rubric, stores the turn in `session.history`, updates `currentDifficulty` (`Easy` / `Medium` / `Hard`), and marks the session `completed` at 5 answers. |
| `POST /interview/stream-next` | SSE (`text/event-stream`) | Streams the adaptive follow-up question (or next coding problem) calibrated to the previous evaluation score and `nextDifficulty`, then updates `currentQuestion`. |
| `POST /interview/answer` | JSON | Combined evaluation + non-streaming follow-up endpoint; the client uses this for evaluation persistence alongside `/interview/stream-next` for streaming the follow-up prompt. |

Additional authenticated endpoints:
- `GET /interview/session/:id` and `DELETE /interview/session/:id` — fetch or delete a session owned by the caller
- `GET /interview/user/:clerkId` — fetch all sessions for the authenticated user
- `GET /mentor/:clerkId` and `POST /mentor/generate` — aggregate user stats and generate/cache a 4-week study roadmap
- `POST /coach/analyze/:clerkId` — synthesize recurring weaknesses into a targeted drill plan
- `POST /resume/parse` — extract structured context from an uploaded PDF in memory (`multer` + `pdf-parse`, no disk/DB file storage)
- `GET /health` — unauthenticated health check

---

## Scoring & Evaluation Reliability

Answers are evaluated by the Groq LLM against an explicit `0–10` rubric in `server/ai/evaluate.js`:

- **0–2:** Missing, off-topic, or fundamentally incorrect
- **3–4:** Surface-level or fragmented; misses core concepts or has major bugs
- **5–6:** Partially correct; covers basics but lacks depth, clarity, or edge cases
- **7–8:** Genuinely good; accurate, well-structured, solid trade-off/complexity awareness (`7` means genuinely good, not just adequate)
- **9–10:** Exceptional; thorough, precise, insightful, handles edge cases cleanly

**Validation & parse-failure handling:**
- Parsed `score` must be a finite number and is clamped to `0–10`.
- Required fields (`correctness`, `clarity`, `confidence`, `suggestions`, `ideal_answer`, `detected_strengths`, `detected_weaknesses`, and `suggested_next_difficulty` in `Easy | Medium | Hard`) are validated before saving.
- On JSON parse or schema validation failure, `evaluateAnswer` retries **once**. If the retry also fails, it returns `{ unavailable: true, score: null }` instead of storing a fallback numeric score.
- Unavailable evaluations render as `"Evaluation unavailable"` in the live chat, session scorecard, and profile transcript, and are excluded from session averages, mentor stats, and charts.

---

## Environment Variables

### Server (`server/.env`)

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes | Groq API key; server fails fast at startup if missing |
| `GROQ_MODEL` | No | Groq model ID (defaults to `openai/gpt-oss-20b`) |
| `CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key for `@clerk/express` |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key for JWT verification |
| `MONGO_URI` | Yes | MongoDB connection string |
| `CLIENT_ORIGIN` | Prod | Comma-separated allowed browser origins for CORS (defaults to `http://localhost:3000` outside production) |
| `PORT` | No | Express port (defaults to `5000`) |

### Client (`client/.env.local`)

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key for `@clerk/nextjs` |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key for Next.js middleware |
| `NEXT_PUBLIC_API_URL` | Yes | Backend API base URL (e.g. `http://localhost:5000`) |

Optional in-browser voice keys (`Deepgram` STT and `ElevenLabs` TTS) are stored only in `sessionStorage` when entered by the user; if omitted, browser `speechSynthesis` is used for TTS.

---

## Local Setup

```bash
# 1. Server
cd server
npm install
cp .env.example .env   # fill in GROQ_API_KEY, CLERK_*, MONGO_URI
npm start              # runs on http://localhost:5000

# 2. Client (new terminal)
cd client
npm install
cp .env.example .env.local   # fill in NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, NEXT_PUBLIC_API_URL
npm run dev                  # runs on http://localhost:3000
```

Run checks locally:
```bash
cd server && npm run lint && npm test
cd client && npm run lint && npm run build
```

---

## Deployment (Vercel + Render)

- **Frontend (Vercel):** Set **Root Directory** to `client` and configure `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `NEXT_PUBLIC_API_URL` (pointing to your Render API URL).
- **Backend (Render):** Use [render.yaml](render.yaml) (Root Directory `server`, `npm install`, `npm start`) and set `MONGO_URI`, `GROQ_API_KEY`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLIENT_ORIGIN` (your exact Vercel origin). See [DEPLOY-RENDER.md](DEPLOY-RENDER.md) for step-by-step instructions.

---

## Security

- **Token verification:** Every route except `GET /health` and `GET /` requires a verified Clerk session token via `@clerk/express` (`clerkMiddleware()` + `requireApiAuth`), returning `401 Unauthorized` when missing or invalid.
- **Ownership enforcement:** User identity is derived exclusively from the verified token (`req.auth` / `getAuth(req)`), ignoring any `clerkId` passed in request bodies. Session (`/session/:id`, `/answer`, `/evaluate`, `/stream-next`), history (`/interview/user/:clerkId`), mentor (`/mentor/:clerkId`), and coach (`/coach/analyze/:clerkId`) routes return `403 Forbidden` if the resource belongs to another user.
- **CORS:** Restricted to origins listed in `CLIENT_ORIGIN` (comma-separated).
- **Rate limiting & payload limits:** LLM-backed routes use `express-rate-limit` (60 requests per 15-minute window); JSON request bodies are capped at `100kb`, PDF uploads at `5MB`, and input lengths (`role`, `answer`, `resumeContext`, `candidateName`, `targetRole`) are validated server-side.

---

## Limitations

- **Free-tier cold starts:** Render's free web service spins down when idle, causing 30–60 second cold starts on the first API request.
- **Public Piston API:** Code execution relies on the public `emkc.org` Piston endpoint, which is subject to upstream availability and rate limits.
- **Heuristic LLM scoring:** Scores and ideal answers are generated by an LLM (`openai/gpt-oss-20b`) and should be treated as practice feedback rather than deterministic grading.
- **No persistent resume storage:** Resume text is extracted client-side (or parsed in memory via `/resume/parse`) and included in session prompts, not stored as a separate resume record in MongoDB.

---

## Screenshots

Application screenshots belong in [docs/screenshots/](docs/screenshots/README.md). No screenshot image files are currently checked into `docs/screenshots/`.

---

## License

[MIT](LICENSE)
