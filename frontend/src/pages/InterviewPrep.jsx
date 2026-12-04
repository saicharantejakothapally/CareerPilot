import { apiFetch } from "../utils/api.js";

import { useEffect, useRef, useState } from "react";
import { useCareer } from "../context/CareerContext.jsx";
import "./InterviewPrep.css";
import "./PageTheme.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const technicalQuestions = [
  "What is the difference between a list and a tuple in Python?",
  "What are Python decorators and why are they used?",
  "Explain the difference between SQL JOIN types.",
  "What is REST API and how does it work?",
  "What is the difference between MongoDB and a relational database?",
];

const hrQuestions = [
  "Tell me about yourself.",
  "Why should we hire you?",
  "What are your strengths and weaknesses?",
  "Where do you see yourself in five years?",
  "Why do you want to join our company?",
];

const roles = [
  "Python Developer",
  "Python Backend Developer",
  "Software Developer",
  "Full Stack Developer",
  "Data Analyst",
  "Machine Learning Engineer",
  "AI Engineer",
  "Frontend Developer",
  "Backend Developer",
];

function normalizeFeedback(value) {
  if (Array.isArray(value)) {
    return value.filter(
      (item) => typeof item === "string" && item.trim()
    );
  }

  if (typeof value === "string" && value.trim()) {
    return [value];
  }

  return [];
}

function getScoreLabel(score) {
  if (score >= 9) return "Excellent";
  if (score >= 8) return "Very Good";
  if (score >= 6) return "Good";
  if (score >= 4) return "Needs Improvement";
  return "Needs More Practice";
}

function isAIProvider(source) {
  return source === "gemini" || source === "groq";
}

function getSourceLabel(source) {
  if (source === "gemini") return "Gemini AI";
  if (source === "groq") return "Groq AI";
  if (source === "practice") return "General Practice";
  if (source === "rule_based") return "Rule-based Evaluation";
  return "Unknown";
}

function getFallbackMessage(reason) {
  const messages = {
    MODEL_UNAVAILABLE:
      "Gemini is temporarily unavailable.",
    RATE_LIMIT:
      "Gemini API quota has been reached.",
    AI_TIMEOUT:
      "Gemini took too long to respond.",
    INVALID_RESPONSE:
      "Gemini returned an invalid response.",
    AI_REQUEST_FAILED:
      "The AI request could not be completed.",
    ALL_AI_PROVIDERS_FAILED:
      "Both Gemini and Groq could not complete the request.",
    MODEL_NOT_FOUND: "Gemini model was not found.",
    MISSING_API_KEY: "Gemini API key is missing.",
    INVALID_API_KEY: "Gemini API key is invalid.",
    INVALID_QUESTION_COUNT: "Gemini returned too few questions.",
    AI_EVALUATION_FAILED:
      "AI evaluation is temporarily unavailable.",
  };

  return messages[reason] ||
    "AI evaluation could not be completed.";
}

async function postJSON(path, payload, timeout = 60000) {
  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    timeout
  );

  try {
    const response = await apiFetch(`${API_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail?.message ||
          (typeof data.detail === "string"
            ? data.detail
            : `Request failed (${response.status})`)
      );
    }

    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        "The request timed out. Please try again."
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Unable to connect to the backend. Make sure FastAPI is running."
      );
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// ==========================================
// SCORE CARD COMPONENT
// ==========================================

function ScoreCard({ title, score }) {
  const numericScore = Number(score);

  const valid =
    score !== null &&
    score !== undefined &&
    Number.isFinite(numericScore) &&
    numericScore >= 0 &&
    numericScore <= 10;

  const color = !valid
    ? "#64748b"
    : numericScore >= 8
    ? "#22c55e"
    : numericScore >= 6
    ? "#3b82f6"
    : numericScore >= 4
    ? "#f59e0b"
    : "#ef4444";

  return (
    <div className="evaluation-score-card">
      <h2>{title}</h2>

      <strong>
        {valid ? `${numericScore}/10` : "N/A"}
      </strong>

      <div
        style={{
          height: 8,
          borderRadius: 20,
          background: "rgba(148, 163, 184, 0.2)",
          marginTop: 14,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${valid ? numericScore * 10 : 0}%`,
            background: color,
            borderRadius: 20,
            transition: "width 0.4s ease",
          }}
        />
      </div>
    </div>
  );
}

// ==========================================
// FEEDBACK COMPONENT
// ==========================================

function FeedbackList({ title, items, emptyText, symbol }) {
  return (
    <div className="feedback-section">
      <h3>{title}</h3>

      <ul className="feedback-list">
        {items.length > 0 ? (
          items.map((item, index) => (
            <li key={index}>
              {symbol} {item}
            </li>
          ))
        ) : (
          <li>{emptyText}</li>
        )}
      </ul>
    </div>
  );
}

// ==========================================
// MAIN INTERVIEW COMPONENT
// ==========================================


function InterviewHistory() {
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadHistory() {
      setLoading(true);
      setError("");

      try {
        const response = await apiFetch("/interview/history", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load interview history.");
        }

        const data = await response.json();

        if (active) {
          setHistory(
            Array.isArray(data.interviews)
              ? data.interviews
              : []
          );
        }
      } catch (err) {
        if (active && err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadHistory();

    return () => {
      active = false;
      controller.abort();
    };
  }, [refresh]);

  async function viewReport(id) {
    setBusy(true);
    setError("");

    try {
      const response = await apiFetch(
        `/interview/history/${id}`
      );

      if (!response.ok) {
        throw new Error("Unable to load interview report.");
      }

      setSelected(await response.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteReport(id) {
    if (!window.confirm(
      "Permanently delete this interview report?"
    )) return;

    setBusy(true);
    setError("");

    try {
      const response = await apiFetch(
        `/interview/history/${id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Unable to delete interview report.");
      }

      setHistory(previous =>
        previous.filter(item => item.id !== id)
      );

      setSelected(previous =>
        previous?.id === id ? null : previous
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function formatDate(value) {
    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleString();
  }

  return (
    <div className="interview-setup-card">
      <h2>Interview History</h2>

      <p>
        Review your previous interview sessions and track
        your performance.
      </p>

      <button
        type="button"
        className="back-setup-button"
        disabled={loading || busy}
        onClick={() => setRefresh(value => value + 1)}
        style={{ marginBottom: 20 }}
      >
        Refresh History
      </button>

      {error && (
        <div className="interview-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <p>Loading interview history...</p>
      ) : history.length === 0 ? (
        <p>No completed interviews saved yet.</p>
      ) : (
        <>
          <div className="evaluation-score-grid">
            <div className="evaluation-score-card">
              <h2>Saved Interviews</h2>
              <strong>{history.length}</strong>
            </div>

            <ScoreCard
              title="Average Interview Score"
              score={(
                history.reduce(
                  (sum, item) =>
                    sum + Number(item.overall_score),
                  0
                ) / history.length
              ).toFixed(1)}
            />

            <ScoreCard
              title="Best Interview Score"
              score={Math.max(
                ...history.map(
                  item => Number(item.overall_score)
                )
              )}
            />
          </div>

          {history.map(item => (
            <div
              key={item.id}
              className="interview-question-card"
              style={{ marginTop: 15 }}
            >
              <h3>{item.role}</h3>

              <p>
                {item.interview_type} | {item.difficulty}
              </p>

              <p>{formatDate(item.created_at)}</p>

              <p>
                Questions: {item.total_questions}
              </p>

              <p>
                Overall Score: {item.overall_score}/10
              </p>

              <p>
                Provider: {getSourceLabel(item.question_source)}
              </p>

              <div
                className="interview-actions"
                style={{ marginTop: 12 }}
              >
                <button
                  type="button"
                  className="interview-next-button"
                  disabled={busy}
                  onClick={() => viewReport(item.id)}
                >
                  View Report
                </button>

                <button
                  type="button"
                  className="back-setup-button"
                  disabled={busy}
                  onClick={() => deleteReport(item.id)}
                  style={{ color: "#ef4444" }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </>
      )}

      {selected && (
        <div style={{ marginTop: 25 }}>
          <h2>Saved Interview Report</h2>

          <p>
            {selected.role} | {selected.interview_type}
          </p>

          <p>{formatDate(selected.created_at)}</p>

          <ScoreCard
            title="Overall Score"
            score={selected.overall_score}
          />

          {(selected.questions || []).map((item, index) => (
            <div
              key={index}
              className="interview-question-card"
              style={{ marginTop: 20, overflowWrap: "anywhere" }}
            >
              <h3>Question {index + 1}</h3>

              <p>{item.question}</p>

              <h3>Your Answer</h3>
              <p style={{ whiteSpace: "pre-wrap" }}>
                {item.answer}
              </p>

              <div className="evaluation-score-grid">
                <ScoreCard
                  title="Overall Score"
                  score={item.score}
                />

                <ScoreCard
                  title="Technical Accuracy"
                  score={item.technical_accuracy}
                />

                <ScoreCard
                  title="Completeness"
                  score={item.completeness}
                />

                <ScoreCard
                  title="Communication"
                  score={item.communication}
                />
              </div>

              <p>
                Evaluated by:{" "}
                {getSourceLabel(item.evaluation_source)}
              </p>

              <FeedbackList
                title="Strengths"
                items={normalizeFeedback(item.strengths)}
                symbol="+"
                emptyText="No strengths recorded."
              />

              <FeedbackList
                title="Improvements"
                items={normalizeFeedback(item.improvements)}
                symbol="-"
                emptyText="No improvements recorded."
              />

              <FeedbackList
                title="Matched Concepts"
                items={normalizeFeedback(item.matched_concepts)}
                symbol="+"
                emptyText="No concepts recorded."
              />

              {item.suggested_answer && (
                <div className="feedback-section">
                  <h3>Suggested Answer</h3>
                  <p>{item.suggested_answer}</p>
                </div>
              )}

              {item.follow_up_question && (
                <div className="feedback-section">
                  <h3>Follow-up Question</h3>
                  <p>{item.follow_up_question}</p>
                </div>
              )}
            </div>
          ))}

          <button
            type="button"
            className="back-setup-button"
            onClick={() => setSelected(null)}
            style={{ marginTop: 20 }}
          >
            Close Report
          </button>
        </div>
      )}
    </div>
  );
}

function InterviewPrep() {
  const { careerData, updateCareerData } = useCareer();

  const [role, setRole] = useState("Python Developer");
  const [questionType, setQuestionType] =
    useState("Technical");

  const [difficulty, setDifficulty] = useState("Medium");
  const [count, setCount] = useState(5);
  const [jobDescription, setJobDescription] = useState("");

  const [questions, setQuestions] = useState([]);
  const [questionSource, setQuestionSource] = useState("");

  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);

  const [answers, setAnswers] = useState({});
  const [evaluations, setEvaluations] = useState({});

  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const submittingRef = useRef(false);
  const generatingRef = useRef(false);

  const historySessionRef = useRef(null);
  const historySavingRef = useRef(false);

  const [historySaving, setHistorySaving] = useState(false);
  const [historySaved, setHistorySaved] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const question = questions[currentQuestion];
  const currentText = question?.question || "";

  const answer = answers[currentQuestion] || "";
  const evaluation = evaluations[currentQuestion] || null;

  const results = Object.values(evaluations);
  const completedCount = results.length;

  const allAnswered =
    questions.length > 0 &&
    completedCount === questions.length;

  const sessionAverage = completedCount
    ? (
        results.reduce(
          (sum, item) => sum + Number(item.score || 0),
          0
        ) / completedCount
      ).toFixed(1)
    : "0.0";

  const aiEvaluatedCount = results.filter(
    (item) => isAIProvider(item.evaluation_source)
  ).length;

  const ruleEvaluatedCount = results.filter(
    (item) => item.evaluation_source === "rule_based"
  ).length;

  const interviewScores = Array.isArray(
    careerData?.interviewScores
  )
    ? careerData.interviewScores
    : [];

  const totalAttempts =
    Number(careerData?.interviewAttempts) || 0;

  const historicalAverage = interviewScores.length
    ? (
        interviewScores.reduce(
          (sum, score) => sum + Number(score || 0),
          0
        ) / interviewScores.length
      ).toFixed(1)
    : "0.0";

  const sessionStrengths = [
    ...new Set(
      results.flatMap((item) =>
        normalizeFeedback(item.strengths)
      )
    ),
  ];

  const sessionImprovements = [
    ...new Set(
      results.flatMap((item) =>
        normalizeFeedback(item.improvements)
      )
    ),
  ];

  const sessionConcepts = [
    ...new Set(
      results.flatMap((item) =>
        normalizeFeedback(item.matched_concepts)
      )
    ),
  ];

  function getAverageMetric(field) {
    const values = results
      .map((item) => item[field])
      .filter(
        (value) =>
          value !== null &&
          value !== undefined &&
          Number.isFinite(Number(value))
      )
      .map(Number);

    if (!values.length) return null;

    return Number(
      (
        values.reduce((sum, value) => sum + value, 0) /
        values.length
      ).toFixed(1)
    );
  }

  // ==========================================
  // PRACTICE QUESTION FALLBACK
  // ==========================================

  function getFallbackQuestions() {
    const items =
      questionType === "HR"
        ? hrQuestions
        : technicalQuestions;

    return items.slice(0, count).map((text) => ({
      question: text,
      topic: questionType === "HR"
        ? "General HR"
        : "General Technical",
      difficulty: "Practice",
    }));
  }

  function initializeInterview(items, source) {
    historySessionRef.current = crypto.randomUUID();
    setHistorySaved(false);
    setHistoryError("");
    setQuestions(items);
    setQuestionSource(source);
    setCurrentQuestion(0);
    setAnswers({});
    setEvaluations({});
    setFinished(false);
    setStarted(true);
    setError("");
  }

  // ==========================================
  // GENERATE INTERVIEW QUESTIONS
  // ==========================================

  async function startInterview(useFallback = false) {
    if (generatingRef.current) return;

    generatingRef.current = true;

    setGenerating(true);
    setError("");
    setNotice("");

    try {
      if (useFallback) {
        initializeInterview(
          getFallbackQuestions(),
          "practice"
        );

        setNotice(
          "Practice mode is active. These predefined questions may not match your selected role or difficulty."
        );

        return;
      }

      const data = await postJSON(
        "/interview/generate",
        {
          role,
          interview_type: questionType,
          difficulty,
          count,
          resume_skills: [],
          job_description: jobDescription,
        },
        60000
      );

      if (!Array.isArray(data.questions)) {
        throw new Error(
          "Invalid question format received from backend."
        );
      }

      const generated = data.questions
        .map((item) =>
          typeof item === "string"
            ? {
                question: item,
                topic: questionType,
                difficulty,
              }
            : item
        )
        .filter(
          (item) =>
            item &&
            typeof item.question === "string" &&
            item.question.trim()
        );

      if (!generated.length) {
        throw new Error(
          "No valid questions were generated."
        );
      }

      if (!isAIProvider(data.source)) {
        throw new Error("Unknown AI provider returned by backend.");
      }

      initializeInterview(generated, data.source);

      setNotice(
        `${generated.length} AI interview questions generated successfully using ${getSourceLabel(data.source)}.` +
        (data.source === "groq" && data.fallback_reason
          ? ` ${getFallbackMessage(data.fallback_reason)} Automatically switched to Groq AI.`
          : "")
      );
    } catch (err) {
      initializeInterview(
        getFallbackQuestions(),
        "practice"
      );

      setNotice(
        `AI question generation was unavailable: ${err.message} ` +
          "General practice questions have been loaded instead."
      );
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }

  // ==========================================
  // ANSWER INPUT
  // ==========================================

  function changeAnswer(value) {
    setAnswers((previous) => ({
      ...previous,
      [currentQuestion]: value,
    }));

    setError("");
  }

  // ==========================================
  // HYBRID AI ANSWER EVALUATION
  // ==========================================

  async function submitAnswer() {
    if (
      submittingRef.current ||
      evaluating ||
      evaluation ||
      !currentText
    ) {
      return;
    }

    if (!answer.trim()) {
      setError(
        "Please enter your answer before submitting."
      );

      return;
    }

    submittingRef.current = true;
    setEvaluating(true);
    setError("");

    try {
      const data = await postJSON(
        "/interview/evaluate",
        {
          question: currentText,
          answer: answer.trim(),
          role,
          interview_type: questionType,
        },
        60000
      );

      const result = data.evaluation;

      if (
        !result ||
        typeof result !== "object"
      ) {
        throw new Error(
          "Invalid evaluation received from backend."
        );
      }

      const score = Number(result.score);

      if (
        result.score === null ||
        result.score === undefined ||
        !Number.isFinite(score) ||
        score < 0 ||
        score > 10
      ) {
        throw new Error(
          "Invalid interview score received."
        );
      }

      const normalized = {
        ...result,

        score,

        strengths: normalizeFeedback(
          result.strengths
        ),

        improvements: normalizeFeedback(
          result.improvements
        ),

        matched_concepts: normalizeFeedback(
          result.matched_concepts
        ),

        suggested_answer:
          typeof result.suggested_answer === "string"
            ? result.suggested_answer
            : "",

        follow_up_question:
          typeof result.follow_up_question === "string"
            ? result.follow_up_question
            : "",

        evaluation_source:
          result.evaluation_source ||
          data.source ||
          "unknown",

        fallback_reason:
          data.fallback_reason || result.fallback_reason || "",

        submitted_answer: answer.trim(),
      };

      setEvaluations((previous) => ({
        ...previous,
        [currentQuestion]: normalized,
      }));

      // Save performance in CareerContext.

      const oldScores = Array.isArray(
        careerData?.interviewScores
      )
        ? careerData.interviewScores
        : [];

      const oldAttempts =
        Number(careerData?.interviewAttempts) || 0;

      if (typeof updateCareerData === "function") {
        updateCareerData({
          interviewScore: score,

          interviewAttempts: oldAttempts + 1,

          interviewScores: [
            ...oldScores,
            score,
          ],

          interviewStrengths:
            normalized.strengths,

          interviewImprovements:
            normalized.improvements,
        });
      }
    } catch (err) {
      setError(
        `${err.message} Your answer has been preserved. You can retry evaluation.`
      );
    } finally {
      submittingRef.current = false;
      setEvaluating(false);
    }
  }

  // ==========================================
  // INTERVIEW NAVIGATION
  // ==========================================

  function goToQuestion(index) {
    if (
      evaluating ||
      index < 0 ||
      index >= questions.length
    ) {
      return;
    }

    setCurrentQuestion(index);
    setError("");
  }

  async function saveCompletedInterview() {
    if (
      !allAnswered ||
      historySaved ||
      historySavingRef.current
    ) return;

    historySavingRef.current = true;
    setHistorySaving(true);
    setHistoryError("");

    try {
      const payload = {
        session_id: historySessionRef.current,
        role,
        interview_type: questionType,
        difficulty,
        question_source: questionSource,
        total_questions: questions.length,

        questions: questions.map((item, index) => {
          const result = evaluations[index];

          return {
            question: item.question,
            answer: result.submitted_answer,
            score: Number(result.score),
            technical_accuracy: Number(result.technical_accuracy),
            completeness: Number(result.completeness),
            communication: Number(result.communication),
            strengths: normalizeFeedback(result.strengths),
            improvements: normalizeFeedback(result.improvements),
            matched_concepts: normalizeFeedback(result.matched_concepts),
            suggested_answer: result.suggested_answer || "",
            follow_up_question: result.follow_up_question || "",
            evaluation_source: result.evaluation_source,
          };
        }),
      };

      await postJSON("/interview/history", payload, 30000);
      setHistorySaved(true);

    } catch (err) {
      setHistoryError(err.message || "Unable to save interview.");
    } finally {
      historySavingRef.current = false;
      setHistorySaving(false);
    }
  }

  function finishInterview() {
    if (evaluating) return;

    setFinished(true);
    setError("");

    if (allAnswered) {
      saveCompletedInterview();
    }
  }

  function backToSetup() {
    if (evaluating || generating || historySavingRef.current) return;

    setStarted(false);
    setFinished(false);
    setQuestions([]);
    setAnswers({});
    setEvaluations({});
    setCurrentQuestion(0);
    setError("");
    setNotice("");
  }

  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (
    <div className="interview-page">

      {/* PAGE HEADER */}

      <div className="interview-header">
        <div className="interview-badge">
          🎯 AI Interview Coach
        </div>

        <h1>Interview Preparation</h1>

        <p>
          Practice personalized interview questions,
          receive intelligent feedback, and improve
          your interview performance.
        </p>
      </div>

      {/* INTERVIEW SETUP */}

      {!started && (
        <>
          <div className="interview-setup-card">

            <h2>Start Your Interview</h2>

            <p>
              Customize your interview for your target
              job role and experience level.
            </p>

            <div className="interview-form">

              {/* TARGET ROLE */}

              <div className="interview-form-group">
                <label htmlFor="interview-role">
                  Target Role
                </label>

                <select
                  id="interview-role"
                  value={role}
                  disabled={generating}
                  onChange={(e) =>
                    setRole(e.target.value)
                  }
                >
                  {roles.map((item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              {/* INTERVIEW TYPE */}

              <div className="interview-form-group">
                <label htmlFor="interview-type">
                  Interview Type
                </label>

                <select
                  id="interview-type"
                  value={questionType}
                  disabled={generating}
                  onChange={(e) =>
                    setQuestionType(e.target.value)
                  }
                >
                  <option>Technical</option>
                  <option>HR</option>
                </select>
              </div>

              {/* DIFFICULTY */}

              <div className="interview-form-group">
                <label htmlFor="interview-difficulty">
                  Difficulty
                </label>

                <select
                  id="interview-difficulty"
                  value={difficulty}
                  disabled={generating}
                  onChange={(e) =>
                    setDifficulty(e.target.value)
                  }
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </div>

              {/* QUESTION COUNT */}

              <div className="interview-form-group">
                <label htmlFor="interview-count">
                  Number of Questions
                </label>

                <select
                  id="interview-count"
                  value={count}
                  disabled={generating}
                  onChange={(e) =>
                    setCount(Number(e.target.value))
                  }
                >
                  <option value={3}>3 Questions</option>
                  <option value={5}>5 Questions</option>
                </select>
              </div>

            </div>

            {/* JOB DESCRIPTION */}

            <div className="interview-form-group">
              <label htmlFor="interview-job-description">
                Job Description (Optional)
              </label>

              <textarea
                id="interview-job-description"
                value={jobDescription}
                disabled={generating}
                onChange={(e) =>
                  setJobDescription(e.target.value)
                }
                placeholder="Paste the job description to generate more relevant interview questions..."
                maxLength={4000}
                rows={5}
              />

              <small>
                {jobDescription.length}/4000 characters
              </small>
            </div>

            {/* INFORMATION */}

            <div className="interview-info-box">
              <h3>✨ What to Expect</h3>

              <p>
                AI-generated interview questions,
                detailed answer evaluation, technical
                feedback, suggested answers, follow-up
                questions and a final performance report.
              </p>

              <p>
                If Gemini is unavailable, CareerPilot automatically
                switches to Groq AI. If both providers fail,
                supported answers can be evaluated using the
                local rule-based system.
              </p>
            </div>

            {error && (
              <div
                className="interview-error"
                role="alert"
              >
                {error}
              </div>
            )}

            {generating && (
              <div
                className="interview-info-box"
                role="status"
              >
                Generating your interview questions.
                Please wait...
              </div>
            )}

            <button
              type="button"
              className="interview-start-button"
              onClick={() => startInterview(false)}
              disabled={generating}
            >
              {generating
                ? "Generating AI Questions..."
                : "Generate AI Interview →"}
            </button>

            <button
              type="button"
              className="back-setup-button"
              onClick={() => startInterview(true)}
              disabled={generating}
              style={{ marginTop: 12 }}
            >
              Use Practice Questions
            </button>

          </div>

          {/* HISTORICAL PERFORMANCE */}

          {totalAttempts > 0 && (
            <div className="interview-setup-card">

              <h2>Your Interview Performance</h2>

              <div className="evaluation-score-grid">

                <ScoreCard
                  title="Latest Score"
                  score={careerData?.interviewScore}
                />

                <div className="evaluation-score-card">
                  <h2>Evaluated Answers</h2>
                  <strong>{totalAttempts}</strong>
                </div>

                <ScoreCard
                  title="Average Score"
                  score={
                    interviewScores.length
                      ? historicalAverage
                      : null
                  }
                />

              </div>

            </div>
          )}
        </>
      )}

      {!started && <InterviewHistory />}

      {/* ACTIVE INTERVIEW SESSION */}

      {started && !finished && question && (
        <div className="interview-session">

          {notice && (
            <div
              className="interview-info-box"
              role="status"
            >
              {notice}
            </div>
          )}

          {/* INTERVIEW PROGRESS */}

          <div className="interview-progress-wrapper">

            <div className="interview-progress-top">

              <span>
                Question {currentQuestion + 1} of{" "}
                {questions.length}
              </span>

              <span>
                {questionType} ·{" "}
                {isAIProvider(questionSource)
                  ? `${difficulty} · ${getSourceLabel(questionSource)}`
                  : "Practice"}
              </span>

            </div>

            <div className="interview-progress-bar">
              <div
                className="interview-progress-fill"
                style={{
                  width: `${
                    (completedCount / questions.length) *
                    100
                  }%`,
                }}
              />
            </div>

            <p>
              Evaluated {completedCount} of{" "}
              {questions.length} questions.
            </p>

          </div>

          {/* QUESTION NAVIGATOR */}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 20,
            }}
          >
            {questions.map((item, index) => (
              <button
                key={index}
                type="button"
                onClick={() => goToQuestion(index)}
                disabled={evaluating}
                aria-label={`Go to question ${index + 1}`}
                aria-current={
                  currentQuestion === index
                    ? "step"
                    : undefined
                }
                style={{
                  padding: "10px 16px",
                  borderRadius: 10,
                  border:
                    currentQuestion === index
                      ? "2px solid #3b82f6"
                      : "1px solid #64748b",

                  background: evaluations[index]
                    ? "#15803d"
                    : currentQuestion === index
                    ? "#2563eb"
                    : "transparent",

                  color:
                    evaluations[index] ||
                    currentQuestion === index
                      ? "#ffffff"
                      : "inherit",

                  cursor: evaluating
                    ? "not-allowed"
                    : "pointer",
                }}
              >
                {evaluations[index] ? "✓ " : ""}
                {index + 1}
              </button>
            ))}
          </div>

          {/* CURRENT QUESTION */}

          <div className="interview-question-card">

            <div className="interview-question-label">
              Interview Question
            </div>

            <h2>{currentText}</h2>

            {question.topic && (
              <p>Topic: {question.topic}</p>
            )}

          </div>

          {/* ANSWER INPUT */}

          {!evaluation && (
            <div className="interview-answer-card">

              <label htmlFor="interview-answer">
                Your Answer
              </label>

              <textarea
                id="interview-answer"
                value={answer}
                onChange={(e) =>
                  changeAnswer(e.target.value)
                }
                placeholder="Explain your answer clearly. Include practical examples wherever possible..."
                disabled={evaluating}
                maxLength={10000}
                rows={7}
              />

              <small>
                {answer.trim()
                  ? answer.trim().split(/\s+/).length
                  : 0}{" "}
                words · {answer.length}/10000 characters
              </small>

              {error && (
                <div
                  className="interview-error"
                  role="alert"
                >
                  {error}
                </div>
              )}

              {evaluating && (
                <div
                  className="interview-info-box"
                  role="status"
                  style={{ marginTop: 15 }}
                >
                  <h3>🤖 Evaluating Your Answer</h3>

                  <p>
                    CareerPilot is checking technical
                    accuracy, completeness and
                    communication. This may take up
                    to 60 seconds.
                  </p>
                </div>
              )}

              <button
                type="button"
                className="interview-submit-button"
                onClick={submitAnswer}
                disabled={
                  evaluating || !answer.trim()
                }
              >
                {evaluating
                  ? "Evaluating Answer..."
                  : "Submit Answer for Evaluation"}
              </button>

            </div>
          )}

          {/* EVALUATION RESULTS */}

          {evaluation && (
            <div className="interview-evaluation">

              {/* OVERALL SCORE */}

              <div className="evaluation-score-card">

                <h2>Overall Answer Score</h2>

                <div className="evaluation-main-score">
                  {evaluation.score}/10
                </div>

                <div className="evaluation-label">
                  {getScoreLabel(evaluation.score)}
                </div>

                <p style={{ marginTop: 12 }}>
                  {isAIProvider(evaluation.evaluation_source)
                    ? `✨ Evaluated by ${getSourceLabel(evaluation.evaluation_source)}`
                    : evaluation.evaluation_source === "rule_based"
                    ? "⚡ Rule-based Evaluation"
                    : "Evaluation Completed"}
                </p>

              </div>

              {/* FALLBACK INFORMATION */}

              {evaluation.evaluation_source === "groq" &&
                evaluation.fallback_reason && (
                  <div className="interview-info-box" role="status" style={{ marginTop: 15 }}>
                    <h3>Groq AI Fallback Active</h3>
                    <p>{getFallbackMessage(evaluation.fallback_reason)} Your answer was evaluated using Groq AI.</p>
                  </div>
                )}

              {evaluation.evaluation_source ===
                "rule_based" && (
                <div
                  className="interview-info-box"
                  style={{ marginTop: 15 }}
                >
                  <h3>Rule-based Evaluation Active</h3>

                  <p>
                    {getFallbackMessage(
                      evaluation.fallback_reason
                    )}{" "}
                    Your answer was evaluated using
                    the local assessment system.
                  </p>

                  <small>
                    AI-generated suggested answers and
                    follow-up questions may not be
                    available in this mode.
                  </small>
                </div>
              )}

              {/* DETAILED SCORES */}

              <div className="evaluation-score-grid">

                <ScoreCard
                  title="Technical Accuracy"
                  score={
                    evaluation.technical_accuracy ??
                    evaluation.relevance
                  }
                />

                <ScoreCard
                  title="Completeness"
                  score={evaluation.completeness}
                />

                <ScoreCard
                  title="Communication"
                  score={evaluation.communication}
                />

              </div>

              {/* SUBMITTED ANSWER */}

              <div className="feedback-section">

                <h3>📝 Your Submitted Answer</h3>

                <p
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    lineHeight: 1.8,
                  }}
                >
                  {evaluation.submitted_answer}
                </p>

              </div>

              {/* STRENGTHS */}

              <FeedbackList
                title="Strengths"
                items={evaluation.strengths}
                symbol="✓"
                emptyText="No specific strengths identified."
              />

              {/* IMPROVEMENTS */}

              <FeedbackList
                title="Areas to Improve"
                items={evaluation.improvements}
                symbol="💡"
                emptyText="No specific improvements were returned."
              />

              {/* MATCHED CONCEPTS */}

              {evaluation.matched_concepts.length > 0 && (
                <div className="feedback-section">

                  <h3>Detected Concepts</h3>

                  <div className="concept-tags">
                    {evaluation.matched_concepts.map(
                      (concept, index) => (
                        <span key={index}>
                          ✓ {concept}
                        </span>
                      )
                    )}
                  </div>

                </div>
              )}

              {/* AI SUGGESTED ANSWER */}

              {evaluation.suggested_answer.trim() && (
                <div
                  className="feedback-section"
                  style={{
                    borderLeft: "4px solid #22c55e",
                    paddingLeft: 18,
                  }}
                >
                  <h3>✨ AI Suggested Answer</h3>

                  <p>
                    Review this example to improve
                    your explanation.
                  </p>

                  <div
                    style={{
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      lineHeight: 1.8,
                      padding: 15,
                      borderRadius: 10,
                      background:
                        "rgba(34, 197, 94, 0.08)",
                    }}
                  >
                    {evaluation.suggested_answer}
                  </div>

                </div>
              )}

              {/* FOLLOW-UP QUESTION */}

              {evaluation.follow_up_question.trim() && (
                <div
                  className="feedback-section"
                  style={{
                    borderLeft: "4px solid #8b5cf6",
                    paddingLeft: 18,
                  }}
                >
                  <h3>🎯 AI Follow-up Question</h3>

                  <p>
                    Practice this additional question
                    to strengthen your understanding.
                  </p>

                  <div
                    style={{
                      padding: 15,
                      borderRadius: 10,
                      background:
                        "rgba(139, 92, 246, 0.08)",
                      lineHeight: 1.8,
                    }}
                  >
                    {evaluation.follow_up_question}
                  </div>

                </div>
              )}

              {/* EVALUATION SOURCE */}

              <p
                style={{
                  fontSize: 13,
                  opacity: 0.8,
                  marginTop: 15,
                }}
              >
                Evaluation method:{" "}
                {getSourceLabel(
                  evaluation.evaluation_source
                )}
                . Scores are practice estimates,
                not hiring decisions.
              </p>

            </div>
          )}

          {/* NAVIGATION BUTTONS */}

          <div className="interview-actions">

            <button
              type="button"
              className="back-setup-button"
              onClick={() =>
                goToQuestion(currentQuestion - 1)
              }
              disabled={
                currentQuestion === 0 || evaluating
              }
            >
              ← Previous
            </button>

            {currentQuestion < questions.length - 1 ? (
              <button
                type="button"
                className="interview-next-button"
                onClick={() =>
                  goToQuestion(currentQuestion + 1)
                }
                disabled={evaluating}
              >
                {evaluation
                  ? "Next Question →"
                  : "Skip Question →"}
              </button>
            ) : (
              <button
                type="button"
                className="interview-next-button"
                onClick={finishInterview}
                disabled={evaluating}
              >
                View Final Report →
              </button>
            )}

            <button
              type="button"
              className="back-setup-button"
              onClick={backToSetup}
              disabled={evaluating}
            >
              Back to Setup
            </button>

          </div>

        </div>
      )}

      {/* FINAL INTERVIEW PERFORMANCE REPORT */}

      {started && finished && (
        <div className="interview-session">

          <div className="interview-setup-card">

            <h2>🎉 Interview Performance Report</h2>

            <p>
              Role: {role} | Type: {questionType} |
              Difficulty:{" "}
              {isAIProvider(questionSource)
                ? difficulty
                : "General Practice"}
            </p>
            <p>Question provider: {getSourceLabel(questionSource)}</p>

            <div className="interview-info-box" role="status">
              {historySaving
                ? "Saving interview report to MongoDB..."
                : historySaved
                ? "Interview report saved successfully."
                : !allAnswered
                ? "Complete all questions to save this interview."
                : historyError
                ? `History save failed: ${historyError}`
                : "Interview report is ready to save."}

              {allAnswered && !historySaved && !historySaving && (
                <button
                  type="button"
                  className="back-setup-button"
                  onClick={saveCompletedInterview}
                  style={{ marginTop: 12 }}
                >
                  Save Interview Report
                </button>
              )}
            </div>

            {/* REPORT SUMMARY */}

            <div className="evaluation-score-grid">

              <ScoreCard
                title="Average Score"
                score={
                  completedCount
                    ? sessionAverage
                    : null
                }
              />

              <div className="evaluation-score-card">
                <h2>Evaluated Questions</h2>

                <strong>
                  {completedCount}/{questions.length}
                </strong>
              </div>

              <div className="evaluation-score-card">
                <h2>Interview Status</h2>

                <strong>
                  {allAnswered
                    ? "Completed"
                    : "Partial"}
                </strong>
              </div>

            </div>

            {/* PERFORMANCE LABEL */}

            {completedCount > 0 && (
              <div className="interview-info-box">
                <h3>
                  Overall Performance:{" "}
                  {getScoreLabel(
                    Number(sessionAverage)
                  )}
                </h3>

                <p>
                  Your average score is{" "}
                  {sessionAverage}/10 across{" "}
                  {completedCount} evaluated answers.
                </p>
              </div>
            )}

            {/* CATEGORY AVERAGES */}

            <h3 style={{ marginTop: 25 }}>
              Detailed Performance
            </h3>

            <div className="evaluation-score-grid">

              <ScoreCard
                title="Technical Accuracy"
                score={getAverageMetric(
                  "technical_accuracy"
                )}
              />

              <ScoreCard
                title="Completeness"
                score={getAverageMetric(
                  "completeness"
                )}
              />

              <ScoreCard
                title="Communication"
                score={getAverageMetric(
                  "communication"
                )}
              />

            </div>

            {/* EVALUATION METHODS */}

            <h3 style={{ marginTop: 25 }}>
              Evaluation Summary
            </h3>

            <div className="evaluation-score-grid">

              <div className="evaluation-score-card">
                <h2>✨ AI Evaluated</h2>
                <strong>{aiEvaluatedCount}</strong>
                <p>Gemini: {results.filter((item) => item.evaluation_source === "gemini").length} · Groq: {results.filter((item) => item.evaluation_source === "groq").length}</p>
              </div>

              <div className="evaluation-score-card">
                <h2>⚡ Rule-based</h2>
                <strong>{ruleEvaluatedCount}</strong>
              </div>

              <div className="evaluation-score-card">
                <h2>Not Evaluated</h2>

                <strong>
                  {questions.length - completedCount}
                </strong>
              </div>

            </div>

            {/* OVERALL STRENGTHS */}

            {sessionStrengths.length > 0 && (
              <FeedbackList
                title="Overall Strengths"
                items={sessionStrengths}
                symbol="✓"
                emptyText="No strengths available."
              />
            )}

            {/* OVERALL IMPROVEMENTS */}

            {sessionImprovements.length > 0 && (
              <FeedbackList
                title="Recommended Improvements"
                items={sessionImprovements}
                symbol="💡"
                emptyText="No improvements available."
              />
            )}

            {/* SESSION CONCEPTS */}

            {sessionConcepts.length > 0 && (
              <div className="feedback-section">

                <h3>Skills and Concepts Demonstrated</h3>

                <div className="concept-tags">

                  {sessionConcepts.map(
                    (concept, index) => (
                      <span key={index}>
                        ✓ {concept}
                      </span>
                    )
                  )}

                </div>

              </div>
            )}

            {/* QUESTION-WISE RESULTS */}

            <h3 style={{ marginTop: 25 }}>
              Question-wise Results
            </h3>

            {questions.map((item, index) => {
              const result = evaluations[index];

              return (
                <div
                  className="interview-question-card"
                  key={index}
                  style={{ marginBottom: 15 }}
                >

                  <p>Question {index + 1}</p>

                  <h3>{item.question}</h3>

                  <p>
                    Score:{" "}
                    {result
                      ? `${result.score}/10`
                      : "Not evaluated"}
                  </p>

                  {result && (
                    <>
                      <p>
                        Performance:{" "}
                        {getScoreLabel(result.score)}
                      </p>

                      <p>
                        Evaluation:{" "}
                        {getSourceLabel(
                          result.evaluation_source
                        )}
                      </p>
                    </>
                  )}

                  <button
                    type="button"
                    className="back-setup-button"
                    onClick={() => {
                      setFinished(false);
                      setCurrentQuestion(index);
                      setError("");
                    }}
                    style={{ marginTop: 10 }}
                  >
                    {result
                      ? "Review Feedback"
                      : "Answer Question"}
                  </button>

                </div>
              );
            })}

            {/* REPORT ACTIONS */}

            <div className="interview-actions">

              <button
                type="button"
                className="interview-next-button"
                onClick={() => {
                  setFinished(false);
                  setCurrentQuestion(0);
                  setError("");
                }}
              >
                Review Questions
              </button>

              <button
                type="button"
                className="back-setup-button"
                onClick={backToSetup}
                disabled={historySaving}
              >
                Start New Interview
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}

export default InterviewPrep;
