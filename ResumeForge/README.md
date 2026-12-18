# ResumeForge 🚀

ResumeForge is an AI-powered career assistant designed to help candidates perfectly tailor themselves to job descriptions. It uses Google's Gemini AI to analyze your resume against a target job description and automatically generates a personalized interview strategy and a customized, ATS-friendly PDF resume.

## ✨ Features

- **AI Interview Strategy**: Generates a targeted preparation plan in seconds, including:
  - Match Score (0-100)
  - 3 Highly Relevant Technical Questions (with intentions and model answers)
  - 2 Behavioral Questions (with intentions and model answers)
  - Identified Skill Gaps and Severities
  - A 3-Day Actionable Preparation Roadmap
- **AI PDF Resume Generator**: Uses Gemini AI and Puppeteer to rewrite and format your resume specifically for the job description you provide, outputting a professional, ATS-friendly PDF.
- **User Authentication**: Secure login and registration system to save and track your past generated reports.

## 🛠️ Tech Stack

- **Frontend**: React.js, Vite, Axios
- **Backend**: Node.js, Express.js
- **Database**: MongoDB & Mongoose
- **AI Integration**: Google Gemini API (`@google/genai`)
- **PDF Generation**: Puppeteer
- **File Parsing**: `pdf-parse`, `mammoth` (for DOCX support)

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB connection string
- Google Gemini API Key

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/geekpranjal/ResumeForge.git
   cd ResumeForge
   ```

2. **Setup Backend**
   ```bash
   cd Backend
   npm install
   ```
   Copy `Backend/.env.example` to `Backend/.env` and configure it:
   ```env
   PORT=3000
   MONGO_URI=your_mongodb_connection_string
   JWT_SECRET=your_jwt_secret
   GEMINI_API_KEY=your_google_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   FRONTEND_URL=http://localhost:5173
   NODE_ENV=development
   ```
   `MONGO_URI` and `JWT_SECRET` are required to start the backend. `GEMINI_API_KEY` is required only for AI report generation and is read by the existing Gemini service. `GEMINI_MODEL` defaults to `gemini-2.5-flash`. Set `PUPPETEER_NO_SANDBOX=true` only on hosts where Chromium cannot launch with its sandbox; prefer the sandbox where supported. Keep actual secrets in `.env`; never commit them.

   Password reset delivery is disabled until configured. Set `PASSWORD_RESET_WEBHOOK_URL` to a trusted HTTPS endpoint that accepts a JSON POST containing `to`, `subject`, `resetUrl`, and `expiresInMinutes`. Set `PASSWORD_RESET_WEBHOOK_TOKEN` if that endpoint requires bearer authentication. The app stores only a SHA-256 hash of the one-hour reset token and does not return or log the token. Use a provider-owned delivery endpoint that emails the `resetUrl`.

3. **Setup Frontend**
   ```bash
   cd ../Frontend
   npm install
   ```
   Copy `Frontend/.env.example` to `Frontend/.env` and set `VITE_API_URL` to the backend origin (or leave it empty when a reverse proxy serves `/api` from the same origin).

### Running the Application

1. **Start the Backend Server**
   ```bash
   cd Backend
   npm run dev
   ```

2. **Start the Frontend Server**
   ```bash
   cd Frontend
   npm run dev
   ```

3. Open your browser and navigate to `http://localhost:5173`.

### Database

Set `MONGO_URI` to a local MongoDB instance or a database dedicated to this environment. MongoDB creates the `resumeforge` database on first write when using the example URI. Do not point automated tests at production; the test suite uses mocked Mongoose model methods and makes no database connection.

### Authentication

Registration and login return a user summary and set a signed JWT in an HTTP-only cookie. Protected routes verify the JWT and check the logout blacklist. Logout clears the cookie and blacklists that token. Password reset is available only after configuring the reset delivery webhook; reset tokens are hashed in MongoDB and expire after one hour.

### API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Start a session |
| POST | `/api/auth/logout` | End a session |
| GET | `/api/auth/logout` | Legacy logout compatibility |
| GET | `/api/auth/get-me` | Get the current account (authenticated) |
| POST | `/api/auth/forgot-password` | Request reset email |
| POST | `/api/auth/reset-password` | Set a new password with reset token |
| POST | `/api/interview/` | Generate a report from job description and resume/self-description (authenticated) |
| GET | `/api/interview/` | List current user's reports (authenticated) |
| GET | `/api/interview/report/:interviewId` | Read an owned report (authenticated) |
| POST | `/api/interview/resume/pdf/:interviewReportId` | Download an owned report's resume PDF (authenticated) |
| POST | `/api/resumes/upload` | Save an extracted PDF resume (authenticated) |
| GET/PUT/DELETE | `/api/resumes/:id` | Read, update, or delete an owned resume (authenticated) |
| GET | `/api/resumes` | List current user's resumes (authenticated) |

### Automated checks

```bash
cd Backend
npm test
# syntax and route-load checks
Get-ChildItem src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
node -e "require('./src/app')"

cd ../Frontend
npm run build
npm run lint
```

The backend suite uses Node's built-in test runner, mocked model methods, and local HTTP requests. It does not require MongoDB, Gemini credentials, or production data.

## Manual Phase 1 checks

- Register with a name, valid email, matching passwords (minimum 8 characters); then log out and log in again.
- Try duplicate registration, invalid email, short password, and mismatched passwords; verify actionable validation messages.
- Request a password reset with `PASSWORD_RESET_WEBHOOK_URL` configured and verify the provider receives the link. Submit an expired or modified link and confirm it is rejected.
- Open `/` while signed out and confirm it redirects to login. After login, generate an interview plan and verify it appears in history and can be reopened.
- Download the plan PDF. Verify it contains no external resources or executable content, and review the generated resume text for factual accuracy before using it.
- With two test accounts, request another account's report PDF and report page; both should return 404 without exposing report content.
- Upload valid PDF and DOCX files up to 5 MB; test a mismatched extension/MIME, malformed PDF/DOCX, empty extracted text, and a file over 5 MB.
- Submit an empty/oversized job description and verify a 400 response; exceed the AI/auth rate limits and verify 429 responses.
- Run `npm run build` and `npm run lint` in `Frontend`; run `node --check` on backend JavaScript files.

### Known limitations

- Password reset delivery needs a configured provider webhook.
- The rate limiter stores counters in process memory. This is suitable for a single Express process; multiple instances need a shared store.
- When deploying behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the exact proxy hop count so Express uses the client IP correctly; leave it at `0` for direct/local access.
- Gemini-generated resume text can still contain factual errors and should be reviewed before use.
- Puppeteer sandbox support depends on the host; `PUPPETEER_NO_SANDBOX` is an opt-in compatibility setting and should be enabled only where required.

## 🤝 Contributing
Contributions, issues, and feature requests are welcome! Feel free to check the issues page.
