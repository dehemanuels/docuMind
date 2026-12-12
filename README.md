# DocuMind AI worker

Turns uploaded documents into searchable, summarized ones: download > extract text > chunk > embed > summary > `ready`.

## Setup
1. Run `documind_schema.sql`, then `sql/002_worker_functions.sql` in the Supabase SQL editor.
2. `cp .env.example .env` and fill in `SUPABASE_URL` and the **service role** key (Project Settings > API). Keep this key on the server only.
3. `npm install && npm run dev`
4. In the app, set the organization's AI settings (provider, models, and `allow_external_transfer` for cloud AI). Save the API key with `select set_ai_api_key('<org id>', '<key>')`.

## How a document flows
Client uploads the file to `documents/{workspace_id}/{document_id}/{filename}` and inserts a `documents` row (status `uploaded`). The worker claims it, so the status goes `processing` then `ready` or `failed` (with `error_message`). The UI shows this in the status badge.

## Known gaps
- **OCR:** scanned PDFs are marked `needs_ocr` and fail with a clear message. Add Tesseract (or a cloud OCR) in `process.ts` where the error is thrown.
- **Embedding size:** 1536 by default; change `config.embedDim` and the schema's `vector(N)` together for Ollama models.
- **Queue:** polls Postgres with `FOR UPDATE SKIP LOCKED`, so no Redis is needed at first. BullMQ can replace it later if volume grows.
