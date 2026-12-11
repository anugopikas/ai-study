const API_BASE = import.meta.env.VITE_API_URL || "/api";

function getStorage() {
  if (typeof window !== "undefined" && window.localStorage && typeof window.localStorage.getItem === "function") {
    return window.localStorage;
  }
  return null;
}

export function getStoredToken() {
  return getStorage()?.getItem("study_assistant_token") || "";
}

export function setStoredToken(token) {
  const storage = getStorage();
  if (!storage) return;
  if (token) {
    storage.setItem("study_assistant_token", token);
  } else {
    storage.removeItem("study_assistant_token");
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = data.details;
    throw error;
  }

  return data;
}
