# Resume Generator

AI-powered resume/interview helper built with a **React (Vite) frontend** and a **Node/Express + MongoDB backend**.

## Features
- **Auth**: Register/Login with JWT stored in cookies.
- **Interview report generation**: Upload a resume (**PDF/DOCX**) and/or provide a self description + job description to generate an interview plan/report.
- **Resume PDF generation**: Generates a tailored resume PDF from an interview report.

## Tech stack
- **Frontend**: React, Vite, Axios, React Router, Sass
- **Backend**: Node.js, Express, Mongoose, Multer (memory upload), `pdf-parse`, `mammoth`, Puppeteer
- **AI**: Google Gemini via `@google/genai`

## Project structure
- `frontend/`: React app (runs on `http://localhost:5173`)
- `backend/`: Express API (runs on `http://localhost:3000`)

## Prerequisites
- Node.js (recommended: latest LTS)
- A MongoDB database (MongoDB Atlas or local)
- A Google Gemini API key

## Environment variables (backend)
Create `backend/.env` with:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
GOOGLE_GENAI_API_KEY=your_gemini_api_key
```

Security note: **Do not commit** `.env` to GitHub. If you ever shared keys publicly, **rotate them immediately**.

## Install
From the repo root:

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

## Run (development)
Open two terminals.

### Backend
```bash
cd backend
npm run dev
```
API starts at `http://localhost:3000`.

### Frontend
```bash
cd frontend
npm run dev
```
App starts at `http://localhost:5173`.

## API overview
Base URL: `http://localhost:3000`

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

- `POST /api/interview/` (multipart/form-data)
  - Fields:
    - `jobDescription` (required)
    - `title` (optional; derived from job description if omitted)
    - `selfDescription` (optional)
    - `resume` (optional file: `.pdf` or `.docx`)
  - Note: **Either** `resume` **or** `selfDescription` is required.
- `GET /api/interview/`
- `GET /api/interview/report/:interviewId`
- `POST /api/interview/resume/pdf/:interviewReportId` (returns a PDF blob)

## Common issues / troubleshooting
### MongoDB Atlas connection errors
- **Whitelist your IP** in Atlas: Project → Network Access → IP Access List.
- Ensure the cluster is running and your DB user credentials are correct.

### JWT error: `secretOrPrivateKey must have a value`
- Set `JWT_SECRET` in `backend/.env` and restart the backend.

### Resume upload: “Unable to read the uploaded PDF”
- Some PDFs are scanned/image-only, encrypted, or corrupted.
- Try uploading **DOCX** or re-export the PDF as a text-based PDF.
- If you don’t have a parseable resume file, provide a good `selfDescription`.
