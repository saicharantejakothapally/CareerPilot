import { apiFetch } from "./utils/api.js";

import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  Target,
  Brain,
  MessageSquare,
  BookOpen,
  Menu,
  X,
  Upload,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { useCareer } from "./context/CareerContext.jsx";
import { useAuth } from "./context/AuthContext.jsx";

import ResumeAnalyzer from "./pages/ResumeAnalyzer.jsx";
import JobMatcher from "./pages/JobMatcher.jsx";
import SkillGap from "./pages/SkillGap.jsx";
import InterviewPrep from "./pages/InterviewPrep.jsx";
import LearningRoadmap from "./pages/LearningRoadmap.jsx";

import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const ROADMAP_STORAGE_KEY = "careerpilot-learning-roadmap-v1";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Resume Analyzer", icon: FileText },
  { name: "Job Matcher", icon: Target },
  { name: "Skill Gap Analysis", icon: Brain },
  { name: "Interview Prep", icon: MessageSquare },
  { name: "Learning Roadmap", icon: BookOpen },
];

const descriptions = {
  Dashboard: "Your personal career development overview.",
  "Resume Analyzer": "Analyze and improve your resume.",
  "Job Matcher": "Find how well your resume matches a job.",
  "Skill Gap Analysis": "Discover the skills you need to learn.",
  "Interview Prep": "Practice questions and improve your answers.",
  "Learning Roadmap": "Follow your personalized learning plan.",
};

function readRoadmapProgress(userId) {
  try {
    const saved = JSON.parse(
      localStorage.getItem(`${ROADMAP_STORAGE_KEY}-${userId}`) || "{}"
    );

    const skills = Array.isArray(saved.roadmapSkills)
      ? saved.roadmapSkills
      : [];

    const completed =
      saved.completed && typeof saved.completed === "object"
        ? saved.completed
        : {};

    const taskIds = skills.flatMap((skill) =>
      Array.from(
        { length: 5 },
        (_, index) => `${String(skill).toLowerCase()}-${index}`
      )
    );

    const total = saved.generated ? taskIds.length : 0;

    const done = taskIds.filter(
      (id) => completed[id] === true
    ).length;

    return {
      total,
      done,
      percentage: total
        ? Math.round((done / total) * 100)
        : 0,
    };
  } catch {
    return {
      total: 0,
      done: 0,
      percentage: 0,
    };
  }
}

export default function App() {
  const { user, logout } = useAuth();

  const initials = (user?.name || "User")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  // Shared career data and shared PDF
  const {
    careerData,
    updateCareerData,
    resumeFile,
    updateResumeFile,
  } = useCareer();

  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [jobDescription, setJobDescription] = useState("");
  const [atsResult, setAtsResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [roadmapProgress, setRoadmapProgress] = useState(
    () => readRoadmapProgress(user.id)
  );

  useEffect(() => {
    if (activePage !== "Dashboard") return;

    let active = true;
    const controller = new AbortController();

    async function loadDashboardRoadmap() {
      try {
        const response = await apiFetch(
          "/progress/roadmap",
          {
            method: "GET",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            `Roadmap request failed: ${response.status}`
          );
        }

        const data = await response.json();

        if (!active) return;

        const storageKey =
          `${ROADMAP_STORAGE_KEY}-${user.id}`;

        localStorage.setItem(
          storageKey,
          JSON.stringify(
            data.exists ? data.roadmap : {}
          )
        );

        setRoadmapProgress(
          readRoadmapProgress(user.id)
        );
      } catch (error) {
        if (active && error.name !== "AbortError") {
          console.error(
            "Dashboard roadmap sync failed:",
            error
          );
        }
      }
    }

    loadDashboardRoadmap();

    return () => {
      active = false;
      controller.abort();
    };
  }, [activePage, user.id]);

  function navigate(page) {
    setActivePage(page);
    setSidebarOpen(false);
    setError("");
    setSuccess("");

    if (page === "Dashboard") {
      setRoadmapProgress(readRoadmapProgress(user.id));
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // Shared resume upload
  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];

    setError("");
    setSuccess("");

    if (!selectedFile) return;

    try {
      updateResumeFile(selectedFile);
      setAtsResult(null);
    } catch (err) {
      setError(
        err.message || "Please upload a valid PDF resume."
      );
      event.target.value = "";
    }
  }

  function removeSharedResume() {
    updateResumeFile(null);
    setAtsResult(null);
    setError("");
    setSuccess("");
  }

  // ATS analysis from Dashboard
  async function analyzeResume() {
    if (!resumeFile) {
      setError("Please upload your PDF resume first.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("resume", resumeFile);

      const response = await apiFetch(
        `${API_URL}/resume/ats-score`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Resume analysis failed."
        );
      }

      const score = Number(data.ats_score);

      if (
        !Number.isFinite(score) ||
        score < 0 ||
        score > 100
      ) {
        throw new Error(
          "Invalid ATS score received from backend."
        );
      }

      setAtsResult(data);

      updateCareerData({
        atsScore: score,
        resumeUploaded: true,
      });

      setSuccess(
        "Resume analyzed successfully! Dashboard updated."
      );
    } catch (err) {
      setError(
        err.message || "Unable to connect to the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  function renderPage() {
    switch (activePage) {
      case "Resume Analyzer":
        return <ResumeAnalyzer />;

      case "Job Matcher":
        return (
          <JobMatcher
            initialJobDescription={jobDescription}
          />
        );

      case "Skill Gap Analysis":
        return <SkillGap />;

      case "Interview Prep":
        return <InterviewPrep />;

      case "Learning Roadmap":
        return <LearningRoadmap />;

      default:
        return null;
    }
  }

  const atsScore =
    careerData?.atsScore ?? atsResult?.ats_score ?? null;

  const jobMatch = careerData?.jobMatch ?? null;
  const interviewScore = careerData?.interviewScore ?? null;

  const interviewAttempts =
    Number(careerData?.interviewAttempts) || 0;

  const interviewScores = Array.isArray(
    careerData?.interviewScores
  )
    ? careerData.interviewScores
    : [];

  const averageInterviewScore =
    interviewScores.length > 0
      ? (
          interviewScores.reduce(
            (sum, value) => sum + (Number(value) || 0),
            0
          ) / interviewScores.length
        ).toFixed(1)
      : null;

  const missingSkills = Array.isArray(
    careerData?.skillGaps
  )
    ? careerData.skillGaps
    : [];

  const statCards = [
    {
      label: "Resume Status",
      value: resumeFile ? "Selected" : "Not Selected",
      suffix: "",
      description: resumeFile
        ? "PDF ready for all analysis tools"
        : "Select a PDF to begin",
      icon: FileText,
      page: "Resume Analyzer",
    },
    {
      label: "ATS Score",
      value: atsScore ?? "--",
      suffix: "/100",
      description: "Resume compatibility score",
      icon: Target,
      page: "Resume Analyzer",
    },
    {
      label: "Job Match",
      value: jobMatch ?? "--",
      suffix: "%",
      description: "Latest job compatibility",
      icon: Brain,
      page: "Job Matcher",
    },
    {
      label: "Interview Performance",
      value: interviewScore ?? "--",
      suffix: "/10",
      description:
        interviewAttempts > 0
          ? `${interviewAttempts} interview attempts`
          : "Start practicing interview questions",
      icon: MessageSquare,
      page: "Interview Prep",
    },
    {
      label: "Learning Progress",
      value: roadmapProgress.percentage,
      suffix: "%",
      description:
        roadmapProgress.total > 0
          ? `${roadmapProgress.done} of ${roadmapProgress.total} tasks completed`
          : "Generate your learning roadmap",
      icon: BookOpen,
      page: "Learning Roadmap",
    },
  ];

  const panelStyle = {
    padding: 25,
    borderRadius: 14,
  };

  const primaryButtonStyle = {
    marginTop: 20,
    display: "flex",
    alignItems: "center",
    gap: 10,
    justifyContent: "center",
  };

  return (
    <div className="cp-app">
      {sidebarOpen && (
        <button
          type="button"
          className="cp-overlay"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`cp-sidebar ${
          sidebarOpen ? "cp-sidebar-open" : ""
        }`}
      >
        <div className="cp-brand">
          <div className="cp-brand-icon">
            <Sparkles size={24} />
          </div>

          <div>
            <div className="cp-brand-name">
              CareerPilot
            </div>

            <div className="cp-brand-subtitle">
              AI CAREER ASSISTANT
            </div>
          </div>
        </div>

        <div className="cp-nav-caption">
          WORKSPACE
        </div>

        <nav className="cp-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                key={item.name}
                className={`cp-nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => navigate(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="cp-sidebar-bottom">
          <div className="cp-help-card">
            <Sparkles size={22} />
            <h3>Build Your Future</h3>
            <p>
              Improve your skills and prepare for
              your next career opportunity.
            </p>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="cp-main">
        <header className="cp-topbar">
          <button
            type="button"
            className="cp-menu-button"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={23} />
          </button>

          <div className="cp-breadcrumb">
            <span>Workspace</span>
            <span> / </span>
            <strong>{activePage}</strong>
          </div>

          <div className="cp-topbar-actions">
            <div style={{
  display: "flex",
  alignItems: "center",
  gap: 12,
  flexWrap: "wrap"
}}>
  <span style={{
    fontWeight: 600,
    fontSize: 14
  }}>
    {user?.name}
  </span>

  <div className="cp-top-avatar">
    {initials}
  </div>

  <button
    type="button"
    onClick={logout}
    style={{
      padding: "9px 16px",
      border: "1px solid #fecaca",
      borderRadius: 8,
      background: "#fef2f2",
      color: "#b91c1c",
      cursor: "pointer",
      fontWeight: 600
    }}
  >
    Logout
  </button>
</div>
          </div>
        </header>

        <div className="cp-content">
          <section className="cp-welcome">
            <div>
              <div className="cp-eyebrow">
                <Sparkles size={16} />
                YOUR AI CAREER COMPANION
              </div>

              <h1>
                {activePage === "Dashboard"
                  ? "Welcome to CareerPilot"
                  : activePage}
              </h1>

              <p>{descriptions[activePage]}</p>
            </div>
          </section>

          {/* Error message */}
          {error && (
            <div
              role="alert"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: 14,
                marginBottom: 20,
                background: "#fef2f2",
                color: "#b91c1c",
                borderRadius: 10,
              }}
            >
              <AlertCircle size={20} />
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                style={{
                  marginLeft: "auto",
                  border: 0,
                  background: "transparent",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>
          )}

          {/* Success message */}
          {success && (
            <div
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: 14,
                marginBottom: 20,
                background: "#dcfce7",
                color: "#166534",
                borderRadius: 10,
              }}
            >
              <CheckCircle2 size={20} />
              {success}
            </div>
          )}

          {activePage === "Dashboard" ? (
            <>
              {/* Career Overview */}
              <section className="cp-section-heading">
                <div>
                  <h2>Your Career Overview</h2>
                  <p>
                    Track your progress and improve
                    your career readiness.
                  </p>
                </div>
              </section>

              <section
                className="cp-stats-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
                  gap: 20,
                }}
              >
                {statCards.map((card) => {
                  const Icon = card.icon;

                  return (
                    <article
                      className="cp-stat-card"
                      key={card.label}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                      }}
                    >
                      <div className="cp-stat-top">
                        <span>{card.label}</span>
                        <Icon size={20} />
                      </div>

                      <strong className="cp-stat-value">
                        {card.value}
                        {card.suffix && (
                          <small>{card.suffix}</small>
                        )}
                      </strong>

                      <p className="cp-stat-foot">
                        {card.description}
                      </p>

                      <button
                        type="button"
                        onClick={() => navigate(card.page)}
                        style={{
                          marginTop: "auto",
                          paddingTop: 16,
                          border: "none",
                          background: "transparent",
                          color: "#4f46e5",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          textAlign: "left",
                        }}
                      >
                        View Details
                        <ArrowRight size={15} />
                      </button>
                    </article>
                  );
                })}
              </section>

              {/* Resume and Job Match */}
              <section
                className="cp-work-grid"
                style={{ marginTop: 25 }}
              >
                <article className="cp-panel cp-upload-panel">
                  <div className="cp-panel-heading">
                    <div>
                      <span className="cp-panel-kicker">
                        RESUME ANALYSIS
                      </span>

                      <h2>Upload Your Resume</h2>

                      <p>
                        Analyze your PDF resume and
                        check your ATS score.
                      </p>
                    </div>

                    <Upload size={24} />
                  </div>

                  <div
                    style={{
                      border: "2px dashed #a5b4fc",
                      padding: 25,
                      borderRadius: 14,
                      background: "#f8faff",
                      textAlign: "center",
                      marginTop: 20,
                    }}
                  >
                    <FileText
                      size={35}
                      color="#6366f1"
                    />

                    <p style={{ overflowWrap: "anywhere" }}>
                      {resumeFile
                        ? resumeFile.name
                        : "Choose your PDF resume"}
                    </p>

                    {resumeFile && (
                      <p
                        style={{
                          color: "#166534",
                          fontWeight: 600,
                        }}
                      >
                        ✓ Shared Resume Ready
                      </p>
                    )}

                    <input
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
                        maxWidth: 320,
                        height: "auto",
                        margin: "15px auto",
                        padding: 10,
                        background: "#ffffff",
                        borderRadius: 8,
                      }}
                    />

                    {resumeFile && (
                      <button
                        type="button"
                        onClick={removeSharedResume}
                        disabled={loading}
                        style={{
                          padding: "8px 14px",
                          border: "1px solid #fecaca",
                          borderRadius: 8,
                          background: "#ffffff",
                          color: "#b91c1c",
                          cursor: "pointer",
                        }}
                      >
                        Remove Shared Resume
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className="cp-primary-button"
                    onClick={analyzeResume}
                    disabled={loading}
                    style={primaryButtonStyle}
                  >
                    {loading
                      ? "Analyzing..."
                      : "Analyze Resume"}
                    <ArrowRight size={18} />
                  </button>

                  {(atsResult || atsScore !== null) && (
                    <div
                      style={{
                        marginTop: 20,
                        padding: 18,
                        borderRadius: 12,
                        background: "#eef2ff",
                      }}
                    >
                      <h3>
                        ATS Score: {atsScore}/100
                      </h3>

                      <p>
                        {atsResult?.rating ||
                          "Latest saved ATS score"}
                      </p>
                    </div>
                  )}
                </article>

                <article className="cp-panel cp-match-panel">
                  <span className="cp-panel-kicker">
                    JOB OPPORTUNITIES
                  </span>

                  <h2>Find Your Job Match</h2>

                  <p>
                    Paste your target job description
                    to analyze compatibility.
                  </p>

                  <textarea
                    value={jobDescription}
                    onChange={(event) =>
                      setJobDescription(event.target.value)
                    }
                    placeholder="Paste job description here..."
                    rows={7}
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: 14,
                      marginTop: 15,
                      borderRadius: 10,
                      border: "1px solid #d1d5db",
                      resize: "vertical",
                    }}
                  />

                  <button
                    type="button"
                    className="cp-primary-button"
                    onClick={() => {
                      if (!jobDescription.trim()) {
                        setError(
                          "Please enter a job description."
                        );
                        return;
                      }

                      navigate("Job Matcher");
                    }}
                    style={primaryButtonStyle}
                  >
                    Continue to Job Matcher
                    <ArrowRight size={18} />
                  </button>
                </article>
              </section>

              {/* Interview Preparation */}
              <section
                className="cp-section-heading"
                style={{ marginTop: 30 }}
              >
                <div>
                  <h2>Interview Preparation</h2>
                  <p>
                    Practice interview questions and
                    track your performance.
                  </p>
                </div>
              </section>

              <section
                className="cp-panel"
                style={{
                  marginTop: 15,
                  ...panelStyle,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 20,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <span className="cp-panel-kicker">
                      AI INTERVIEW PRACTICE
                    </span>

                    <h2 style={{ marginTop: 10 }}>
                      Prepare for Your Next Interview
                    </h2>

                    <p>
                      Practice technical questions,
                      evaluate your answers, and
                      improve your interview readiness.
                    </p>
                  </div>

                  <MessageSquare
                    size={32}
                    color="#6366f1"
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 15,
                    flexWrap: "wrap",
                    marginTop: 20,
                  }}
                >
                  <div
                    style={{
                      flex: "1 1 150px",
                      padding: 16,
                      borderRadius: 12,
                      background: "#eef2ff",
                    }}
                  >
                    <p>Latest Score</p>
                    <h2>
                      {interviewScore ?? "--"}/10
                    </h2>
                  </div>

                  <div
                    style={{
                      flex: "1 1 150px",
                      padding: 16,
                      borderRadius: 12,
                      background: "#eef2ff",
                    }}
                  >
                    <p>Total Attempts</p>
                    <h2>{interviewAttempts}</h2>
                  </div>

                  <div
                    style={{
                      flex: "1 1 150px",
                      padding: 16,
                      borderRadius: 12,
                      background: "#eef2ff",
                    }}
                  >
                    <p>Average Score</p>
                    <h2>
                      {averageInterviewScore ?? "--"}/10
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  className="cp-primary-button"
                  onClick={() => navigate("Interview Prep")}
                  style={primaryButtonStyle}
                >
                  Start Interview Practice
                  <ArrowRight size={18} />
                </button>
              </section>

              {/* Learning Roadmap */}
              <section
                className="cp-section-heading"
                style={{ marginTop: 30 }}
              >
                <div>
                  <h2>Learning Roadmap Progress</h2>
                  <p>
                    Track your progress toward learning
                    the skills required for your target job.
                  </p>
                </div>
              </section>

              <section
                className="cp-panel"
                style={{
                  marginTop: 15,
                  ...panelStyle,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 15,
                  }}
                >
                  <div>
                    <span className="cp-panel-kicker">
                      PERSONALIZED LEARNING
                    </span>

                    <h2 style={{ marginTop: 10 }}>
                      Your Learning Progress
                    </h2>
                  </div>

                  <BookOpen
                    size={30}
                    color="#6366f1"
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginTop: 20,
                  }}
                >
                  <span>Overall Completion</span>

                  <strong
                    style={{
                      fontSize: 24,
                      color: "#4f46e5",
                    }}
                  >
                    {roadmapProgress.percentage}%
                  </strong>
                </div>

                <div
                  style={{
                    width: "100%",
                    height: 12,
                    background: "#e5e7eb",
                    borderRadius: 20,
                    overflow: "hidden",
                    marginTop: 12,
                  }}
                >
                  <div
                    style={{
                      width: `${roadmapProgress.percentage}%`,
                      height: "100%",
                      background:
                        "linear-gradient(90deg, #6366f1, #8b5cf6)",
                      borderRadius: 20,
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>

                <p style={{ marginTop: 12 }}>
                  {roadmapProgress.done} of{" "}
                  {roadmapProgress.total} tasks completed
                </p>

                <button
                  type="button"
                  className="cp-primary-button"
                  onClick={() => navigate("Learning Roadmap")}
                  style={primaryButtonStyle}
                >
                  Continue Learning
                  <ArrowRight size={18} />
                </button>
              </section>

              {/* Career Tools */}
              <section
                className="cp-section-heading"
                style={{ marginTop: 30 }}
              >
                <div>
                  <h2>Explore Career Tools</h2>
                  <p>
                    Everything you need for career growth.
                  </p>
                </div>
              </section>

              <section className="cp-tools-grid">
                {navigation.slice(1).map((item) => {
                  const Icon = item.icon;

                  return (
                    <button
                      type="button"
                      className="cp-tool-card"
                      key={item.name}
                      onClick={() => navigate(item.name)}
                    >
                      <div className="cp-tool-icon">
                        <Icon size={24} />
                      </div>

                      <strong>{item.name}</strong>

                      <span>
                        {descriptions[item.name]}
                      </span>

                      <ArrowRight
                        className="cp-tool-arrow"
                        size={18}
                      />
                    </button>
                  );
                })}
              </section>

              {/* Missing Skills */}
              {missingSkills.length > 0 && (
                <section
                  className="cp-panel"
                  style={{ marginTop: 25 }}
                >
                  <h2>Your Missing Skills</h2>

                  <p>
                    Skills identified during your
                    latest job analysis.
                  </p>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 10,
                      marginTop: 15,
                    }}
                  >
                    {missingSkills.map((skill, index) => (
                      <span
                        key={index}
                        style={{
                          padding: "8px 14px",
                          background: "#eef2ff",
                          color: "#4338ca",
                          borderRadius: 20,
                        }}
                      >
                        {typeof skill === "string"
                          ? skill
                          : skill?.skill ||
                            skill?.name ||
                            "Unknown skill"}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="cp-primary-button"
                    onClick={() =>
                      navigate("Learning Roadmap")
                    }
                    style={primaryButtonStyle}
                  >
                    View Learning Roadmap
                    <ArrowRight size={18} />
                  </button>
                </section>
              )}
            </>
          ) : (
            <section className="cp-active-page">
              {renderPage()}
            </section>
          )}

          <footer className="cp-footer">
            <span>CareerPilot</span>
            <span>Your AI Career & Job Assistant</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
