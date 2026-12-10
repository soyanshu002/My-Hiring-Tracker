# ApplyEasy — Personal Job Application Assistant (PWA)

Mobile-first, multi-tenant Progressive Web App for analyzing job descriptions, matching your best projects, tailoring a one-page Overleaf-identical resume from verified facts, and tracking applications — built on **100% Free-Tier Firebase (Spark Plan) + Google Gemini API** (with optional Groq fallback).

---

## Features

- **Multi-Tenant Onboarding & Profile**:
  - Upload 1–3 existing resumes (PDF/text) to automatically extract and build your profile (education, experience, projects, leadership, skills, coursework, achievements, certifications).
  - Re-upload resumes anytime via **Profile -> Upload Resumes to Add** with deduplicated merging into existing skills, projects, and experiences.
  - Per-user data isolation in Firestore (`users/{uid}/...`) or local JSON tenant files (`.local-data/tenants/`), with Light mode (default) and Dark mode support.
- **Project Bank**:
  - Mobile-friendly CRUD forms, 3 bullet variants (`technical`, `impact`, `short`), and AI raw-text project import.
- **JD Analysis & Project Matching**:
  - Analyze job descriptions via pasted text, URL fetch, or screenshot upload.
  - Returns strict Zod-validated JSON: extracted role/company/location, must-have & nice-to-have skills, keywords, seniority, red flags, match score (0–100), and skill gaps.
  - Duplicate warning for matching `company + role`.
  - Hold-and-drag + `↑`/`↓` project reordering and **ChatGPT Project Prompt** generator when project match scores are low (also available from saved applications).
- **Resume Builder & Overleaf-Grade Export**:
  - Choose between **Template 1 (Classic Blue, A4)** and **Template 2 (Academic, Letter)**, toggle sections, and select JD-relevant skills & coursework before generation.
  - Hard factual grounding rules: never invents metrics, tools, employers, or dates.
  - Two-step workflow (**Configure & Generate** <-> **Preview, Edit & Export**) so you can switch templates or regenerate anytime.
  - **Mobile Section Editor (`Edit` tab)**: inline field editing, deleting/restoring entire sections, reordering projects, and **hold-and-drag + `↑`/`↓` section reordering** synced across Live Preview, `.tex` source, Overleaf `pdflatex` PDF, and offline `pdf-lib` PDF.
  - One-page fit check, Email & LinkedIn DM cover notes, and ATS-friendly export (`FirstName_LastName_Company_Role.pdf`).
- **Application Tracker & Dashboard**:
  - Swipeable mobile Kanban board + searchable/filterable list view, detail page with status timeline, `.ics` calendar export, and 7-day follow-up reminders.
  - **`+ Add Applied` modal** to log previously applied / offer companies with optional resume upload that simultaneously parses and merges new experience/projects/skills into your Profile.
  - Analytics dashboard with applications/week, status counts, response rate, top project combinations, and overdue follow-ups.
- **Mobile PWA & Offline Support**:
  - Bottom tab navigation (`Home`, `Add JD`, `Tracker`, `Projects`, `Profile`), installable on Android/desktop, offline access + cached PDF re-downloads (Service Worker + IndexedDB), and **Web Share Target** (`/share-target`) for sharing JDs directly from LinkedIn/Naukri/Internshala/browsers.

---

## Tech Stack (100% Free Tier, Zero Credit Card)

- **Framework**: Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS)
- **Hosting, Auth & Database**: **Firebase Hosting + Firebase Auth + Cloud Firestore** (Spark Plan — \$0)
- **AI**: **Google Gemini API** (`@google/genai`, default `gemini-3.5-flash-lite` with automatic fallback on `503`/`404`) + optional **Groq API** (`llama-3.3-70b-versatile`)
- **PDF & LaTeX**: Remote `pdflatex` (`lmodern`, `fontawesome5`, `tabularx`) with offline `pdf-lib` fallback
- **Validation & Testing**: Zod + Vitest

---

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
# 1. Google Gemini API (Server-side dev fallback; users can also enter their own Gemini/Groq key in Profile / Onboarding)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite

# 2. Firebase Web App Config (Project Settings -> Your apps -> Web)
# Leave blank to run in Local Dev Mode (.local-data/)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Optional: force local dev mode even if Firebase keys are present
NEXT_PUBLIC_LOCAL_DEV_MODE=false
```

> **Note**: Never commit `.env.local` or `.firebaserc` — both are excluded in `.gitignore`.

---

## Running Locally

```bash
npm install
npm run seed      # Optional: seeds sample profile, projects, and sample JDs into .local-data/
npm run dev       # Starts Next.js dev server at http://localhost:3000
```

Other available npm scripts:

```bash
npm test            # Run Vitest unit test suite
npm run lint        # Run Next.js ESLint checks
npm run build       # Build full Next.js app (with API routes)
npm run start       # Run Next.js production server locally
npm run build:firebase  # Build static PWA export (out/) for Firebase Hosting
```

---

## Deploying to Firebase Hosting (Spark Free Tier)

1. **Create a Firebase Project** at [https://console.firebase.google.com](https://console.firebase.google.com) (stay on the **Spark** plan):
   - Enable **Authentication** -> Sign-in method -> **Email/Password** and/or **Google**.
   - Create a **Cloud Firestore** database (Production mode).
   - Register a **Web App** and copy the config values into `.env.local`.
2. **Configure `.firebaserc`**:
   Copy `.firebaserc.example` to `.firebaserc` and replace `your-firebase-project-id` with your Firebase project ID.
3. **Build the static PWA bundle (`out/`)**:

```bash
npm run build:firebase
```

4. **Deploy Hosting + Firestore Rules & Indexes**:

```powershell
firebase login
firebase deploy --only "hosting,firestore"
```

5. **Post-Deploy Setup**:
   - In **Firebase Console -> Authentication -> Settings -> Authorized domains**, verify your `*.web.app` and `*.firebaseapp.com` domains are listed.
   - Open your deployed `https://<your-project>.web.app` site, sign in, and follow onboarding (or go to **Profile**) to save your Gemini/Groq API key in your browser.
   - On Android Chrome, tap **Install** (or *Add to Home Screen*) to enable **Web Share Target** from LinkedIn, Naukri, Internshala, and your mobile browser.
