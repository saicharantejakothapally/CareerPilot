# CareerPilot - AI Career & Job Assistant

CareerPilot is an AI-powered full-stack career assistance platform
that helps students and job seekers analyze resumes, identify skill
gaps, prepare for interviews, and track their career development.

## Key Features

- **Career Dashboard:** Centralized overview of career readiness and progress.
- **Resume Analyzer:** PDF resume parsing, ATS-style scoring, and improvement suggestions.
- **Job Matcher:** Compare resume skills with job descriptions and calculate match percentages.
- **Skill Gap Analyzer:** Identify missing technical skills and receive learning recommendations.
- **Learning Roadmap:** Generate personalized learning plans and track task completion.
- **AI Interview Preparation:** Practice technical and HR interviews with AI-generated questions.
- **Interview Evaluation:** Receive scores, feedback, strengths, and improvement suggestions.
- **Interview History:** Save, review, and delete completed interview reports.
- **User Authentication:** Secure registration and login using JWT and Argon2.
- **Progress Synchronization:** Store user-specific career progress in MongoDB.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI, Uvicorn |
| Database | MongoDB Atlas, PyMongo |
| Artificial Intelligence | Google Gemini, Groq |
| Authentication | JWT, Argon2 |
| Resume Processing | pypdf |
| API Documentation | Swagger UI, OpenAPI |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[React Frontend]
    B --> C[FastAPI Backend]
    C --> D[JWT Authentication]
    C --> E[Resume Analysis]
    C --> F[Job Matching and Skill Gap]
    C --> G[AI Interview Services]
    C --> H[MongoDB Atlas]
    G --> I[Google Gemini]
    G --> J[Groq AI]
```

## Project Structure

```text
CareerPilot/
|-- backend/
|   |-- app/
|   |   |-- routes/
|   |   |-- services/
|   |   |-- data/
|   |   |-- database.py
|   |   |-- main.py
|   |   |-- test_database.py
|   |-- requirements.txt
|-- frontend/
|   |-- src/
|   |   |-- components/
|   |   |-- context/
|   |   |-- pages/
|   |   |-- utils/
|   |   |-- App.jsx
|   |-- public/
|   |-- package.json
|   |-- .env.example
|-- .env.example
|-- .gitignore
|-- README.md
```

## Prerequisites

- Python 3.12
- Node.js compatible with the project's Vite version
- npm
- MongoDB Atlas account
- Gemini and/or Groq API credentials
- Git

## Local Installation

### 1. Clone the repository

Clone the CareerPilot repository and open its root directory.

### 2. Configure environment variables

Copy the root environment template:

```powershell
Copy-Item .env.example .env
```

Configure your MongoDB connection string, AI API credentials,
supported AI model names, and a strong JWT signing secret.

Generate a secure random JWT secret using Python:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Keep the generated secret private.

### 3. Set up the backend

From the project root:

```powershell
python -m venv backend/venv
.\backend\venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

### 4. Start the backend

```powershell
.\backend\venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Backend URL: http://127.0.0.1:8000

Swagger Documentation: http://127.0.0.1:8000/docs

### 5. Set up the frontend

Open a separate terminal from the project root:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Frontend URL: http://localhost:5173

## API Endpoints

### Authentication

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /auth/register | Register a user |
| POST | /auth/login | Authenticate a user |
| GET | /auth/me | Retrieve current user |

### Resume and Career Analysis

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /resume/upload | Upload and parse a resume |
| POST | /resume/ats-score | Calculate ATS-style score |
| POST | /resume/job-match | Match resume with job description |
| POST | /resume/skill-gap | Identify missing skills |

### Career Progress

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /progress/ | Retrieve career progress |
| PUT | /progress/ | Save career progress |
| GET | /progress/roadmap | Retrieve learning roadmap |
| PUT | /progress/roadmap | Save learning roadmap |

### AI Interview Preparation

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /interview/generate | Generate interview questions |
| POST | /interview/evaluate | Evaluate interview answers |
| POST | /interview/history | Save completed interview |
| GET | /interview/history | Retrieve interview history |
| GET | /interview/history/{id} | Retrieve interview report |
| DELETE | /interview/history/{id} | Delete interview report |

### Health Monitoring

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /health | Backend health status |
| GET | /database/health | MongoDB connectivity status |

## Security Features

- JWT-based authentication.
- Argon2 password hashing.
- Protected backend endpoints.
- User-specific database records.
- Account-level data isolation.
- Environment-based credential management.
- Duplicate interview session prevention using database indexes.

## Testing and Verification

The following checks were performed during development:

- Backend compilation and dependency compatibility.
- MongoDB CRUD operations.
- Authentication and protected endpoint testing.
- Cross-account data isolation.
- Interview history access and deletion protection.
- Frontend production build.
- Backend and frontend dependency vulnerability scans.
- Clean backend environment installation and runtime testing.

## Production Build

```powershell
cd frontend
npm run build
```

## Limitations

- ATS-style scores are heuristic estimates and do not represent
  official commercial ATS results.
- AI-generated feedback may require human verification.
- AI functionality depends on provider availability and API limits.
- Production deployment requires additional security configuration.

## Future Enhancements

- Advanced semantic resume matching.
- Voice-based mock interviews.
- Resume improvement recommendations.
- Job discovery and application tracking.
- Enhanced career analytics.

## Developer

**Kothapally Sai Charan Teja**

B.Tech - Computer Science and Engineering

## Project Status

Core application development and planned local testing completed.
Cloud deployment is pending.
