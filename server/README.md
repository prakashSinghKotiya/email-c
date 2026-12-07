# Cold Email Backend

A minimal, plain-JavaScript (ESM) backend for a cold-emailing tool built with Node.js, Express, MongoDB (Mongoose), Redis + BullMQ, Nodemailer, and Grok (xAI).

## Prerequisites

- Node.js 20+
- Docker & Docker Compose (for MongoDB and Redis)
- A Gmail account with an App Password (or any SMTP server)
- An xAI API key for Grok

## Setup

1. **Start MongoDB and Redis**
   ```bash
   docker compose up -d
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your secrets and credentials:
   - **Gmail App Password**: Enable 2-Step Verification on your Google Account, then go to *Google Account -> Security -> App passwords*, generate a password for "Mail", and set it as `SMTP_PASS` with your Gmail address as `SMTP_USER`.
   - **xAI API Key**: Create an API key in the [xAI Console](https://console.x.ai/) and set it as `LLM_API_KEY`.

4. **Seed sample contacts (optional)**
   ```bash
   npm run seed
   ```

## Running the App

### Option 1: Single process (API + worker together)
`src/server.js` initializes the BullMQ email worker in the same process:
```bash
npm run dev
# or for production:
npm start
```

### Option 2: API and Worker in two terminals
Run the API server in terminal 1 and a dedicated worker process in terminal 2:
```bash
# Terminal 1
npm run dev

# Terminal 2
npm run worker
```

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | HTTP server port | `4000` |
| `NODE_ENV` | `development`, `production`, or `test` | `development` |
| `MONGO_URI` | MongoDB connection string | — |
| `REDIS_URL` | Redis connection string | — |
| `JWT_ACCESS_SECRET` | Secret for 15m access JWTs (min 16 chars) | — |
| `JWT_REFRESH_SECRET` | Secret for 7d refresh JWTs (min 16 chars) | — |
| `FRONTEND_URL` | Allowed CORS origin | — |
| `ADMIN_EMAILS` | Comma-separated emails granted `ADMIN` role on signup | `""` |
| `SMTP_HOST` | SMTP server host | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP server port (`465` uses TLS) | `465` |
| `SMTP_USER` | SMTP username / sender email | — |
| `SMTP_PASS` | SMTP password / Gmail app password | — |
| `MAIL_FROM_NAME` | Display name in `From` header | `Cold Emailer` |
| `LLM_BASE_URL` | OpenAI-compatible base URL | `https://api.x.ai/v1` |
| `LLM_API_KEY` | xAI API key | — |
| `LLM_MODEL` | Grok model name | `grok-3-mini` |
| `TEST_MODE` | `true` sends all emails to the logged-in user's own email | `true` |

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Health check |
| `POST` | `/auth/login` | Public | Login or auto-register with email + password; sets HTTP-only cookies |
| `POST` | `/auth/logout` | User | Deletes active session and clears auth cookies |
| `GET` | `/auth/me` | User | Returns current authenticated user |
| `POST` | `/resume` | User | Upload PDF/DOCX resume (`file`), parse via LLM, compute matches |
| `GET` | `/resume/me` | User | Get current user's parsed resume |
| `GET` | `/matches?limit=` | User | Get ranked contact matches with reasons (auto-recomputes if stale) |
| `POST` | `/emails/drafts` | User | Generate up to 20 AI email drafts for given `contactIds` |
| `PATCH` | `/emails/:id` | User | Edit `subject` or `body` while status is `DRAFT` |
| `POST` | `/emails/send` | User | Queue `DRAFT` emails into BullMQ for sending |
| `GET` | `/emails?status=` | User | List user's outreach emails |
| `PATCH` | `/emails/:id/status` | User | Mark an email as `REPLIED` |
| `POST` | `/admin/contacts/upload` | Admin | Upload PDF/DOCX of contacts (`file`), extract via LLM, bulk upsert |
| `POST` | `/admin/contacts` | Admin | Add a single contact |
| `GET` | `/admin/contacts?page=&limit=&q=` | Admin | Paginated contact search |
| `DELETE` | `/admin/contacts/:id` | Admin | Delete a contact and its matches |
