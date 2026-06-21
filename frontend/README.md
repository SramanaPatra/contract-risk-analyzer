# 📜 The Contract Risk Analyzer

AI-powered legal-literacy tool that analyzes contracts (rental, freelance, insurance, NDAs) and flags risky clauses in plain language — before you sign.

Built for **Elevate 2026** (Ideakode Hackathon).

## Problem

Most people sign contracts without understanding risky clauses, hidden fees, or missing protections. Professional legal review is expensive and inaccessible.

## Solution

Upload a PDF or paste contract text. The AI:
- Scores overall risk (0-100) with a category breakdown (financial, termination fairness, liability, clarity)
- Flags specific risky clauses with severity ratings and plain-language explanations
- Suggests fairer revisions for each clause
- Highlights risky language directly inline in the original document
- Identifies missing standard protections
- Lets you ask follow-up questions about the contract via chat
- Exports a full PDF report

## Tech Stack

- **Frontend:** React (Vite), Framer Motion, Recharts, jsPDF
- **Backend:** Node.js, Express
- **AI:** Groq API (Llama 3.3 70B)
- **PDF Parsing:** pdf-parse

## Setup

### Backend
```bash
cd backend
npm install
# create .env with GROQ_API_KEY=your_key_here
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`

## Disclaimer

This tool provides educational analysis only and is not a substitute for review by a licensed attorney.

## Team

[Your name(s) here]
