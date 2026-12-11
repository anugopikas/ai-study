function normalizeApiBase(rawBase) {
  const value = (rawBase || "/api").trim().replace(/\/+$/, "");
  if (!value) return "/api";
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (!url.pathname || url.pathname === "/") {
        return `${url.origin}/api`;
      }
    } catch {
      // Keep raw value if URL parsing fails
    }
  }
  return value;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);
const DEFAULT_TIMEOUT_MS = 45000;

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

function getFallbackStatusMessage(status) {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "Requested resource was not found.";
  if (status === 413) return "Uploaded payload is too large.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status === 502 || status === 503 || status === 504) {
    return "Service is temporarily unavailable. Please try again shortly.";
  }
  return `Server returned an unexpected error (${status}).`;
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Request timed out. Please try again.");
    }
    throw new Error("Unable to reach the server. Please check your connection and API configuration.");
  } finally {
    clearTimeout(timer);
  }

  let data = {};
  const contentType = response.headers?.get?.("content-type") || "";
  if (contentType.includes("application/json") || typeof response.json === "function") {
    data = await response.json().catch(() => ({}));
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      token &&
      !path.startsWith("/auth/login") &&
      !path.startsWith("/auth/register") &&
      !path.startsWith("/auth/logout") &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new CustomEvent("studymate:unauthorized"));
    }

    const error = new Error(data.message || getFallbackStatusMessage(response.status));
    error.status = response.status;
    error.details = data.details;
    throw error;
  }

  return data;
}

export { API_BASE, normalizeApiBase };
