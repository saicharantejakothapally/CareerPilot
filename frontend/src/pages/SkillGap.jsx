import { apiFetch } from "../utils/api.js";

import { useRef, useState } from "react";
import { useCareer } from "../context/CareerContext.jsx";
import "./SkillGapAnalyzer.css";
import "./PageTheme.css";

const API_URL = "http://127.0.0.1:8000/resume/skill-gap";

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
  },
  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    marginTop: "10px",
    padding: "13px",
    border: "1px solid #dce1eb",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    fontSize: "14px",
  },
  label: {
    display: "block",
    marginTop: "22px",
    marginBottom: "8px",
    fontWeight: "700",
    color: "#172033",
  },
  muted: {
    color: "#687386",
    lineHeight: 1.7,
  },
  resultCard: {
    padding: "18px",
    border: "1px solid #e5e9f0",
    borderRadius: "12px",
    background: "#ffffff",
    marginTop: "18px",
  },
};

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function skillLabel(item) {
  if (typeof item === "string") return item;

  if (item && typeof item === "object") {
    return (
      item.name ||
      item.skill ||
      item.skill_name ||
      item.title ||
      item.recommendation ||
      item.message ||
      "Skill"
    );
  }

  return String(item ?? "");
}

function getScore(data) {
  const value =
    data?.match_percentage ??
    data?.match_score ??
    data?.match_percent;

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const number = Number(
    typeof value === "string"
      ? value.replace("%", "").trim()
      : value
  );

  return Number.isFinite(number)
    ? Math.max(0, Math.min(100, number))
    : null;
}

function SkillGap() {
  const {
    resumeFile,
    updateResumeFile,
    updateCareerData,
  } = useCareer();

  const fileInputRef = useRef(null);

  const [jobDescription, setJobDescription] =
    useState("");

  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];

    setError("");
    setResults(null);

    if (!selectedFile) return;

    try {
      updateResumeFile(selectedFile);
    } catch (err) {
      setError(
        err.message || "Please select a PDF resume."
      );

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleAnalyze(event) {
    event.preventDefault();

    setError("");
    setResults(null);

    if (!resumeFile) {
      setError("Please select your resume PDF first.");
      return;
    }

    const description = jobDescription.trim();

    if (description.length < 20) {
      setError(
        "Please enter a complete job description."
      );
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      formData.append("resume", resumeFile);
      formData.append("job_description", description);

      const response = await apiFetch(API_URL, {
        method: "POST",
        body: formData,
      });

      const data = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        const detail = data.detail;

        const message = Array.isArray(detail)
          ? detail
              .map((item) => item.msg || "Invalid input")
              .join("; ")
          : typeof detail === "string"
          ? detail
          : JSON.stringify(detail || data);

        throw new Error(
          message || `Request failed: ${response.status}`
        );
      }

      const resumeSkills = asArray(data.resume_skills);
      const requiredSkills = asArray(data.required_skills);

      const matchedSkills = asArray(
        data.matched_skills ?? data.matching_skills
      );

      const missingSkills = asArray(data.missing_skills);
      const skillGaps = asArray(data.skill_gaps);
      const recommendations = asArray(
        data.recommendations
      );

      const score = getScore(data);

      const normalized = {
        ...data,
        resume_skills: resumeSkills,
        required_skills: requiredSkills,
        matched_skills: matchedSkills,
        missing_skills:
          missingSkills.length > 0
            ? missingSkills
            : skillGaps,
        skill_gaps: skillGaps,
        recommendations,
      };

      setResults(normalized);

      // Update Dashboard without deleting other results.
      updateCareerData({
        skills: resumeSkills.map(skillLabel),
        skillGaps: normalized.missing_skills.map(
          skillLabel
        ),
        resumeUploaded: true,
        ...(score !== null
          ? { jobMatch: score }
          : {}),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Cannot connect to the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    // Keep the shared PDF available to other modules.
    setJobDescription("");
    setResults(null);
    setError("");
  }

  function removeSharedResume() {
    updateResumeFile(null);
    setResults(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  const score = results ? getScore(results) : null;

  const sections = [
    ["Resume Skills", asArray(results?.resume_skills)],
    ["Required Skills", asArray(results?.required_skills)],
    ["Matched Skills", asArray(results?.matched_skills)],
    ["Missing Skills", asArray(results?.missing_skills)],
    ["Recommendations", asArray(results?.recommendations)],
  ];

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
          }}
        >
          AI SKILL TOOL
        </span>

        <h1
          style={{
            fontSize: "34px",
            margin: "12px 0 8px",
          }}
        >
          Skill Gap Analysis
        </h1>

        <p style={styles.muted}>
          Discover which skills you already have,
          which skills your target job requires,
          and what you should learn next.
        </p>
      </header>

      <form onSubmit={handleAnalyze}>
        <section style={styles.card}>
          <h2 style={{ marginTop: 0 }}>
            Analyze Your Skill Gap
          </h2>

          <p style={styles.muted}>
            Use your shared resume and enter the job
            description you want to target.
          </p>

          <label
            style={styles.label}
            htmlFor="sg-resume"
          >
            Resume (PDF)
          </label>

          <div
            style={{
              padding: "30px 20px",
              border: "2px dashed #b8baf7",
              borderRadius: "14px",
              background: "#f8f8ff",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "32px" }}>
              📄
            </div>

            <strong
              style={{
                display: "block",
                margin: "12px 0",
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
                  color: "#166534",
                  fontWeight: "600",
                  fontSize: "13px",
                }}
              >
                ✓ Shared Resume Ready
              </p>
            )}

            <input
              ref={fileInputRef}
              id="sg-resume"
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              disabled={loading}
              style={{
                display: "block",
                width: "100%",
                maxWidth: "320px",
                margin: "12px auto",
              }}
            />

            {resumeFile && (
              <button
                type="button"
                onClick={removeSharedResume}
                disabled={loading}
                style={{
                  padding: "9px 16px",
                  border: "1px solid #fecaca",
                  borderRadius: "8px",
                  background: "#ffffff",
                  color: "#b91c1c",
                  cursor: "pointer",
                  fontWeight: "600",
                }}
              >
                Remove Shared Resume
              </button>
            )}
          </div>

          <label
            style={styles.label}
            htmlFor="sg-description"
          >
            Target Job Description
          </label>

          <textarea
            id="sg-description"
            value={jobDescription}
            onChange={(event) => {
              setJobDescription(event.target.value);
              setError("");
            }}
            placeholder="Paste the complete job description here..."
            rows={7}
            disabled={loading}
            style={{
              ...styles.input,
              resize: "vertical",
              lineHeight: 1.6,
            }}
          />

          <p
            style={{
              ...styles.muted,
              fontSize: "13px",
            }}
          >
            Characters entered: {jobDescription.length}
          </p>

          {error && (
            <div
              role="alert"
              style={{
                color: "#b91c1c",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                padding: "12px",
                borderRadius: "8px",
                marginTop: "16px",
              }}
            >
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.button,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            {loading
              ? "Analyzing Skills..."
              : "Analyze Skill Gap"}
          </button>

          <button
            type="button"
            onClick={resetForm}
            disabled={loading}
            style={{
              ...styles.button,
              background: "#ffffff",
              color: "#5b5ce2",
              border: "1px solid #b8baf7",
              marginTop: "10px",
            }}
          >
            Reset Analysis
          </button>
        </section>
      </form>

      {results && (
        <section style={styles.card}>
          <h2 style={{ marginTop: 0 }}>
            Your Skill Gap Results
          </h2>

          {score !== null && (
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
                aria-label={`Job match ${score}%`}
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
                    {score}%
                  </strong>

                  <span style={styles.muted}>
                    Job match
                  </span>
                </div>
              </div>

              <div>
                <h3>Your Compatibility</h3>
                <p style={styles.muted}>
                  Compare your current skills with
                  the requirements of your target role.
                </p>
              </div>
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "16px",
              marginTop: "20px",
            }}
          >
            {sections.map(([title, items]) => (
              <div
                key={title}
                style={styles.resultCard}
              >
                <h3 style={{ marginTop: 0 }}>
                  {title}
                </h3>

                {items.length > 0 ? (
                  <ul
                    style={{
                      paddingLeft: "22px",
                      lineHeight: 1.9,
                    }}
                  >
                    {items.map((item, index) => (
                      <li
                        key={`${title}-${index}`}
                      >
                        {skillLabel(item)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={styles.muted}>
                    No items returned for this section.
                  </p>
                )}
              </div>
            ))}
          </div>

          {results.skill_gaps?.length > 0 && (
            <div style={styles.resultCard}>
              <h3 style={{ marginTop: 0 }}>
                Skills to Develop
              </h3>

              <ul
                style={{
                  paddingLeft: "22px",
                  lineHeight: 1.9,
                }}
              >
                {results.skill_gaps.map(
                  (item, index) => (
                    <li key={index}>
                      <strong>
                        {skillLabel(item)}
                      </strong>

                      {typeof item === "object" &&
                        item !== null && (
                          <>
                            {item.category &&
                              ` — ${item.category}`}

                            {item.priority &&
                              ` (${item.priority} priority)`}

                            {item.recommendation && (
                              <p style={styles.muted}>
                                {item.recommendation}
                              </p>
                            )}
                          </>
                        )}
                    </li>
                  )
                )}
              </ul>
            </div>
          )}

          {results.overall_recommendation && (
            <div style={styles.resultCard}>
              <h3 style={{ marginTop: 0 }}>
                Overall Recommendation
              </h3>

              <p style={styles.muted}>
                {results.overall_recommendation}
              </p>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default SkillGap;
