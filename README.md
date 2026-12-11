# College Machi — Your class remembers together

A shared class memory PWA built for Tamil Nadu college students (English & Tamil-English / Tanglish). Classmates post tasks via text, voice, or notice-board photos; AI extracts the structured deadline; peers or captains confirm it; escalating reminders keep everyone on track until proof is submitted.

## Features
- **Auth & Private Class Spaces:** Google Sign-In, Email/Password auth, invite codes/links (`?join=CODE`), roles (`student`, `captain`, `teacher`), member management, plus a clearly labelled **DEMO Mode** with sample data.
- **AI Task Extraction (`/api/extract`):** Text, Web Speech API (`en-IN` / `ta-IN` with microphone consent + typed fallback), or whiteboard/notice photo. Strict `zod` validation and prompt-injection isolation (`<UNTRUSTED_CLASSMATE_INPUT>`).
- **Peer Confirmation & Urgency Ranking:** Tasks stay `pending` until approved by a `captain`/`teacher` or confirmed by 2 distinct non-poster classmates. Ranked on **Today** by urgency score across **Calm (>24h)**, **Alert (<=24h)**, and **Danger (<=3h)** bands.
- **Escalating Reminder Engine:** Morning digest (Calm), hourly-until-opened then reduced alerts (Alert), and Web Audio / Notification alarm (Danger) until **"Doing it now"** or **"Need help"** — strictly enforcing quiet hours, daily alert caps, and max snoozes. Includes consent-only Buddy Nudges.
- **Proof Check & Gamification (`/api/proof`):** Photo or PDF proof upload with AI basic relevance check (explicitly labelled as *not* a guarantee of completion). Low-confidence proofs route to `needs_review` for captains/teachers. Earn XP, coins, streaks, evolving SVG **Machi** outfits (`Noob` to `Master`) with mood animations (`prefers-reduced-motion` aware), and an opt-in, anti-shaming class leaderboard.
- **Privacy Controls:** One-click JSON **Export My Data** and **Delete My Data** (with confirmation), light & dark themes (`#00A79D` teal, `#FFB347` amber, `#14213D` deep navy).

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase and Gemini values (never commit `.env*` files):
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   *(For local serverless `/api/*` execution with live Firebase/Gemini keys, run `npx vercel dev` after linking your Vercel project.)*

## Environment Variables
See `.env.example` for variable names:
- **Client (public `VITE_*` only):**
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`
  - `VITE_FIREBASE_VAPID_KEY` *(optional, for FCM web push)*
- **Server-only (Vercel Environment Variables — never prefixed with `VITE_`):**
  - `GEMINI_API_KEY`
  - `GEMINI_MODEL` *(defaults to `gemini-4-hydrogen`)*
  - `FIREBASE_PROJECT_ID`
  - `FIREBASE_CLIENT_EMAIL`
  - `FIREBASE_PRIVATE_KEY` *(or `FIREBASE_SERVICE_ACCOUNT_JSON`)*

## Scripts
- `npm run dev` — Start Vite dev server
- `npm run build` — Type-check (`tsc -b`) and build production bundle (`dist/`)
- `npm run lint` — Run ESLint across all TypeScript/TSX files
- `npm run typecheck` — Run `tsc -b --noEmit`
- `npm test` — Run Vitest unit and handler test suite

## Proof Storage Fallback
If Firebase Storage is unavailable or not provisioned on your Firebase project plan, College Machi automatically compresses proof images client-side on an offscreen canvas to **under 300 KB** (`image/jpeg`) and stores them directly on the `completions` Firestore document. PDFs larger than 300 KB require Firebase Storage.

## Deploying to Vercel
1. Create a Firebase project, enable **Authentication** (Google & Email/Password), **Firestore**, and optionally **Storage** + **Cloud Messaging**.
2. Deploy `firestore.rules` and `storage.rules` using the Firebase CLI (`firebase deploy --only firestore:rules,storage`).
3. Import this repository in Vercel (framework preset: **Vite**).
4. Add all client `VITE_FIREBASE_*` and server (`GEMINI_API_KEY`, `GEMINI_MODEL`, `FIREBASE_*`) environment variables in Vercel Project Settings.
5. Deploy! `/api/extract` and `/api/proof` run as Vercel Node.js serverless functions verified with `firebase-admin`.

## Known Limitations
- **Background alarms on browsers & iPhones:** Web browsers and iOS Safari restrict background JavaScript execution, Web Audio playback, and periodic wakeups when tabs are closed or the screen is locked. **College Machi works best when installed as a PWA** to your home screen, with notifications enabled and FCM web push configured for server-triggered pushes.
- **Per-user rate limiting in serverless:** `/api/extract` and `/api/proof` use an in-memory sliding-window rate limiter per warm serverless instance. For strict multi-region enforcement under heavy load, wire Upstash Redis in `api/_lib/rateLimit.ts`.
- **AI relevance check scope:** `/api/proof` performs a basic visual/document relevance check only — it is **not** a guarantee of academic accuracy or task completion; captains and teachers should review `needs_review` items.
- **Voice recognition browser support:** Web Speech API (`en-IN` / `ta-IN`) is supported in Chromium-based browsers and Safari, but unavailable in Firefox or offline environments — the typed message box acts as a built-in fallback.
