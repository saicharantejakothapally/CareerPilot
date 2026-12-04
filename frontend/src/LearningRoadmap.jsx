
import { useEffect, useMemo, useState } from "react";
import { useCareer } from "../context/CareerContext.jsx";
import "./LearningRoadmap.css";

const LESSONS = {
  "rest api": {
    title: "REST API Fundamentals",
    topics: [
      "Understand HTTP methods and status codes",
      "Learn JSON requests and responses",
      "Practice CRUD operations and API testing",
    ],
    project: "Create and test a CRUD API",
    resources: [
      {
        label: "MDN HTTP Documentation",
        url: "https://developer.mozilla.org/en-US/docs/Web/HTTP",
      },
    ],
  },
  fastapi: {
    title: "FastAPI Development",
    topics: [
      "Learn routing and path parameters",
      "Practice Pydantic request validation",
      "Explore Swagger documentation and databases",
    ],
    project: "Build a student management API",
    resources: [
      {
        label: "FastAPI Official Tutorial",
        url: "https://fastapi.tiangolo.com/tutorial/",
      },
    ],
  },
  docker: {
    title: "Docker Fundamentals",
    topics: [
      "Understand images and containers",
      "Learn how to write a Dockerfile",
      "Build and run a Docker container",
    ],
    project: "Containerize a FastAPI application",
    resources: [
      {
        label: "Docker Official Guide",
        url: "https://docs.docker.com/get-started/",
      },
    ],
  },
};

const STORAGE_KEY = "careerpilot-roadmap-progress-v1";

function normalizeSkill(item) {
  const value =
    typeof item === "string"
      ? item
      : item?.skill || item?.name || "";

  return String(value).trim().toLowerCase();
}

export default function LearningRoadmap() {
  const { careerData } = useCareer();

  const missingSkills = useMemo(() => {
    const gaps = Array.isArray(careerData.skillGaps)
      ? careerData.skillGaps
      : [];

    return [...new Set(gaps.map(normalizeSkill).filter(Boolean))];
  }, [careerData.skillGaps]);

  const signature = [...missingSkills].sort().join("|");

  const [savedProgress, setSavedProgress] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(savedProgress)
      );
    } catch {
      // The roadmap can work without browser storage.
    }
  }, [savedProgress]);

  const completed = savedProgress[signature] || {};

  const roadmap = missingSkills.map((skill, index) => {
    const lesson = LESSONS[skill];

    return {
      skill,
      week: index + 1,
      title: lesson?.title || `Learn ${skill}`,
      topics: lesson?.topics || [
        `Study the fundamentals of ${skill}`,
        `Practice ${skill} with exercises`,
        `Build a small project using ${skill}`,
      ],
      project:
        lesson?.project ||
        `Build a practical project using ${skill}`,
      resources: lesson?.resources || [],
    };
  });

  const totalActivities = roadmap.reduce(
    (total, item) => total + item.topics.length + 1,
    0
  );

  const completedActivities = roadmap.reduce((total, item) => {
    const finishedTopics = item.topics.filter(
      (_, index) => completed[`${item.skill}-topic-${index}`]
    ).length;

    const finishedProject = completed[`${item.skill}-project`]
      ? 1
      : 0;

    return total + finishedTopics + finishedProject;
  }, 0);

  const progress = totalActivities
    ? Math.round((completedActivities / totalActivities) * 100)
    : 0;

  function toggleActivity(key) {
    setSavedProgress((previous) => ({
      ...previous,
      [signature]: {
        ...(previous[signature] || {}),
        [key]: !previous[signature]?.[key],
      },
    }));
  }

  function resetProgress() {
    if (!window.confirm("Reset your learning progress?")) {
      return;
    }

    setSavedProgress((previous) => ({
      ...previous,
      [signature]: {},
    }));
  }

  return (
    <div className="lr-page">
      <div className="lr-heading">
        <span className="lr-kicker">
          PERSONALIZED LEARNING
        </span>

        <h2>Learning Roadmap</h2>

        <p>
          Your learning plan based on the missing skills
          identified by CareerPilot.
        </p>
      </div>

      {roadmap.length === 0 ? (
        <section className="lr-card">
          <h3>No missing skills saved yet</h3>

          <p>
            Open Skill Gap Analysis, upload your resume,
            enter a job description, and run the analysis.
            Your missing skills will appear here.
          </p>
        </section>
      ) : (
        <>
          <section className="lr-card">
            <div className="lr-progress-head">
              <div>
                <h3>Your Learning Progress</h3>
                <p>
                  {completedActivities} of {totalActivities}
                  {" "}activities completed
                </p>
              </div>

              <strong>{progress}%</strong>
            </div>

            <div
              className="lr-track"
              role="progressbar"
              aria-label="Learning progress"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div style={{ width: `${progress}%` }} />
            </div>

            <p className="lr-small">
              {roadmap.length} skills to develop.
              Suggested pace: one skill per week.
            </p>
          </section>

          <div className="lr-grid">
            {roadmap.map((item) => (
              <section className="lr-card" key={item.skill}>
                <span className="lr-week">
                  WEEK {item.week}
                </span>

                <h3>{item.title}</h3>

                <p className="lr-small">
                  Target skill: {item.skill}
                </p>

                <h4>Learning Checklist</h4>

                {item.topics.map((topic, index) => {
                  const key = `${item.skill}-topic-${index}`;

                  return (
                    <label className="lr-check" key={key}>
                      <input
                        type="checkbox"
                        checked={Boolean(completed[key])}
                        onChange={() => toggleActivity(key)}
                      />

                      <span>{topic}</span>
                    </label>
                  );
                })}

                <h4>Hands-on Project</h4>

                <label className="lr-check">
                  <input
                    type="checkbox"
                    checked={Boolean(
                      completed[`${item.skill}-project`]
                    )}
                    onChange={() =>
                      toggleActivity(`${item.skill}-project`)
                    }
                  />

                  <span>{item.project}</span>
                </label>

                {item.resources.map((resource) => (
                  <a
                    className="lr-resource"
                    key={resource.url}
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {resource.label} ↗
                  </a>
                ))}
              </section>
            ))}
          </div>

          <section className="lr-card">
            <h3>Final Integration Project</h3>

            <p>
              Combine your new skills into one practical
              GitHub project. Add documentation, screenshots,
              setup instructions, and API examples.
            </p>

            <button
              type="button"
              className="lr-reset"
              onClick={resetProgress}
            >
              Reset Roadmap Progress
            </button>
          </section>
        </>
      )}
    </div>
  );
}
