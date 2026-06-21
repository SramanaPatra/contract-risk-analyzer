import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Upload, FileText, Loader2, ScrollText, Send, Sparkles, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:5000';

const SAMPLE_CONTRACTS = {
  rental: `RENTAL AGREEMENT

This agreement is between Landlord and Tenant. Tenant agrees to pay $1500/month rent due on the 1st of each month. Late payment after 3 days will incur a $200 late fee. Landlord may terminate this lease at any time with 24 hours notice for any reason. Tenant is responsible for all repairs regardless of cause. Security deposit of $3000 is non-refundable under any circumstances. Tenant waives right to dispute any charges. This lease automatically renews for 12 months unless tenant provides 90 days written notice.`,

  freelance: `FREELANCE SERVICES AGREEMENT

This Agreement is entered into between Client and Freelancer.

1. Scope of Work: Freelancer will provide web development services as described in Exhibit A.
2. Payment: Client will pay $5,000 total, due within 90 days of project completion, at Client's sole discretion.
3. Intellectual Property: All work product, including pre-existing tools and frameworks created by Freelancer, becomes the exclusive property of Client upon creation.
4. Termination: Client may terminate this agreement at any time without notice and without payment for work already completed.
5. Confidentiality: Freelancer agrees to a perpetual confidentiality obligation extending indefinitely beyond the contract term.
6. Liability: Freelancer assumes full liability for any and all damages, including indirect and consequential damages, with no cap.
7. Non-Compete: Freelancer agrees not to work with any company in a similar industry for 5 years following this engagement.`,

  fair: `SERVICE AGREEMENT

This Agreement is between Client and Contractor, effective as of the signing date.

1. Payment: Client agrees to pay Contractor $2,000, payable within 15 days of invoice submission.
2. Termination: Either party may terminate this agreement with 14 days written notice. Contractor will be compensated for all work completed up to the termination date.
3. Intellectual Property: Contractor retains ownership of pre-existing tools; newly created deliverables become Client's property upon full payment.
4. Confidentiality: Both parties agree to keep proprietary information confidential for a period of 2 years following termination.
5. Liability: Each party's liability is limited to the total fees paid under this agreement.
6. Dispute Resolution: Any disputes will first be addressed through good-faith negotiation, then mediation if unresolved.`
};

function App() {
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [scrollOpen, setScrollOpen] = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setScrollOpen(true), 150);
    return () => clearTimeout(t);
  }, []);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setPastedText('');
  };

  const handleSampleClick = (key) => {
    setPastedText(SAMPLE_CONTRACTS[key]);
    setFile(null);
  };

  const handleAnalyze = async () => {
    if (!file && !pastedText.trim()) {
      setError('Please upload a PDF or paste contract text.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);
    setChatMessages([]);
    setChatInput('');

    try {
      let response;
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        response = await axios.post(`${API_URL}/analyze`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        response = await axios.post(`${API_URL}/analyze`, { text: pastedText });
      }
      setResult(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAskQuestion = async () => {
    if (!chatInput.trim() || !result?.contract_text) return;
    const question = chatInput.trim();
    const newHistory = [...chatMessages, { role: 'user', content: question }];
    setChatMessages(newHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const response = await axios.post(`${API_URL}/ask`, {
        contract_text: result.contract_text,
        question,
        history: chatMessages,
      });
      setChatMessages([...newHistory, { role: 'assistant', content: response.data.answer }]);
    } catch (err) {
      setChatMessages([...newHistory, { role: 'assistant', content: "I couldn't process that question. Please try again." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAskQuestion();
    }
  };

  const handleExportPDF = () => {
    if (!result) return;

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 48;
    const maxWidth = pageWidth - margin * 2;
    let y = 60;

    const addPageIfNeeded = () => {
      if (y > 760) {
        doc.addPage();
        y = 60;
      }
    };

    const writeWrapped = (text, fontSize, fontStyle, color, lineGap = 14, indent = 0) => {
      doc.setFont('helvetica', fontStyle);
      doc.setFontSize(fontSize);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, maxWidth - indent);
      lines.forEach(line => {
        addPageIfNeeded();
        doc.text(line, margin + indent, y);
        y += lineGap;
      });
    };

    doc.setFont('times', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(74, 46, 31);
    doc.text('The Contract Risk Analyzer', margin, y);
    y += 18;

    doc.setFont('times', 'italic');
    doc.setFontSize(11);
    doc.setTextColor(92, 69, 48);
    doc.text('AI-generated risk report — educational purposes only', margin, y);
    y += 28;

    doc.setDrawColor(184, 134, 11);
    doc.setLineWidth(1.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 30;

    doc.setFont('times', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(139, 30, 30);
    doc.text(`Risk Score: ${result.risk_score}/100  —  ${result.risk_level} Risk`, margin, y);
    y += 26;

    writeWrapped(result.summary || '', 11, 'normal', [43, 27, 18], 15);
    y += 16;

    if (result.risk_breakdown) {
      writeWrapped('Risk Breakdown', 13, 'bold', [74, 46, 31], 16);
      y += 4;
      const labels = {
        financial_risk: 'Financial Risk',
        termination_fairness: 'Termination Fairness',
        liability_exposure: 'Liability Exposure',
        clarity_transparency: 'Clarity & Transparency',
      };
      Object.entries(result.risk_breakdown).forEach(([key, value]) => {
        addPageIfNeeded();
        writeWrapped(`${labels[key] || key}: ${value}/100`, 10.5, 'normal', [92, 69, 48], 14);
      });
      y += 14;
    }

    doc.setDrawColor(201, 173, 126);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 24;

    writeWrapped('I. Flagged Clauses', 14, 'bold', [74, 46, 31], 18);
    y += 6;

    (result.flagged_clauses || []).forEach((clause, i) => {
      addPageIfNeeded();
      writeWrapped(`${i + 1}. ${clause.risk_type}  [${clause.severity || 'Medium'}]`, 11.5, 'bold', [139, 30, 30], 15);
      writeWrapped(`"${clause.clause_text}"`, 10.5, 'italic', [43, 27, 18], 14, 10);
      writeWrapped(clause.explanation, 10, 'normal', [92, 69, 48], 13, 10);
      if (clause.suggested_revision) {
        writeWrapped(`Suggested revision: ${clause.suggested_revision}`, 10, 'normal', [47, 111, 78], 13, 10);
      }
      y += 14;
    });

    doc.setDrawColor(201, 173, 126);
    doc.setLineWidth(0.5);
    addPageIfNeeded();
    doc.line(margin, y, pageWidth - margin, y);
    y += 24;

    writeWrapped('II. Missing from this Document', 14, 'bold', [74, 46, 31], 18);
    y += 4;
    (result.missing_protections || []).forEach(item => {
      writeWrapped(`• ${item}`, 10.5, 'normal', [92, 69, 48], 14, 10);
    });

    y += 20;
    addPageIfNeeded();
    writeWrapped('This report provides educational analysis only and is not a substitute for review by a licensed attorney.', 9, 'italic', [120, 100, 80], 12);

    doc.save('contract-risk-report.pdf');
  };

  const riskClass = (level) => {
    if (level === 'High') return 'risk-high';
    if (level === 'Medium') return 'risk-medium';
    return 'risk-low';
  };

  const severityClass = (severity) => `sev-${(severity || 'Medium').toLowerCase()}`;

  const formatBreakdown = (breakdown) => {
    if (!breakdown) return [];
    const labels = {
      financial_risk: 'Financial Risk',
      termination_fairness: 'Termination Fairness',
      liability_exposure: 'Liability Exposure',
      clarity_transparency: 'Clarity & Transparency',
    };
    return Object.entries(breakdown).map(([key, value]) => ({
      name: labels[key] || key,
      score: value,
    }));
  };

  const barColor = (score) => {
    if (score >= 65) return '#8B1E1E';
    if (score >= 35) return '#9C6B30';
    return '#2F6F4E';
  };

  const renderHighlightedContract = (text, clauses) => {
    if (!text || !clauses || clauses.length === 0) return text;
    const matches = [];
    clauses.forEach((clause, idx) => {
      const needle = clause.clause_text?.trim();
      if (!needle || needle.length < 8) return;
      const start = text.indexOf(needle);
      if (start !== -1) matches.push({ start, end: start + needle.length, idx, severity: clause.severity || 'Medium' });
    });
    if (matches.length === 0) return text;
    matches.sort((a, b) => a.start - b.start);
    const segments = [];
    let cursor = 0;
    matches.forEach((m, i) => {
      if (m.start < cursor) return;
      if (m.start > cursor) segments.push(<span key={`plain-${i}`}>{text.slice(cursor, m.start)}</span>);
      segments.push(
        <mark
          key={`hl-${i}`}
          className={`hl sev-${m.severity.toLowerCase()}`}
          onClick={() => document.getElementById(`clause-${m.idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
        >
          {text.slice(m.start, m.end)}
        </mark>
      );
      cursor = m.end;
    });
    if (cursor < text.length) segments.push(<span key="plain-end">{text.slice(cursor)}</span>);
    return segments;
  };

  return (
    <div className="app">
      <div className="rollers-wrap">
        <div className="roller roller-top" />

        <motion.div
          className="scroll-body"
          initial={{ scaleY: 0.05, opacity: 0 }}
          animate={scrollOpen ? { scaleY: 1, opacity: 1 } : {}}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: 'top' }}
        >
          <div className="parchment-grain" />

          <motion.header
            className="masthead"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.6 }}
          >
            <div className="eyebrow">✦ Document Review · AI Reading ✦</div>
            <h1>The Contract Risk Analyzer</h1>
            <p className="dek">Lay your agreement upon the scroll. Every risky clause shall be marked, explained, and rendered in plain tongue — before you sign.</p>
          </motion.header>

          <div className="disclaimer">
            For educational purposes only — not a substitute for a licensed attorney's review.
          </div>

          <section className="intake">
            <div className="intake-grid">
              <label className="upload-box">
                <Upload size={26} strokeWidth={1.5} />
                <span className="upload-label">Drop a PDF contract</span>
                <span className="upload-sub">rental, freelance, insurance, NDA...</span>
                <input type="file" accept=".pdf" onChange={handleFileChange} hidden />
                {file && <span className="filename"><FileText size={14} /> {file.name}</span>}
              </label>

              <div className="paste-box">
                <div className="sample-buttons">
                  <span className="sample-label">Try a sample:</span>
                  <button type="button" className="sample-btn" onClick={() => handleSampleClick('rental')}>Rental (risky)</button>
                  <button type="button" className="sample-btn" onClick={() => handleSampleClick('freelance')}>Freelance (risky)</button>
                  <button type="button" className="sample-btn" onClick={() => handleSampleClick('fair')}>Service (fair)</button>
                </div>
                <textarea
                  placeholder="Paste contract text here..."
                  value={pastedText}
                  onChange={(e) => { setPastedText(e.target.value); setFile(null); }}
                  rows={6}
                />
              </div>
            </div>

            <motion.button
              onClick={handleAnalyze}
              disabled={loading}
              className="seal-btn"
              whileHover={!loading ? { scale: 1.03 } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
            >
              {loading ? (
                <><Loader2 className="spin" size={17} /> Reading the fine print...</>
              ) : (
                <>Analyze this Contract</>
              )}
            </motion.button>

            {error && <p className="error">{error}</p>}
          </section>

          <AnimatePresence>
            {result && (
              <motion.section
                className="results"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              >
                <div className="seal-divider" />

                <motion.div
                  className="verdict"
                  initial={{ opacity: 0, scale: 0.7, rotate: -15 }}
                  animate={{ opacity: 1, scale: 1, rotate: -6 }}
                  transition={{ delay: 0.2, duration: 0.6, type: 'spring' }}
                >
                  <div className={`wax-seal ${riskClass(result.risk_level)}`}>
                    <div className="wax-crack" />
                    <div className="wax-score">{result.risk_score}</div>
                    <div className="wax-label">{result.risk_level} Risk</div>
                  </div>
                </motion.div>
                <p className="summary">{result.summary}</p>

                <div className="export-row">
                  <button className="export-btn" onClick={handleExportPDF}>
                    <Download size={15} /> Download Report (PDF)
                  </button>
                </div>

                {result.risk_breakdown && (
                  <>
                    <div className="section-label">Risk Breakdown</div>
                    <div className="breakdown-chart">
                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart
                          data={formatBreakdown(result.risk_breakdown)}
                          layout="vertical"
                          margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
                        >
                          <XAxis type="number" domain={[0, 100]} hide />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={150}
                            tick={{ fontFamily: 'Inter', fontSize: 12, fill: '#5C4530' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: 'rgba(184,134,11,0.08)' }}
                            contentStyle={{ fontFamily: 'Inter', fontSize: 12, border: '1px solid #C9AD7E', background: '#F2E6CC' }}
                          />
                          <Bar dataKey="score" radius={[0, 4, 4, 0]} barSize={18}>
                            {formatBreakdown(result.risk_breakdown).map((entry, index) => (
                              <Cell key={index} fill={barColor(entry.score)} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                )}

                {result.contract_text && (
                  <>
                    <div className="section-label">
                      <ScrollText size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />
                      Original document, annotated
                    </div>
                    <div className="annotated-doc">
                      {renderHighlightedContract(result.contract_text, result.flagged_clauses)}
                    </div>
                  </>
                )}

                <div className="section-label"><span className="section-number">I.</span> Flagged Clauses</div>
                <div className="clauses">
                  {result.flagged_clauses?.map((clause, i) => (
                    <motion.div
                      key={i}
                      id={`clause-${i}`}
                      className="clause-card"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08, duration: 0.45 }}
                      whileHover={{ y: -2 }}
                    >
                      <div className={`clause-bar ${severityClass(clause.severity)}`} />
                      <div className="clause-body">
                        <div className="clause-header">
                          <div className="clause-type">{clause.risk_type}</div>
                          <span className={`severity-tag ${severityClass(clause.severity)}`}>{clause.severity || 'Medium'}</span>
                        </div>
                        <p className="clause-text">"{clause.clause_text}"</p>
                        <p className="clause-explanation">{clause.explanation}</p>
                        {clause.suggested_revision && (
                          <div className="suggestion">
                            <span className="suggestion-label">Suggested revision</span>
                            <p>{clause.suggested_revision}</p>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>

                <div className="section-label"><span className="section-number">II.</span> Missing from this Document</div>
                <ul className="missing-list">
                  {result.missing_protections?.map((item, i) => <li key={i}>{item}</li>)}
                </ul>

                <div className="section-label">
                  <Sparkles size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />
                  Consult the Counsel
                </div>
                <div className="genie-row">
                  <motion.div
                    className="genie-avatar"
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <motion.div
                      className="genie-glow"
                      animate={chatLoading ? { opacity: [0.4, 0.9, 0.4], scale: [1, 1.15, 1] } : { opacity: 0.5 }}
                      transition={chatLoading ? { duration: 1, repeat: Infinity } : {}}
                    />
                    <Sparkles size={28} strokeWidth={1.5} />
                  </motion.div>

                  <div className="chat-box">
                    <div className="chat-messages">
                      {chatMessages.length === 0 && (
                        <p className="chat-empty">"I have reviewed your contract. Ask me anything and I will explain it in plain language."</p>
                      )}
                      {chatMessages.map((msg, i) => (
                        <motion.div
                          key={i}
                          className={`chat-msg ${msg.role}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <span className="chat-msg-label">{msg.role === 'user' ? 'You' : 'Counsel'}</span>
                          <p>{msg.content}</p>
                        </motion.div>
                      ))}
                      {chatLoading && (
                        <div className="chat-msg assistant">
                          <span className="chat-msg-label">Counsel</span>
                          <p className="chat-typing"><Loader2 className="spin" size={13} /> Consulting the scroll...</p>
                        </div>
                      )}
                    </div>
                    <div className="chat-input-row">
                      <textarea
                        className="chat-input"
                        placeholder="Ask a question about this contract..."
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={handleChatKeyDown}
                        rows={1}
                      />
                      <button className="chat-send" onClick={handleAskQuestion} disabled={chatLoading || !chatInput.trim()}>
                        <Send size={16} />
                      </button>
                    </div>
                  </div>
                </div>

              </motion.section>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="roller roller-bottom" />
      </div>
    </div>
  );
}

export default App;