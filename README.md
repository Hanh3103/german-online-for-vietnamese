## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
   `npm install`
2. Copy `frontend/.env.example` to `frontend/.env.local` and fill in the Firebase Web app config from Firebase Console → Project settings → Your apps.
3. Configure backend credentials in `.env.server` using [backend/.env.server.example](backend/.env.server.example). Never put service-account credentials in frontend environment variables.
4. In Firebase Console, enable Email/Password and Google under Authentication → Sign-in method, and add local and deployed frontend hosts under Authorized domains.
5. Start both services:
   `npm run dev:all`

The frontend and backend are independent npm workspaces. Run just one with
`npm run dev:frontend` or `npm run dev:server`. The frontend runs on port 3000
and proxies `/api` to `http://localhost:3001` by default. Set `API_PROXY_TARGET`
to change the development proxy, or set `VITE_API_URL` when building the
frontend to point it at a separately hosted API. Set `CLIENT_URL` and `PORT`
for backend CORS and listening configuration.

The Firebase Web `apiKey` is included in the frontend bundle and is not a service-account secret. Restrict its use to the required Firebase APIs and authorized domains. Firebase Auth ID tokens are sent to the backend as bearer tokens; the backend verifies them with Firebase Admin.

Browser-visible API types live in `packages/api-contracts`. Backend-only
Firestore document models and helpers live under `backend/server`; neither is
deployed as a separate service.

Build and deploy each service independently:

- `npm run build:frontend` creates `frontend/dist` for Firebase Hosting.
- `npm run build:server` creates `backend/dist` for the API.
- `docker build -f backend/Dockerfile -t tiengduc-api .` builds the backend image.

Firebase Hosting routes `/api/**` to the Cloud Run service `tiengduc-api`.

## Exam and lesson content API

Exams, lessons, and tips are separate Firestore catalog entries. Their versioned content and answer keys are stored separately so answer keys are never included in public content responses. Exams identify the exam provider (Goethe, telc, ÖSD, or TestDaF); a lesson's `theme` is a required topical category such as IT, cartoons, or the environment. Tips do not carry a `theme`. `isProOnly` controls access independently of content topics. Lessons use `track` to decide where they appear in the learner UI: `practice` lessons require a `skill` (`lesen`, `hoeren`, `schreiben`, `sprechen`) and are listed in the matching skill tab; `vocabulary` lessons are listed on the Wortschatz page; `grammar` lessons are listed on the Grammatik page. Strategy tips live in the `tipps` collection. Every exam is a countdown-timed test (`timing` holds `durationMinutes`, `allowPause`, and `navigation`).

Users, exams, lessons, and tips also receive sequential public codes (`U1`, `T1`, `L1`, `P1`). These are returned in API responses for reference but are not displayed in the UI and do not replace Firebase UIDs or Firestore document IDs used for authorization and relationships. For an existing Firestore project, first preview and then apply the backfill before deploying code that allocates new content codes:

```bash
npm run backfill:public-ids --workspace backend
npm run backfill:public-ids --workspace backend -- --apply
```

The backfill is idempotent and only adds missing `publicId` fields; it does not rename documents or rewrite references.

The canonical Firestore collections for exam content are `exams`, `exam_content`,
`exam_keys`, and `exam_drafts`.

```mermaid
erDiagram
    exams ||--|| exam_content : "id + version"
    exams ||--|| exam_keys : "contentId + version"
    exams ||--o{ exam_drafts : "examId"
    exams ||--o{ attempts : "examId"
    lessons ||--|| lesson_content : "id + version"
    lessons ||--|| lesson_keys : "contentId + version"
    tipps ||--|| tipps_content : "id + version"
    tipps ||--|| tipps_keys : "contentId + version"
    exams ||--o{ user_content_state : "contentId, kind=exam"
    lessons ||--o{ user_content_state : "contentId, kind=lesson"
    tipps ||--o{ user_content_state : "contentId, kind=tip"
    user_stats ||--o{ user_content_state : "userId"
    vocab_entries ||--o{ user_vocab : "entryId"
    user_profiles ||--o{ user_stats : "userId"
    user_profiles ||--o{ user_content_state : "userId"
    user_profiles ||--o{ attempts : "userId"
    user_profiles ||--o{ user_vocab : "userId"

    exams {
        string id PK
        string publicId
        string kind "exam"
        string level
        string title
        array availableModes
        string defaultMode
        string skill
        string provider
        object timing
        object grading
        object stats
        boolean isProOnly
        boolean isPublished
        number version
        string createdAt
        string updatedAt
    }
    exam_content {
        string examId PK
        number version
        array parts
    }
    exam_keys {
        string contentId PK
        number version
        object keys
        object transcripts
        object rubrics
    }
    exam_drafts {
        string id PK "userId_examId"
        string userId
        string examId
        number examVersion
        string mode
        object answers
        object responses
        number activePartIndex
        number currentItemIndex
        number secondsRemaining
        number secondsSpent
        object audioPlays
        array highlights
        string startedAt
        string updatedAt
    }
    attempts {
        string id PK "userId_examId"
        string userId
        string examId
        number examVersion
        string skill
        string provider
        string level
        string titleSnapshot
        string mode
        string status
        object score
        boolean passed
        array partScores
        object results
        object answers
        object responses
        number timeSpentSeconds
        string startedAt
        string submittedAt
        string createdAt
    }
    lessons {
        string id PK
        string publicId
        string kind "lesson"
        string level
        string title
        string skill
        string track
        number estimatedMinutes
        array availableModes
        string defaultMode
        object stats
        boolean isProOnly
        boolean isPublished
        number version
        string createdAt
        string updatedAt
    }
    lesson_content {
        string lessonId PK
        number version
        array blocks
    }
    lesson_keys {
        string contentId PK
        number version
        object keys
        object transcripts
        object rubrics
    }
    tipps {
        string id PK
        string publicId
        string kind "tip"
        string level
        string title
        string skill
        number estimatedMinutes
        array availableModes
        string defaultMode
        object stats
        boolean isProOnly
        boolean isPublished
        number version
        string createdAt
        string updatedAt
    }
    tipps_content {
        string tipId PK
        number version
        array blocks
    }
    tipps_keys {
        string contentId PK
        number version
        object keys
        object transcripts
        object rubrics
    }
    user_content_state {
        string id PK "userId_kind_contentId"
        string userId
        string kind
        string contentId
        string skill
        boolean saved
        string savedAt
        string status
        object progress
        object lastScore
        number bestPercentage
        string lastMode
        number lastBlockIndex
        array doneBlockIds
        string completedAt
        string updatedAt
    }
    user_stats {
        string id PK "userId"
        string userId
        string timeZone
        object dailyGoal
        object today
        object streak
        string updatedAt
    }
    vocab_entries {
        string id PK
        string lemma
        array forms
        string article
        string plural
        string pos
        object meaning
        string level
        array examples
        boolean deprecated
    }
    user_vocab {
        string id PK "userId_entryId"
        string userId
        string entryId
        string note
        array sources
        string savedAt
    }
    user_profiles {
        string id PK "userId"
        string publicId
        string createdAt
        string updatedAt
    }
    public_id_counters {
        string id PK "entity"
        number nextNumber
        string updatedAt
    }
```

Each user keeps a single attempt document per exam, keyed `${userId}_${examId}`. Starting an exam pre-fills from that saved attempt only when the requested mode matches its `mode`; starting in a different mode begins blank. Submitting overwrites the same document, so `GET /api/attempts` returns at most one entry per exam. An exam is marked `completed` only when every item was answered and every auto-graded result is correct; otherwise it stays `in-progress`.

### Routes

- Catalog and content: `GET /api/exams`, `GET /api/exams/:examId`, `POST /api/exams/:examId/start`, `GET /api/lessons`, `GET /api/lessons/:lessonId`, `GET /api/lessons/:lessonId/content`, `GET /api/tipps`, `GET /api/tipps/:tipId`, `GET /api/tipps/:tipId/content`
- Practice: `POST /api/exams/:examId/check`, `POST /api/exams/:examId/submit`, `PUT /api/exams/:examId/draft`, `PUT /api/lessons/:lessonId/progress`, `POST /api/lessons/:lessonId/check`, `PUT /api/tipps/:tipId/progress`, `POST /api/tipps/:tipId/check`
- Saved content/history: `GET /api/bookmarks`, `PUT /api/exams/:examId/bookmark`, `PUT /api/lessons/:lessonId/bookmark`, `PUT /api/tipps/:tipId/bookmark`, `GET /api/attempts`, `GET /api/attempts/:attemptId`
- Vocabulary and account: `GET /api/vocab/lookup`, `GET /api/vocab/notebook`, `GET /api/vocab/notebook/ids`, `POST /api/vocab/notebook/custom`, `PUT /api/vocab/notebook/:entryId`, `DELETE /api/vocab/notebook/:entryId`, `POST /api/me/profile`, `GET /api/me/stats`
- Admin CRUD: `/api/admin/exams`, `/api/admin/lessons`, and `/api/admin/tipps` (`GET` list, `GET /:id` full `{ catalog, content, keys }` bundle, `POST` create, `PUT /:id` update, `DELETE /:id`), plus `POST /validate` (dry-run validation) and `PATCH /:id/publish`; requests require a Firebase ID token with the `admin: true` custom claim. Pro-only content requires the `pro: true` custom claim.

Backend routes are organized by access boundary under `backend/server/routes/public`,
`backend/server/routes/me`, and `backend/server/routes/admin`. Public routes serve
published content and practice checks; `me` routes require authentication and
derive ownership from the verified token UID; admin routes guard content
management with the admin claim. `backend/server/index.ts` mounts these routers
at `/api/exams`, `/api/admin/exams`, and the corresponding lesson prefixes.
Shared content-loading logic belongs in
`backend/server/services`, not in another route module.

Routes that return exam or lesson content never include answer keys. Practice checks and submissions load keys on the server. Guest submissions return a score without saving an attempt; bookmarks and lesson progress are kept in browser storage when no user token is available.

### Admin UI

The admin console is a separate Vite entry (`frontend/admin.html` → `frontend/src/admin`) served at `/admin`, so it is not part of the learner bundle. It signs in with Firebase Auth, calls only `/api/admin/*`, and never writes to Firestore from the browser. The console lists exams, lessons, and tips with a publish toggle and delete actions. Exams, lessons, and tips can be authored via the structured form editor (including a dedicated tip form) or by importing a `{ catalog, content, keys }` bundle; both support Validate → Preview → Save. Select **Sửa** to load a bundle into the form (save uses `PUT` and bumps the version). For practice lessons the form requires a `skill`, since practice lessons without one would not appear in any learner tab. In development, `npm run dev --workspace frontend` serves it at `http://localhost:3000/admin`.

For local development only, set `ADMIN_AUTH_DISABLED=true` in `.env.server` (backend) and `VITE_ADMIN_AUTH_DISABLED=true` in `frontend/.env.development.local` to bypass the sign-in and admin-claim checks. These flags make `/api/admin` unauthenticated — never enable them in a deployed environment.

The learner app has an equivalent dev bypass: `USER_AUTH_DISABLED=true` in `.env.server` makes `/api/me` routes act as the fixed `dev-user` account, and `VITE_AUTH_DISABLED=true` in the frontend skips the learner auth gate. When the bypass is on, the account UI still loads `/api/vocab/notebook`, stats, and attempts for `dev-user`, so seeded/saved data appears without signing in — never enable these in a deployed environment.

## Seeding content

`npm run seed` validates and previews the conversion from backend-owned seed content. It is a dry run by default. Use `npm run seed -- --apply` only when Firebase credentials and the target project have been checked; the script rejects conflicting or legacy-shaped documents rather than overwriting them. the seed data lives under `backend/server/scripts` and is not included in the frontend bundle. `seedContent.ts` is the active seeder; `seedData.ts` provides its fixtures and legacy input types, and `seedDictionary.ts` supplies vocabulary entries. The old flat-schema `seedTests.ts` seeder was removed to prevent writing legacy records.

One-off database migrations live in `backend/server/scripts/migrations`. Keep them available until all deployment environments are confirmed migrated; do not remove them based on a run against only one environment.

To add just one reading exam, preview it with `npm run seed --workspace backend -- --exam-id=goethe-b1-test-2`, then apply with `npm run seed --workspace backend -- --exam-id=goethe-b1-test-2 --apply`. This writes only that test's catalog, content, and answer-key documents, and advances the test public-ID counter as needed.

For audio stored in Firebase Storage, set `FIREBASE_STORAGE_BUCKET` in `.env.server` and use a Storage path in the content stimulus. Avoid putting answer keys, transcript text, or private source files in public catalog records.