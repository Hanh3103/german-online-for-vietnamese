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

## Test and lesson content API

Tests and lessons are separate Firestore catalog entries. Their versioned content and answer keys are stored separately so answer keys are never included in public content responses. Tests identify the exam provider (Goethe, telc, ÖSD, or TestDaF); a lesson's optional `theme` is a topical category such as IT, cartoons, or the environment. `isProOnly` controls access independently of content topics.

Users, tests, and lessons also receive sequential public codes (`U1`, `T1`, `L1`). These are returned in API responses for reference but are not displayed in the UI and do not replace Firebase UIDs or Firestore document IDs used for authorization and relationships. For an existing Firestore project, first preview and then apply the backfill before deploying code that allocates new content codes:

```bash
npm run backfill:public-ids --workspace backend
npm run backfill:public-ids --workspace backend -- --apply
```

The backfill is idempotent and only adds missing `publicId` fields; it does not rename documents or rewrite references.

```mermaid
erDiagram
    tests ||--|| test_content : "testId + version"
    tests ||--|| test_keys : "testId + version"
    tests ||--o{ test_drafts : "testId"
    tests ||--o{ attempts : "testId"
    lessons ||--|| lesson_content : "lessonId + version"
    lessons ||--|| lesson_keys : "lessonId + version"
    tests ||--o{ user_content_state : "kind=test"
    lessons ||--o{ user_content_state : "kind=lesson"
    user_content_state }o--|| user_stats : "userId"
    vocab_entries ||--o{ user_vocab : "entryId"
    tests {
        string id
        string skill
        string theme
        string sourceName
        string issue
        string page
        string level
        boolean isProOnly
        boolean isPublished
    }
    test_content {
        string testId
        number version
        array parts
    }
    test_keys {
        string testId
        number version
        object keys
        object transcripts
        object rubrics
    }
    lessons {
        string id
        string skill
        string track
        string level
        boolean isPublished
    }
    lesson_content {
        string lessonId
        number version
        array blocks
    }
    lesson_keys {
        string lessonId
        number version
        object keys
        object transcripts
        object rubrics
    }
    user_content_state {
        string userId
        string kind
        string contentId
        boolean saved
        string status
        object progress
    }
    user_stats {
        string userId
        object dailyGoal
        object streak
    }
    attempts {
        string userId
        string testId
        object score
        object answers
    }
    vocab_entries {
        string id
        string lemma
        string level
        array examples
    }
    user_vocab {
        string userId
        string entryId
        array sources
    }
```

### Routes

- Catalog and content: `GET /api/tests`, `GET /api/tests/:testId`, `POST /api/tests/:testId/start`, `GET /api/lessons`, `GET /api/lessons/:lessonId`, `GET /api/lessons/:lessonId/content`
- Practice: `POST /api/tests/:testId/check`, `POST /api/tests/:testId/submit`, `PUT /api/tests/:testId/draft`, `PUT /api/lessons/:lessonId/progress`, `POST /api/lessons/:lessonId/check`
- Saved content/history: `GET /api/bookmarks`, `PUT /api/tests/:testId/bookmark`, `PUT /api/lessons/:lessonId/bookmark`, `GET /api/attempts`, `GET /api/attempts/:attemptId`
- Vocabulary and account: `GET /api/vocab/lookup`, `/api/vocab/notebook`, `GET /api/me/stats`
- Admin CRUD: `/api/admin/tests` and `/api/admin/lessons`; requests require a Firebase ID token with the `admin: true` custom claim. Pro-only content requires the `pro: true` custom claim.

Routes that return test or lesson content never include answer keys. Practice checks and submissions load keys on the server. Guest submissions return a score without saving an attempt; bookmarks and lesson progress are kept in browser storage when no user token is available.

## Seeding content

`npm run seed` validates and previews the conversion from backend-owned seed content. It is a dry run by default. Use `npm run seed -- --apply` only when Firebase credentials and the target project have been checked; the script rejects conflicting or legacy-shaped documents rather than overwriting them. The seed data lives under `backend/server/scripts` and is not included in the frontend bundle.

For audio stored in Firebase Storage, set `FIREBASE_STORAGE_BUCKET` in `.env.server` and use a Storage path in the content stimulus. Avoid putting answer keys, transcript text, or private source files in public catalog records.