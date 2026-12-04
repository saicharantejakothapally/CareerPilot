
import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../utils/api.js";
import { useCareer } from "../context/CareerContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import "./LearningRoadmap.css";

const STORAGE_KEY = "careerpilot-learning-roadmap-v1";

const SKILL_PLANS = {
  fastapi: [
    ["Learn FastAPI fundamentals", "Understand app creation, routes, path parameters and query parameters.", "Learn", "45 min"],
    ["Build GET and POST endpoints", "Create endpoints that return data and accept validated input.", "Practice", "60 min"],
    ["Learn Pydantic validation", "Define request and response models and handle invalid input.", "Learn", "45 min"],
    ["Build a mini REST API", "Create a job application API with create, list and retrieve operations.", "Project", "90 min"],
    ["Test using Swagger UI", "Open /docs and test successful and invalid requests.", "Practice", "45 min"],
  ],
  docker: [
    ["Understand Docker basics", "Learn images, containers, Dockerfiles and registries.", "Learn", "45 min"],
    ["Install and test Docker", "Set up Docker Desktop and run a simple container.", "Practice", "45 min"],
    ["Write a Dockerfile", "Package a Python application with its dependencies.", "Practice", "60 min"],
    ["Containerize an API", "Build and run a FastAPI application inside a container.", "Project", "90 min"],
    ["Practice Docker commands", "Inspect logs, stop containers, rebuild images and troubleshoot errors.", "Practice", "45 min"],
  ],
  "rest api": [
    ["Learn HTTP and REST concepts", "Understand resources, URLs, status codes and request methods.", "Learn", "45 min"],
    ["Practice CRUD endpoints", "Implement GET, POST, PUT or PATCH, and DELETE.", "Practice", "60 min"],
    ["Handle API responses", "Return appropriate status codes and consistent JSON.", "Learn", "45 min"],
    ["Build a CRUD API", "Create a task-management API with input validation.", "Project", "90 min"],
    ["Test API behavior", "Test valid requests, invalid IDs and error responses.", "Practice", "45 min"],
  ],
  python: [
    ["Review Python fundamentals", "Practice variables, conditions, loops, functions and collections.", "Learn", "45 min"],
    ["Practice problem solving", "Solve exercises involving strings, lists, dictionaries and sets.", "Practice", "60 min"],
    ["Learn exception handling", "Use try, except, modules and file handling.", "Learn", "45 min"],
    ["Build a Python mini-project", "Create a command-line application with reusable functions.", "Project", "90 min"],
    ["Test and improve your code", "Try edge cases, fix errors and refactor repeated code.", "Practice", "45 min"],
  ],
  java: [
    ["Learn Java fundamentals", "Practice variables, data types, conditions and loops.", "Learn", "60 min"],
    ["Practice methods and arrays", "Write reusable methods and solve array exercises.", "Practice", "60 min"],
    ["Understand OOP", "Learn classes, objects, inheritance, encapsulation and polymorphism.", "Learn", "60 min"],
    ["Build a Java mini-project", "Create a student record or library management application.", "Project", "90 min"],
    ["Solve coding exercises", "Practice strings, arrays and basic problem solving.", "Practice", "45 min"],
  ],
  flask: [
    ["Learn Flask fundamentals", "Create a Flask application and define routes.", "Learn", "45 min"],
    ["Handle requests and responses", "Practice parameters, request bodies and JSON responses.", "Practice", "60 min"],
    ["Add input validation", "Validate incoming data and return useful errors.", "Learn", "45 min"],
    ["Build a Flask API", "Create a CRUD API for managing tasks.", "Project", "90 min"],
    ["Test your API", "Check endpoints, status codes and invalid input.", "Practice", "45 min"],
  ],
  mysql: [
    ["Learn MySQL fundamentals", "Create databases and tables and practice basic queries.", "Learn", "45 min"],
    ["Practice CRUD operations", "Use SELECT, INSERT, UPDATE and DELETE.", "Practice", "60 min"],
    ["Learn joins and relationships", "Use primary keys, foreign keys and joins.", "Learn", "60 min"],
    ["Build a database project", "Design a database for a job application tracker.", "Project", "90 min"],
    ["Practice queries and constraints", "Use aggregation, filtering and constraints.", "Practice", "45 min"],
  ],
  javascript: [
    ["Review JavaScript fundamentals", "Practice variables, functions, arrays and objects.", "Learn", "45 min"],
    ["Practice array methods", "Use map, filter, find, reduce and destructuring.", "Practice", "45 min"],
    ["Learn asynchronous JavaScript", "Understand promises, async/await and fetch.", "Learn", "60 min"],
    ["Build a web application", "Fetch API data and display it in a responsive interface.", "Project", "90 min"],
    ["Handle errors and test", "Handle loading, empty and failed-request states.", "Practice", "45 min"],
  ],
  react: [
    ["Review React fundamentals", "Practice components, JSX, props and lists.", "Learn", "45 min"],
    ["Manage component state", "Use useState and event handlers.", "Practice", "45 min"],
    ["Learn effects and forms", "Practice useEffect, inputs and validation.", "Learn", "60 min"],
    ["Build a React mini-project", "Create a task tracker or job application dashboard.", "Project", "90 min"],
    ["Connect to a backend API", "Use fetch and handle API errors and loading.", "Practice", "60 min"],
  ],
  sql: [
    ["Review SQL fundamentals", "Practice SELECT, WHERE, ORDER BY and DISTINCT.", "Learn", "45 min"],
    ["Practice joins", "Use INNER JOIN and LEFT JOIN.", "Practice", "60 min"],
    ["Learn aggregation", "Practice COUNT, SUM, GROUP BY and HAVING.", "Learn", "45 min"],
    ["Solve query exercises", "Write queries involving multiple tables and subqueries.", "Practice", "60 min"],
    ["Create a database project", "Design tables and queries for an application.", "Project", "90 min"],
  ],
};

const DEFAULT_PLAN = [
  ["Understand the fundamentals", "Study the core concepts using official documentation.", "Learn", "45 min"],
  ["Follow a guided tutorial", "Complete a beginner tutorial.", "Practice", "60 min"],
  ["Practice core tasks", "Complete three small exercises.", "Practice", "60 min"],
  ["Build a mini-project", "Create a project demonstrating this skill.", "Project", "90 min"],
  ["Review and demonstrate", "Test your work and document what you learned.", "Review", "45 min"],
];

function normalizeSkills(skills) {
  if (!Array.isArray(skills)) return [];

  const unique = new Map();

  skills.forEach((item) => {
    const value =
      typeof item === "string"
        ? item
        : item?.skill || item?.name || "";

    const skill = String(value).trim();

    if (skill && !unique.has(skill.toLowerCase())) {
      unique.set(skill.toLowerCase(), skill);
    }
  });

  return [...unique.values()];
}

function getPlanForSkill(skill) {
  const name = skill.toLowerCase().trim();

  if (SKILL_PLANS[name]) return SKILL_PLANS[name];

  if (name.includes("fastapi") || name.includes("fast api")) {
    return SKILL_PLANS.fastapi;
  }

  if (name.includes("docker")) {
    return SKILL_PLANS.docker;
  }

  if (
    (name.includes("rest") && name.includes("api")) ||
    name.includes("api development") ||
    name.includes("backend development")
  ) {
    return SKILL_PLANS["rest api"];
  }

  if (name.includes("flask")) return SKILL_PLANS.flask;
  if (name.includes("mysql")) return SKILL_PLANS.mysql;
  if (name.includes("javascript") || name === "js") {
    return SKILL_PLANS.javascript;
  }
  if (name.includes("java")) return SKILL_PLANS.java;
  if (name.includes("python")) return SKILL_PLANS.python;
  if (name.includes("react")) return SKILL_PLANS.react;
  if (name.includes("sql") || name.includes("database")) {
    return SKILL_PLANS.sql;
  }

  return DEFAULT_PLAN;
}

function createRoadmap(skills, totalDays) {
  const selected = normalizeSkills(skills);
  const days = Math.max(1, Number(totalDays) || 7);

  const allTasks = selected.flatMap((skill) =>
    getPlanForSkill(skill).map((item, index) => ({
      id: `${skill.toLowerCase()}-${index}`,
      skill,
      title: item[0],
      detail: item[1],
      type: item[2],
      duration: item[3],
    }))
  );

  return allTasks.map((task, index) => ({
    ...task,
    day:
      Math.floor(
        (index / Math.max(1, allTasks.length)) * days
      ) + 1,
  })).sort((a, b) => a.day - b.day);
}

function readSavedRoadmap(storageKey) {
  try {
    const saved = JSON.parse(
      localStorage.getItem(storageKey) || "{}"
    );

    return saved && typeof saved === "object"
      ? saved
      : {};
  } catch {
    return {};
  }
}

export default function LearningRoadmap() {
  const { careerData } = useCareer();
  const { user } = useAuth();
  const storageKey = `${STORAGE_KEY}-${user.id}`;

  const [saved] = useState(() => readSavedRoadmap(storageKey));

  const missingSkills = useMemo(
    () => normalizeSkills(careerData?.skillGaps),
    [careerData?.skillGaps]
  );

  const [skillsInput, setSkillsInput] = useState(
    Array.isArray(saved.roadmapSkills)
      ? saved.roadmapSkills.join(", ")
      : ""
  );

  const [duration, setDuration] = useState(
    String(saved.duration || "7")
  );

  const [roadmapSkills, setRoadmapSkills] = useState(
    normalizeSkills(saved.roadmapSkills)
  );

  const [completed, setCompleted] = useState(
    saved.completed &&
      typeof saved.completed === "object"
      ? saved.completed
      : {}
  );

  const [generated, setGenerated] = useState(
    Boolean(saved.generated && saved.roadmapSkills?.length)
  );

  const [error, setError] = useState("");

  const missingSignature = missingSkills
    .map((skill) => skill.toLowerCase())
    .sort()
    .join("|");

  const [lastAppliedSignature, setLastAppliedSignature] =
    useState(saved.sourceSignature || "");

  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [loadRetry, setLoadRetry] = useState(0);
  const [saveRetry, setSaveRetry] = useState(0);

  const lastSavedRef = useRef("");
  const queueRef = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadRoadmap() {
      setLoaded(false);
      setSyncError("");

      try {
        const response = await apiFetch("/progress/roadmap", {
          method: "GET",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load roadmap.");
        }

        const data = await response.json();

        if (!active) return;

        const roadmap = data.exists
          ? data.roadmap
          : readSavedRoadmap(storageKey);

        const skills = normalizeSkills(
          roadmap.roadmapSkills
        ).slice(0, 8);

        const days = [3, 7, 14, 30].includes(
          Number(roadmap.duration)
        ) ? Number(roadmap.duration) : 7;

        const validIds = new Set(
          createRoadmap(skills, days).map(task => task.id)
        );

        const checked = Object.fromEntries(
          Object.entries(roadmap.completed || {})
            .filter(([id, value]) =>
              validIds.has(id) && value === true
            )
        );

        const normalized = {
          roadmapSkills: skills,
          duration: days,
          completed: checked,
          generated: Boolean(
            roadmap.generated && skills.length
          ),
          sourceSignature: roadmap.sourceSignature || "",
        };

        lastSavedRef.current = data.exists
          ? JSON.stringify(normalized)
          : "";

        setRoadmapSkills(skills);
        setSkillsInput(skills.join(", "));
        setDuration(String(days));
        setCompleted(checked);
        setGenerated(normalized.generated);
        setLastAppliedSignature(
          normalized.sourceSignature
        );

        setLoaded(true);
      } catch (err) {
        if (active && err.name !== "AbortError") {
          setSyncError(err.message);
        }
      }
    }

    loadRoadmap();

    return () => {
      active = false;
      controller.abort();
    };
  }, [storageKey, loadRetry]);

  useEffect(() => {
    if (!loaded || generated) return;

    if (
      !missingSignature ||
      missingSignature === lastAppliedSignature
    ) return;

    const selected = missingSkills.slice(0, 8);

    setSkillsInput(selected.join(", "));
    setRoadmapSkills(selected);
    setCompleted({});
    setLastAppliedSignature(missingSignature);
  }, [
    loaded,
    generated,
    missingSignature,
    lastAppliedSignature,
    missingSkills,
  ]);

  useEffect(() => {
    if (!loaded) return;

    const validIds = new Set(
      createRoadmap(roadmapSkills, duration)
        .map(task => task.id)
    );

    const payload = {
      roadmapSkills,
      duration: Number(duration),
      completed: Object.fromEntries(
        Object.entries(completed).filter(
          ([id, value]) =>
            validIds.has(id) && value === true
        )
      ),
      generated,
      sourceSignature: lastAppliedSignature,
    };

    const serialized = JSON.stringify(payload);

    try {
      localStorage.setItem(storageKey, serialized);
    } catch {
      // MongoDB remains the primary storage.
    }

    let active = true;
    setSaving(true);

    const timer = setTimeout(() => {
      queueRef.current = queueRef.current
        .catch(() => {})
        .then(async () => {
          if (!active) return;

          if (serialized === lastSavedRef.current) {
            setSaving(false);
            setSyncError("");
            return;
          }

          try {
            const response = await apiFetch(
              "/progress/roadmap",
              {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                },
                body: serialized,
              }
            );

            if (!response.ok) {
              throw new Error(
                `Roadmap save failed: ${response.status}`
              );
            }

            lastSavedRef.current = serialized;

            if (active) {
              setSyncError("");
            }
          } catch (err) {
            if (active) {
              setSyncError(err.message);
            }
          } finally {
            if (active) setSaving(false);
          }
        });
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    loaded,
    roadmapSkills,
    duration,
    completed,
    generated,
    lastAppliedSignature,
    storageKey,
    saveRetry,
  ]);

  const tasks = useMemo(
    () => createRoadmap(roadmapSkills, duration),
    [roadmapSkills, duration]
  );

  const doneCount = tasks.filter(
    (task) => completed[task.id]
  ).length;

  const progress = tasks.length
    ? Math.round((doneCount / tasks.length) * 100)
    : 0;

  function generateRoadmap(event) {
    event.preventDefault();

    const skills = normalizeSkills(
      skillsInput.split(/[,;\n]+/)
    );

    if (skills.length === 0) {
      setError("Please enter at least one skill.");
      return;
    }

    if (skills.length > 8) {
      setError("Please enter up to 8 skills.");
      return;
    }

    setRoadmapSkills(skills);
    setCompleted({});
    setGenerated(true);
    setError("");
  }

  function toggleTask(taskId) {
    setCompleted((previous) => ({
      ...previous,
      [taskId]: !previous[taskId],
    }));
  }

  function resetProgress() {
    if (!window.confirm("Reset all roadmap progress?")) {
      return;
    }

    setCompleted({});
  }

  if (!loaded) {
    return (
      <main className="learning-page">
        <h1>Personalized Learning Roadmap</h1>
        <p>{syncError || "Loading your saved roadmap..."}</p>
        {syncError && (
          <button
            className="learning-primary-button"
            onClick={() => setLoadRetry(n => n + 1)}
          >
            Retry connection
          </button>
        )}
      </main>
    );
  }

  return (
    <main className="learning-page">
      <header className="learning-header">
        <div>
          <p className="learning-eyebrow">
            CAREER INTELLIGENCE / 03
          </p>

          <h1>Personalized Learning Roadmap</h1>

          <p className="learning-subtitle">
            Turn your skill gaps into a practical learning
            plan, one task at a time.
          </p>
        </div>
      </header>

      <div className="learning-help" role="status">
        {saving
          ? "Saving learning progress..."
          : syncError
          ? syncError
          : "Learning progress synced with MongoDB"}
        {syncError && !saving && (
          <button
            type="button"
            onClick={() => setSaveRetry(n => n + 1)}
          >
            Retry save
          </button>
        )}
      </div>

      <section className="learning-setup">
        <div className="learning-section-heading">
          <span className="learning-step">
            STEP 01
          </span>

          <h2>Build your roadmap</h2>

          <p>
            Enter the missing skills from your Skill Gap
            Analysis report.
          </p>
        </div>

        {missingSkills.length > 0 && (
          <p className="learning-help">
            Your latest Skill Gap results have been
            loaded automatically.
            {missingSkills.length > 8 &&
              " The first 8 skills are selected."}
          </p>
        )}

        <form
          onSubmit={generateRoadmap}
          className="learning-form"
        >
          <label htmlFor="roadmap-skills">
            Skills to develop
          </label>

          <textarea
            id="roadmap-skills"
            value={skillsInput}
            onChange={(event) =>
              setSkillsInput(event.target.value)
            }
            placeholder="Example: FastAPI, Docker, REST API"
            rows={3}
          />

          <p className="learning-help">
            Separate skills with commas. Maximum 8 skills.
          </p>

          <label htmlFor="roadmap-duration">
            Learning timeline
          </label>

          <select
            id="roadmap-duration"
            value={duration}
            onChange={(event) =>
              setDuration(event.target.value)
            }
          >
            <option value="3">3 days - Intensive</option>
            <option value="7">7 days - Focused</option>
            <option value="14">14 days - Steady</option>
            <option value="30">30 days - Extended</option>
          </select>

          {error && (
            <p className="learning-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="learning-primary-button"
          >
            Generate my roadmap
          </button>
        </form>
      </section>

      {generated && (
        <section className="learning-report">
          <div className="learning-report-heading">
            <div>
              <span className="learning-step">
                STEP 02
              </span>

              <h2>Your learning plan</h2>

              <p>
                {roadmapSkills.length} skills Â· {duration}
                {" "}days Â· {tasks.length} learning tasks
              </p>
            </div>

            <button
              type="button"
              className="learning-reset-button"
              onClick={resetProgress}
            >
              Reset progress
            </button>
          </div>

          <div className="learning-progress-card">
            <div className="learning-progress-label">
              <span>Overall progress</span>
              <strong>{progress}%</strong>
            </div>

            <div
              className="learning-progress-track"
              role="progressbar"
              aria-label="Learning roadmap progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="learning-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p>
              {doneCount} of {tasks.length} tasks completed
            </p>
          </div>

          <div className="learning-skill-chips">
            {roadmapSkills.map((skill) => (
              <span
                className="learning-skill-chip"
                key={skill}
              >
                {skill}
              </span>
            ))}
          </div>

          <div className="learning-task-list">
            {tasks.map((task) => (
              <article
                key={task.id}
                className={`learning-task-card ${
                  completed[task.id] ? "is-complete" : ""
                }`}
              >
                <label className="learning-task-check">
                  <input
                    type="checkbox"
                    checked={Boolean(completed[task.id])}
                    onChange={() => toggleTask(task.id)}
                    aria-label={`Complete ${task.title}`}
                  />

                  <span className="learning-custom-check" />
                </label>

                <div className="learning-task-content">
                  <div className="learning-task-meta">
                    <span>DAY {task.day}</span>
                    <span>{task.type}</span>
                    <span>{task.duration}</span>
                  </div>

                  <h3>{task.title}</h3>
                  <p>{task.detail}</p>

                  <span className="learning-for-skill">
                    Skill: {task.skill}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {progress === 100 && (
            <div className="learning-success">
              <strong>Roadmap completed!</strong>

              <p>
                Review your projects and update your
                resume with skills you can demonstrate.
              </p>
            </div>
          )}
        </section>
      )}

      <footer className="learning-footer">
        CareerPilot Â· Your next skill, your next opportunity.
      </footer>
    </main>
  );
}
