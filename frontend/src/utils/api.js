const API_BASE =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000";

const TOKEN_KEY = "careerpilot-access-token";

export async function apiFetch(url, options = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY);

  if (!token) {
    window.location.replace("/login");
    throw new Error("Please log in to continue.");
  }

  const target = new URL(url, API_BASE);

  if (target.origin !== new URL(API_BASE).origin) {
    throw new Error("Invalid API destination.");
  }

  const headers = new Headers(options.headers || {});

  headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(target.href, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    if (sessionStorage.getItem(TOKEN_KEY) === token) {
      sessionStorage.removeItem(TOKEN_KEY);
      window.location.replace("/login");
    }

    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  return response;
}