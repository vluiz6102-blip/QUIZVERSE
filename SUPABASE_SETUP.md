# QuizVerse database setup

The existing production frontend remains untouched. The new backend foundation lives on
`feature/quizverse-modern-stack`.

## 1. Create a Supabase project

Create a PostgreSQL project in Supabase. Choose a region close to the main audience
(for Brazil, São Paulo is a sensible first choice when available).

## 2. Create the schema

Open the Supabase SQL Editor and run the contents of:

`supabase/migrations/001_create_question_bank.sql`

The table stores four-option multiple-choice questions, difficulty, explanation,
language, approval status, and source/license attribution. New imports should enter as
`pending`; only reviewed questions should become `approved`.

## 3. Configure Vercel environment variables

Add these variables to the Vercel project for Preview first:

- `SUPABASE_URL`: Project URL from Supabase.
- `SUPABASE_ANON_KEY`: Publishable/anon key from Supabase.

Never put the service-role key in frontend code or expose it to browsers. It is reserved
for a future trusted ingestion/moderation job.

## 4. API

`GET /api/questions?category=futebol&difficulty=3&limit=10&offset=0`

- `category` is optional and uses a lowercase slug.
- `difficulty` is optional and accepts 1 (easy) through 5 (impossible).
- `limit` is capped at 50.
- `offset` is capped at 1,000,000.
- Only approved Brazilian Portuguese questions are returned.
- The API returns pagination metadata and short-lived CDN cache headers.

## Data quality and scale

Do not treat raw imported records as quiz-ready questions. Every record must retain its
source, license, and attribution where required. The ingestion pipeline must normalize
text, calculate a stable fingerprint, reject duplicates, validate exactly four distinct
options and a valid answer index, and keep unreviewed content out of public gameplay.

The browser should request small batches. It must never download the complete question bank.
User progress and anti-repeat history will be moved to a separate persistent player-history
design after the question API is connected and tested.
