import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { useAuth } from "./AuthContext.jsx";
import { apiFetch } from "../utils/api.js";

const CareerContext = createContext(null);

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000";

const PROGRESS_URL = `${API_URL}/progress/`;

const initialData = {
  atsScore: null,
  jobMatch: null,
  skills: [],
  skillGaps: [],
  resumeUploaded: false,
  interviewScore: null,
  interviewAttempts: 0,
  interviewScores: [],
  interviewStrengths: [],
  interviewImprovements: [],
};

function normalizeCareerData(data) {
  const normalized = { ...initialData };

  if (!data || typeof data !== "object") {
    return normalized;
  }

  for (const key of Object.keys(initialData)) {
    if (Object.hasOwn(data, key)) {
      normalized[key] = data[key];
    }
  }

  return normalized;
}

function readSavedCareerData(storageKey) {
  try {
    const saved = localStorage.getItem(storageKey);

    if (!saved) {
      return { ...initialData };
    }

    return normalizeCareerData(JSON.parse(saved));
  } catch {
    return { ...initialData };
  }
}

function writeSavedCareerData(storageKey, data) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify(data)
    );
  } catch {
    // Continue without browser storage.
  }
}

export function CareerProvider({ children }) {
  const { user } = useAuth();

  const storageKey =
    `careerpilot-career-data-v1-${user.id}`;

  const [careerData, setCareerData] = useState(
    () => readSavedCareerData(storageKey)
  );

  const [resumeFile, setResumeFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const lastSavedRef = useRef(null);
  const saveQueueRef = useRef(Promise.resolve());

  // Load existing career progress from MongoDB.
  useEffect(() => {
    let cancelled = false;

    const controller = new AbortController();

    async function loadProgress() {
      setLoading(true);
      setSyncError("");
      setIsLoaded(false);

      try {
        const response = await apiFetch(
          PROGRESS_URL,
          {
            method: "GET",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            "Unable to load career progress."
          );
        }

        const result = await response.json();

        if (cancelled) return;

        if (result.exists) {
          // MongoDB is the primary source.
          const savedData = normalizeCareerData(
            result.careerData
          );

          lastSavedRef.current =
            JSON.stringify(savedData);

          setCareerData(savedData);

          writeSavedCareerData(
            storageKey,
            savedData
          );
        } else {
          // No MongoDB record exists.
          // Keep existing user-specific browser data.
          const localData =
            readSavedCareerData(storageKey);

          lastSavedRef.current = null;

          setCareerData(localData);
        }

        setIsLoaded(true);

        console.log(
          "Career progress loaded successfully."
        );
      } catch (error) {
        if (cancelled) return;

        setSyncError(
          "Unable to connect to career progress storage."
        );

        console.error(
          "Career progress loading failed:",
          error.message
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProgress();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [storageKey, retryCount]);

  // Save user progress locally and to MongoDB.
  useEffect(() => {
    // Prevent saving before the database is loaded.
    if (!isLoaded || loading) {
      return;
    }

    const dataToSave =
      normalizeCareerData(careerData);

    writeSavedCareerData(
      storageKey,
      dataToSave
    );

    const serialized =
      JSON.stringify(dataToSave);

    if (serialized === lastSavedRef.current) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(() => {
      setSaving(true);
      setSyncError("");

      // Serialize writes to avoid overlapping saves.
      saveQueueRef.current =
        saveQueueRef.current
          .catch(() => {})
          .then(async () => {
            if (cancelled) return;

            try {
              const response = await apiFetch(
                PROGRESS_URL,
                {
                  method: "PUT",
                  headers: {
                    "Content-Type":
                      "application/json",
                  },
                  body: serialized,
                }
              );

              if (!response.ok) {
                throw new Error(
                  `Save failed (${response.status})`
                );
              }

              lastSavedRef.current = serialized;

              if (!cancelled) {
                setSyncError("");

                console.log(
                  "Career progress saved to MongoDB."
                );
              }
            } catch (error) {
              if (!cancelled) {
                setSyncError(
                  "MongoDB save failed. Browser backup retained."
                );

                console.error(
                  "Career progress save failed:",
                  error.message
                );
              }
            } finally {
              if (!cancelled) {
                setSaving(false);
              }
            }
          });
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      setSaving(false);
    };
  }, [
    careerData,
    storageKey,
    isLoaded,
    loading,
  ]);

  function updateCareerData(updates) {
    setCareerData((previous) => ({
      ...previous,
      ...updates,
    }));
  }

  function updateResumeFile(file) {
    if (file === null) {
      setResumeFile(null);
      return;
    }

    if (!(file instanceof File)) {
      throw new Error("Invalid resume file.");
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      throw new Error(
        "Please select a valid PDF resume."
      );
    }

    setResumeFile(file);
  }

  function resetCareerData() {
    setCareerData({ ...initialData });
    setResumeFile(null);
  }

  function retryLoading() {
    setRetryCount((previous) => previous + 1);
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "18px",
        }}
      >
        Loading your career progress...
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "16px",
        }}
      >
        <h2>Unable to load career progress</h2>

        <p>{syncError}</p>

        <button onClick={retryLoading}>
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <CareerContext.Provider
      value={{
        careerData,
        updateCareerData,
        resetCareerData,
        resumeFile,
        updateResumeFile,
        loading,
        saving,
        syncError,
      }}
    >
      {syncError && (
        <div
          role="alert"
          style={{
            padding: "12px",
            background: "#fff3cd",
            color: "#664d03",
            textAlign: "center",
          }}
        >
          {syncError}

          <button
            style={{ marginLeft: "12px" }}
            onClick={() => {
              lastSavedRef.current = null;

              setCareerData((previous) => ({
                ...previous,
              }));
            }}
          >
            Retry Save
          </button>
        </div>
      )}

      {children}
    </CareerContext.Provider>
  );
}

export function useCareer() {
  const context = useContext(CareerContext);

  if (!context) {
    throw new Error(
      "useCareer must be used inside CareerProvider."
    );
  }

  return context;
}