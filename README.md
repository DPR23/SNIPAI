# SnipAI

A searchable library for your code snippets, with AI that explains them and looks for bugs.

**Live demo:** https://snipai-ebon.vercel.app
The demo runs on free hosting, so the first request can take up to a minute while the server wakes up.

[![CI](https://github.com/DPR23/SNIPAI/actions/workflows/ci.yml/badge.svg)](https://github.com/DPR23/SNIPAI/actions/workflows/ci.yml)

## What it does

- **Save and organise** code in 21 languages, with tags and favourites, in the editor VS Code uses.
- **Explain or find bugs** with Gemini. The answer appears as it is being written.
- **Smart search** finds snippets by meaning: "order things by date" finds a sort function that never says "order".
- **Share** a snippet through a public, read-only link, and switch the link off again.
- **Keeps unsaved edits** through a refresh, a crash or an expired login.

## How it works

```
React app (Vercel)  ──  JSON and event streams  ──>  Express API (Render)  ──>  MongoDB Atlas
                                                              └──────────────>  Gemini API
```

| Part | Built with |
| --- | --- |
| Frontend | React 19, React Router, TanStack Query, Tailwind CSS, Monaco Editor, Vite |
| Backend | Node.js, Express 5, Mongoose, Zod, JSON Web Tokens |
| AI | Gemini, for text and for embeddings |
| Tests | Vitest and Testing Library, Node's test runner and Supertest, GitHub Actions |

### Where to find things

```
backend/src
  app.js            Puts the API together: security headers, CORS, rate limits, routes
  schemas.js        What every request is allowed to contain
  routes/           One file per part of the API
  services/         Gemini calls and smart search
  middleware/       Login check, validation, rate limits, error handling
frontend/src
  auth/             Session, login check for pages
  hooks/            Loading and changing snippets, AI streaming
  lib/              API client, drafts, stream reader
  pages/            One file per page
```

## Design decisions

**Favourites change before the server replies.** `useToggleFavorite` updates the cached list at once, keeps a copy of the old one, and puts it back if the request fails.

**AI answers are streamed.** The backend sends server-sent events. The frontend reads them with `fetch`, because the browser's `EventSource` can't send a POST request. The network can split an event anywhere, so `streamAi.js` keeps incomplete data until the rest arrives. Leaving the page cancels the Gemini request too.

**Smart search compares embeddings in Node.** Each snippet is stored with a list of 768 numbers that represents its meaning, and a search is ranked by cosine similarity. Comparing up to 500 snippets this way is quick and needs no extra infrastructure. Beyond that, MongoDB Atlas Vector Search would be the next step. If Gemini is unavailable, the API falls back to normal search.

**The login token is kept in `localStorage`.** The frontend and the API are on different domains, and browsers increasingly block cookies between domains. The cost is that a script injected into the page could read the token. To limit that, tokens last one day, AI answers are never rendered as raw HTML, and React escapes everything else. With both on one domain, an `httpOnly` cookie would be the better choice.

**Every query includes the user's id.** Asking for someone else's snippet returns 404, the same as one that doesn't exist.

**Lists come in pages.** An index on `userId` and `updatedAt` matches the dashboard query. Pages use `skip`, which is simple and shows page numbers, but slows down for very deep pages.

## Known limits

- Rate limits are counted in memory, so they reset on a restart and would need Redis with more than one server.
- Normal search uses a pattern match, which reads all of one user's snippets.
- There is no password reset yet, because that needs an email service.

## Run it on your computer

You need Node.js 20.19 or newer and a MongoDB database, local or on Atlas. A [Gemini API key](https://aistudio.google.com/apikey) is optional.

```bash
# Terminal 1
cd backend
npm install
cp .env.example .env      # then fill in MONGO_URI and JWT_SECRET
npm run dev

# Terminal 2
cd frontend
npm install
npm run dev               # opens on http://localhost:5173
```

Run the tests with `npm test` in either folder. The backend tests download a temporary MongoDB the first time.

## Deploying

| | Frontend (Vercel) | Backend (Render) |
| --- | --- | --- |
| Root directory | `frontend` | `backend` |
| Build command | `npm run build` | `npm install` |
| Start command | | `npm start` |
| Environment variables | `VITE_API_URL`, if your API is at another address | `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ORIGINS` |

## API

| Method | Address | What it does |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Returns a token and the user |
| GET | `/api/auth/me` | The signed-in user |
| GET | `/api/snippets` | List. Accepts `q`, `mode=smart`, `language`, `favorite`, `page`, `limit` |
| POST | `/api/snippets` | Create |
| GET, PATCH, DELETE | `/api/snippets/:id` | Read, change, delete |
| POST, DELETE | `/api/snippets/:id/share` | Turn the public link on or off |
| GET | `/api/shared/:shareId` | Read a shared snippet, no login needed |
| POST | `/api/ai/stream` | Explain or review code, as a stream |
| GET | `/api/health` | Server status and the live commit |
