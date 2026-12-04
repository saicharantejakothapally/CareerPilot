import { apiFetch } from "../utils/api.js";

import { useRef, useState } from "react";
import {
  FileText,
  Upload,
  Target,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
} from "lucide-react";

import { useCareer } from "../context/CareerContext.jsx";

import "./JobMatcher.css";
import "./PageTheme.css";

const API_URL =
  "http://127.0.0.1:8000/resume/job-match";

function getSkillName(skill) {
  if (typeof skill === "string") {
    return skill.trim();
  }

  if (skill && typeof skill === "object") {
    return String(
      skill.skill || skill.name || skill.label || ""
    ).trim();
  }

  return "";
}

function normalizeSkills(skills) {
  if (!Array.isArray(skills)) {
    return [];
  }

  return [
    ...new Set(
      skills.map(getSkillName).filter(Boolean)
    ),
  ];
}

function normalizeResult(data) {
  const result =
    data?.job_match || data?.result || data;

  if (!result || typeof result !== "object") {
    throw new Error("Invalid response from backend.");
  }

  const rawScore =
    result.match_percentage ??
    result.job_match_percentage ??
    result.match_score ??
    result.score;

  if (
    rawScore === null ||
    rawScore === undefined ||
    rawScore === ""
  ) {
    throw new Error(
      "Backend did not return a job-match percentage."
    );
  }

  const score = Number(
    typeof rawScore === "string"
      ? rawScore.replace("%", "").trim()
      : rawScore
  );

  if (!Number.isFinite(score)) {
    throw new Error(
      "Invalid job-match score received."
    );
  }

  const normalizedScore = Math.max(
    0,
    Math.min(100, score)
  );

  let matchLevel = result.match_level;

  if (!matchLevel) {
    if (normalizedScore >= 80) {
      matchLevel = "Excellent Match";
    } else if (normalizedScore >= 60) {
      matchLevel = "Strong Match";
    } else if (normalizedScore >= 40) {
      matchLevel = "Moderate Match";
    } else {
      matchLevel = "Low Match";
    }
  }

  return {
    match_percentage: normalizedScore,
    match_level: matchLevel,
    matched_skills: normalizeSkills(
      result.matched_skills
    ),
    missing_skills: normalizeSkills(
      result.missing_skills
    ),
    job_skills: normalizeSkills(
      result.job_skills || result.required_skills
    ),
    recommendations: Array.isArray(
      result.recommendations
    )
      ? result.recommendations
      : [],
  };
}

function JobMatcher({
  initialJobDescription = "",
}) {
  const {
    resumeFile,
    updateResumeFile,
    updateCareerData,
  } = useCareer();

  const fileInputRef = useRef(null);

  const [jobDescription, setJobDescription] =
    useState(initialJobDescription);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];

    setError("");
    setResult(null);

    if (!selectedFile) {
      return;
    }

    try {
      updateResumeFile(selectedFile);
    } catch (err) {
      setError(
        err.message ||
          "Please select a valid PDF resume."
      );

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleAnalyze(event) {
    event.preventDefault();

    setError("");
    setResult(null);

    if (!resumeFile) {
      setError(
        "Please select your PDF resume first."
      );
      return;
    }

    if (!jobDescription.trim()) {
      setError(
        "Please enter a job description."
      );
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      formData.append("resume", resumeFile);

      formData.append(
        "job_description",
        jobDescription.trim()
      );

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
        const detail = data?.detail;

        throw new Error(
          typeof detail === "string"
            ? detail
            : "Job matching failed. Please try again."
        );
      }

      const normalizedResult =
        normalizeResult(data);

      setResult(normalizedResult);

      updateCareerData({
        jobMatch:
          normalizedResult.match_percentage,
        skillGaps:
          normalizedResult.missing_skills,
        resumeUploaded: true,
      });
    } catch (err) {
      setError(
        err.message ||
          "Unable to connect to the FastAPI backend."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    // Clear only this page's job analysis.
    // Keep the shared resume available to other pages.
    setJobDescription("");
    setResult(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function removeSharedResume() {
    updateResumeFile(null);
    setResult(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    // Previous Dashboard scores remain saved.
  }

  return (
    <div className="cp-page-theme">
      <section className="cp-panel cp-feature-panel">
        <div className="cp-panel-heading">
          <div>
            <span className="cp-panel-kicker">
              AI JOB MATCHING TOOL
            </span>

            <h2>Job Matcher</h2>

            <p>
              Compare your resume with a target job
              description to understand your skill
              compatibility.
            </p>
          </div>

          <div className="cp-feature-icon">
            <Target size={26} />
          </div>
        </div>

        <form onSubmit={handleAnalyze}>
          <div style={{ marginTop: "24px" }}>
            <label
              className="cp-field-label"
              htmlFor="job-matcher-file"
            >
              Resume (PDF)
            </label>

            <div
              style={{
                border: "2px dashed #a5b4fc",
                borderRadius: "14px",
                padding: "24px",
                textAlign: "center",
                backgroundColor: "#f8faff",
                marginTop: "10px",
              }}
            >
              <div
                style={{
                  width: "58px",
                  height: "58px",
                  borderRadius: "15px",
                  background: "#eef2ff",
                  color: "#4f46e5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 14px",
                }}
              >
                {resumeFile ? (
                  <FileText size={28} />
                ) : (
                  <Upload size={28} />
                )}
              </div>

              <strong
                style={{
                  display: "block",
                  fontSize: "15px",
                  marginBottom: "12px",
                  overflowWrap: "anywhere",
                }}
              >
                {resumeFile
                  ? resumeFile.name
                  : "Choose your PDF resume"}
              </strong>

              {resumeFile && (
                <p
                  style={{
                    color: "#16a34a",
                    fontSize: "13px",
                    fontWeight: 600,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <CheckCircle2 size={16} />
                  Shared resume ready
                </p>
              )}

              <input
                id="job-matcher-file"
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                disabled={loading}
                style={{
                  display: "block",
                  position: "static",
                  opacity: 1,
                  visibility: "visible",
                  width: "100%",
                  maxWidth: "340px",
                  height: "auto",
                  margin: "14px auto",
                  padding: "10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  cursor: loading
                    ? "not-allowed"
                    : "pointer",
                }}
              />

              <p
                style={{
                  fontSize: "12px",
                  color: "#64748b",
                }}
              >
                Supported format: PDF
              </p>

              {resumeFile && (
                <button
                  type="button"
                  onClick={removeSharedResume}
                  disabled={loading}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#b91c1c",
                    fontWeight: 600,
                    cursor: "pointer",
                    marginTop: "8px",
                  }}
                >
                  Remove Shared Resume
                </button>
              )}
            </div>
          </div>

          <div style={{ marginTop: "24px" }}>
            <label
              className="cp-field-label"
              htmlFor="job-matcher-description"
            >
              Target Job Description
            </label>

            <textarea
              id="job-matcher-description"
              value={jobDescription}
              onChange={(event) =>
                setJobDescription(event.target.value)
              }
              placeholder="Paste the job description here..."
              rows={8}
              disabled={loading}
              style={{
                display: "block",
                width: "100%",
                boxSizing: "border-box",
                marginTop: "10px",
                padding: "14px",
                border: "1px solid #dce2eb",
                borderRadius: "12px",
                fontSize: "14px",
                lineHeight: "1.6",
                resize: "vertical",
                backgroundColor: "#ffffff",
                color: "#172033",
              }}
            />

            <p
              style={{
                fontSize: "12px",
                color: "#64748b",
                marginTop: "8px",
              }}
            >
              Characters entered:{" "}
              {jobDescription.length}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "14px",
                marginTop: "20px",
                backgroundColor: "#fef2f2",
                color: "#b91c1c",
                border: "1px solid #fecaca",
                borderRadius: "10px",
              }}
            >
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
              marginTop: "24px",
            }}
          >
            <button
              type="submit"
              className="cp-primary-button"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} />
                  Analyzing...
                </>
              ) : (
                <>
                  <Target size={18} />
                  Analyze Job Match
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "12px 20px",
                borderRadius: "10px",
                border: "1px solid #dce2eb",
                backgroundColor: "#ffffff",
                color: "#334155",
                fontWeight: 600,
                cursor: loading
                  ? "not-allowed"
                  : "pointer",
              }}
            >
              <RotateCcw size={17} />
              Reset Analysis
            </button>
          </div>
        </form>
      </section>

      {result && (
        <section
          className="cp-panel cp-feature-panel"
          style={{ marginTop: "24px" }}
        >
          <span className="cp-panel-kicker">
            JOB MATCH RESULTS
          </span>

          <h2>Your Job Compatibility</h2>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "24px",
              flexWrap: "wrap",
              margin: "24px 0",
            }}
          >
            <div
              role="img"
              aria-label={`Job match ${result.match_percentage}%`}
              style={{
                width: "150px",
                height: "150px",
                borderRadius: "50%",
                background: `conic-gradient(
                  #5b5ce2 ${result.match_percentage}%,
                  #e9ecf5 0
                )`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: "120px",
                  height: "120px",
                  borderRadius: "50%",
                  backgroundColor: "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <strong
                  style={{
                    fontSize: "32px",
                    color: "#172033",
                  }}
                >
                  {result.match_percentage}%
                </strong>

                <span
                  style={{
                    fontSize: "12px",
                    color: "#64748b",
                  }}
                >
                  Job Match
                </span>
              </div>
            </div>

            <div>
              <h3>{result.match_level}</h3>

              <p>
                {result.matched_skills.length}{" "}
                skills matched.
              </p>

              <p>
                {result.missing_skills.length}{" "}
                skills need improvement.
              </p>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "20px",
            }}
          >
            <div className="cp-panel">
              <h3>Matched Skills</h3>

              {result.matched_skills.length ? (
                <div className="cp-ats-tags">
                  {result.matched_skills.map(
                    (skill) => (
                      <span key={skill}>
                        {skill}
                      </span>
                    )
                  )}
                </div>
              ) : (
                <p>
                  No matched skills detected.
                </p>
              )}
            </div>

            <div className="cp-panel">
              <h3>Missing Skills</h3>

              {result.missing_skills.length ? (
                <div className="cp-ats-tags">
                  {result.missing_skills.map(
                    (skill) => (
                      <span key={skill}>
                        {skill}
                      </span>
                    )
                  )}
                </div>
              ) : (
                <p>
                  No missing skills detected.
                </p>
              )}
            </div>
          </div>

          {result.job_skills.length > 0 && (
            <div style={{ marginTop: "24px" }}>
              <h3>Required Job Skills</h3>

              <div className="cp-ats-tags">
                {result.job_skills.map(
                  (skill) => (
                    <span key={skill}>
                      {skill}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

          {result.recommendations.length > 0 && (
            <div style={{ marginTop: "24px" }}>
              <h3>Recommendations</h3>

              <ul className="cp-ats-list">
                {result.recommendations.map(
                  (recommendation, index) => (
                    <li key={index}>
                      {typeof recommendation ===
                      "string"
                        ? recommendation
                        : recommendation?.recommendation ||
                          recommendation?.message ||
                          "Review this skill."}
                    </li>
                  )
                )}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default JobMatcher;
