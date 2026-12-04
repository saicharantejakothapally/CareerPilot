import { apiFetch } from "../utils/api.js";

import { useRef, useState } from "react";
import { useCareer } from "../context/CareerContext.jsx";
import "./ResumeAnalyzer.css";
import "./PageTheme.css";

const API_URL = "http://127.0.0.1:8000/resume/ats-score";

const styles = {
  page: {
    width: "100%",
    maxWidth: "1200px",
    margin: "0 auto",
    padding: "30px",
    color: "#172033",
    boxSizing: "border-box",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e5e9f0",
    borderRadius: "18px",
    padding: "25px",
    marginBottom: "24px",
    boxShadow: "0 6px 20px rgba(23,32,51,0.05)",
  },
  button: {
    display: "block",
    width: "100%",
    marginTop: "20px",
    padding: "15px 20px",
    background: "#5b5ce2",
    color: "#ffffff",
    border: "none",
    borderRadius: "10px",
    fontSize: "15px",
    fontWeight: "700",
    cursor: "pointer",
    boxSizing: "border-box",
  },
  upload: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    padding: "35px 20px",
    border: "2px dashed #b8baf7",
    borderRadius: "14px",
    background: "#f8f8ff",
    textAlign: "center",
  },
  muted: {
    color: "#687386",
    lineHeight: 1.7,
  },
};

function toList(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === "string" && value.trim()) {
    return [value];
  }

  return [];
}

function labelFor(key) {
  return String(key)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function ResumeAnalyzer() {
  const {
    resumeFile,
    updateResumeFile,
    updateCareerData,
  } = useCareer();

  const inputRef = useRef(null);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function chooseFile(event) {
    const chosen = event.target.files?.[0];

    setError("");
    setSuccess("");
    setResult(null);

    if (!chosen) return;

    try {
      updateResumeFile(chosen);
    } catch (err) {
      setError(
        err.message || "Please select a valid PDF resume."
      );

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  async function analyzeResume() {
    if (!resumeFile) {
      setError("Please choose your PDF resume first.");
      inputRef.current?.click();
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("resume", resumeFile);

      const response = await apiFetch(API_URL, {
        method: "POST",
        body: formData,
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          "Unable to read the backend response."
        );
      }

      if (!response.ok) {
        const detail = data.detail || data.message;

        throw new Error(
          typeof detail === "string"
            ? detail
            : "Resume analysis failed."
        );
      }

      const atsScore = Number(data.ats_score);

      if (
        !Number.isFinite(atsScore) ||
        atsScore < 0 ||
        atsScore > 100
      ) {
        throw new Error(
          "Invalid ATS score received from backend."
        );
      }

      setResult(data);

      updateCareerData({
        atsScore,
        resumeUploaded: true,
      });

      setSuccess(
        "Resume analyzed successfully! Your Dashboard has been updated."
      );
    } catch (err) {
      setError(
        err.message ||
          "Cannot connect to the backend. Make sure FastAPI is running."
      );
    } finally {
      setLoading(false);
    }
  }

  function resetAnalyzer() {
    // Keep the shared PDF for Job Matcher and other pages.
    setResult(null);
    setError("");
    setSuccess("");
  }

  function removeSharedResume() {
    updateResumeFile(null);
    setResult(null);
    setError("");
    setSuccess("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }

    // Previously saved Dashboard scores remain intact.
  }

  const score = result
    ? Math.max(
        0,
        Math.min(100, Number(result.ats_score))
      )
    : 0;

  const breakdown = result?.breakdown ?? {};

  return (
    <main
      className="resume-analyzer-page"
      style={styles.page}
    >
      <header style={{ marginBottom: "28px" }}>
        <span
          style={{
            display: "inline-block",
            padding: "6px 12px",
            borderRadius: "999px",
            background: "#eef2ff",
            color: "#4f46e5",
            fontSize: "11px",
            fontWeight: "800",
            letterSpacing: "0.08em",
          }}
        >
          AI RESUME TOOL
        </span>

        <h1
          style={{
            fontSize: "34px",
            margin: "12px 0 8px",
          }}
        >
          Resume Analyzer
        </h1>

        <p style={styles.muted}>
          Upload your resume to calculate an estimated
          ATS score and identify improvements for your
          job applications.
        </p>
      </header>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>
          Upload Your Resume
        </h2>

        <p style={styles.muted}>
          Choose your resume in PDF format.
        </p>

        <div style={styles.upload}>
          <span style={{ fontSize: "32px" }}>
            📄
          </span>

          <strong
            style={{
              overflowWrap: "anywhere",
            }}
          >
            {resumeFile
              ? resumeFile.name
              : "Choose your PDF resume"}
          </strong>

          <span style={styles.muted}>
            {resumeFile
              ? "Your resume is available to connected CareerPilot modules."
              : "Select a PDF resume to begin."}
          </span>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={chooseFile}
            disabled={loading}
            style={{
              display: "block",
              width: "100%",
              maxWidth: "320px",
              marginTop: "8px",
            }}
          />

          {resumeFile && (
            <>
              <p
                style={{
                  color: "#166534",
                  fontSize: "13px",
                  fontWeight: "600",
                }}
              >
                ✓ Shared Resume Ready
              </p>

              <button
                type="button"
                onClick={removeSharedResume}
                disabled={loading}
                style={{
                  padding: "9px 16px",
                  border: "1px solid #fecaca",
                  borderRadius: "8px",
                  background: "#fff",
                  color: "#b91c1c",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Remove Shared Resume
              </button>
            </>
          )}
        </div>

        {error && (
          <p
            role="alert"
            style={{
              color: "#b91c1c",
              background: "#fef2f2",
              padding: "12px",
              borderRadius: "8px",
              marginTop: "16px",
            }}
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            style={{
              color: "#166534",
              background: "#dcfce7",
              padding: "12px",
              borderRadius: "8px",
              marginTop: "16px",
            }}
          >
            {success}
          </p>
        )}

        <button
          type="button"
          onClick={analyzeResume}
          disabled={loading}
          style={{
            ...styles.button,
            background: loading
              ? "#8989e8"
              : "#5b5ce2",
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading
            ? "Analyzing Resume..."
            : "Analyze Resume"}
        </button>

        {loading && (
          <p role="status" style={styles.muted}>
            Analyzing your resume. Please wait...
          </p>
        )}
      </section>

      {result && (
        <section style={styles.card}>
          <h2 style={{ marginTop: 0 }}>
            Your ATS Results
          </h2>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "25px",
              flexWrap: "wrap",
              margin: "25px 0",
            }}
          >
            <div
              role="img"
              aria-label={`ATS score ${score} out of 100`}
              style={{
                width: "140px",
                height: "140px",
                flex: "0 0 140px",
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                background: `conic-gradient(
                  #5b5ce2 ${score}%,
                  #e9ebf3 ${score}% 100%
                )`,
              }}
            >
              <div
                style={{
                  width: "112px",
                  height: "112px",
                  borderRadius: "50%",
                  background: "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <strong
                  style={{
                    fontSize: "32px",
                    color: "#5b5ce2",
                  }}
                >
                  {score}
                </strong>

                <span style={styles.muted}>
                  out of 100
                </span>
              </div>
            </div>

            <div>
              <h3 style={{ marginBottom: "8px" }}>
                {result.rating || "ATS Score"}
              </h3>

              <p style={styles.muted}>
                This is an estimated resume quality
                score calculated using CareerPilot's
                analysis rules.
              </p>

              <p
                style={{
                  color: "#166534",
                  fontWeight: "600",
                }}
              >
                Dashboard ATS Score Updated
              </p>
            </div>
          </div>

          {Object.keys(breakdown).length > 0 && (
            <div style={{ marginTop: "30px" }}>
              <h3>Score Breakdown</h3>

              {Object.entries(breakdown).map(
                ([key, value]) => (
                  <div
                    key={key}
                    style={{
                      marginBottom: "18px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "12px",
                        marginBottom: "7px",
                      }}
                    >
                      <span>{labelFor(key)}</span>
                      <strong>{value}</strong>
                    </div>

                    <div
                      style={{
                        height: "8px",
                        borderRadius: "10px",
                        background: "#e9ebf3",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${Math.max(
                            0,
                            Math.min(
                              100,
                              Number(value) * 5
                            )
                          )}%`,
                          background: "#5b5ce2",
                          borderRadius: "10px",
                        }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {toList(result.strengths).length > 0 && (
            <div style={{ marginTop: "28px" }}>
              <h3>Strengths</h3>

              <ul>
                {toList(result.strengths).map(
                  (item, index) => (
                    <li
                      key={index}
                      style={{
                        marginBottom: "10px",
                      }}
                    >
                      {item}
                    </li>
                  )
                )}
              </ul>
            </div>
          )}

          {toList(result.suggestions).length > 0 && (
            <div style={{ marginTop: "28px" }}>
              <h3>
                Suggestions for Improvement
              </h3>

              <ul>
                {toList(result.suggestions).map(
                  (item, index) => (
                    <li
                      key={index}
                      style={{
                        marginBottom: "10px",
                      }}
                    >
                      {item}
                    </li>
                  )
                )}
              </ul>
            </div>
          )}

          {result.skills &&
            Object.keys(result.skills).length > 0 && (
              <div style={{ marginTop: "28px" }}>
                <h3>Detected Skills</h3>

                {Object.entries(result.skills).map(
                  ([key, value]) => (
                    <p key={key}>
                      <strong>
                        {labelFor(key)}:{" "}
                      </strong>

                      {Array.isArray(value)
                        ? value.join(", ")
                        : typeof value === "object" &&
                          value !== null
                        ? Object.values(value)
                            .flat()
                            .join(", ")
                        : String(value ?? "")}
                    </p>
                  )
                )}
              </div>
            )}

          {toList(result.detected_action_verbs)
            .length > 0 && (
            <div style={{ marginTop: "24px" }}>
              <h3>Detected Action Verbs</h3>

              <p>
                {toList(
                  result.detected_action_verbs
                ).join(", ")}
              </p>
            </div>
          )}

          {toList(result.detected_metrics)
            .length > 0 && (
            <div style={{ marginTop: "24px" }}>
              <h3>Detected Metrics</h3>

              <p>
                {toList(
                  result.detected_metrics
                ).join(", ")}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={resetAnalyzer}
            style={styles.button}
          >
            Clear Analysis Results
          </button>
        </section>
      )}
    </main>
  );
}

export default ResumeAnalyzer;
