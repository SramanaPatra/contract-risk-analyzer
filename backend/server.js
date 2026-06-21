const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { PDFParse } = require('pdf-parse');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

app.get('/', (req, res) => {
  res.json({ status: 'Server running' });
});

app.post('/analyze', upload.single('file'), async (req, res) => {
  try {
    let contractText = '';

    if (req.file) {
      const parser = new PDFParse({ data: req.file.buffer });
      const textResult = await parser.getText();
      contractText = textResult.text;
      await parser.destroy();
    } else if (req.body.text) {
      contractText = req.body.text;
    } else {
      return res.status(400).json({ error: 'No file or text provided' });
    }

    if (!contractText || contractText.trim().length < 50) {
      return res.status(400).json({ error: 'Could not extract readable text. Try a different file or paste text directly.' });
    }

    const truncatedText = contractText.slice(0, 12000);

    const prompt = `You are a legal-literacy assistant. Analyze the following contract text and return a structured JSON response with EXACTLY this format, nothing else:

{
  "risk_score": <integer 1-100, higher = riskier for the signing party>,
  "risk_level": "<Low|Medium|High>",
  "risk_breakdown": {
    "financial_risk": <integer 1-100, risk from fees, payment terms, penalties>,
    "termination_fairness": <integer 1-100, how one-sided termination/exit terms are>,
    "liability_exposure": <integer 1-100, how much liability falls on the signing party>,
    "clarity_transparency": <integer 1-100, how vague or ambiguous the terms are>
  },
  "summary": "<2-3 sentence plain-language overview>",
  "flagged_clauses": [
    {
      "clause_text": "<exact or close excerpt of the risky clause, copied verbatim from the contract>",
      "risk_type": "<short category e.g. Unfair termination, Hidden fee, One-sided liability>",
      "severity": "<High|Medium|Low>",
      "explanation": "<plain-language explanation for a non-lawyer>",
      "suggested_revision": "<a fairer, more balanced version of this clause>"
    }
  ],
  "missing_protections": ["<standard protection this document lacks>"]
}

Rules:
- Return ONLY valid JSON, no markdown formatting, no preamble, no backticks, no explanation outside the JSON.
- "clause_text" MUST be copied verbatim/exactly from the original contract text so it can be matched and highlighted.
- All four "risk_breakdown" scores must be integers 1-100, higher = riskier for the signing party.
- Identify at least 2-5 flagged clauses if any risky language exists.
- Be specific and reference actual contract language where possible.
- This is for educational purposes, not formal legal advice.

Contract text:
${truncatedText}`;

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 2000,
    });

    const responseText = completion.choices[0].message.content;
    const cleanedText = responseText.replace(/```json|```/g, '').trim();

    let analysis;
    try {
      analysis = JSON.parse(cleanedText);
    } catch (parseErr) {
      console.error('JSON parse failed. Raw response:', cleanedText);
      return res.status(500).json({ error: 'AI response could not be parsed. Please try again.' });
    }

    res.json({ ...analysis, contract_text: truncatedText });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.post('/ask', async (req, res) => {
  try {
    const { contract_text, question, history } = req.body;

    if (!contract_text || !question) {
      return res.status(400).json({ error: 'Missing contract text or question.' });
    }

    const chatHistory = (history || [])
      .map(h => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}`)
      .join('\n');

    const prompt = `You are a legal-literacy assistant helping someone understand a contract they uploaded. Answer their question clearly and in plain language, referencing specific clauses from the contract where relevant. Keep your answer concise (3-5 sentences max unless the question needs more detail). Do not give formal legal advice — frame this as educational explanation only.

Contract text:
${contract_text.slice(0, 10000)}

${chatHistory ? `Previous conversation:\n${chatHistory}\n` : ''}
User's question: ${question}

Answer:`;

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      max_tokens: 500,
    });

    const answer = completion.choices[0].message.content.trim();
    res.json({ answer });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));