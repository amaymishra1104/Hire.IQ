import axios from "axios";

export function getApiBase() {
  const env = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (env) return env;
  return "http://localhost:5000";
}

async function resolveToken(getToken) {
  if (typeof getToken !== "function") return null;
  try {
    return await getToken();
  } catch {
    return null;
  }
}

export async function authHeaders(getToken, extraHeaders = {}) {
  const token = await resolveToken(getToken);
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function apiRequest(method, path, { getToken, data, timeout } = {}) {
  const headers = await authHeaders(getToken);
  return axios({
    method,
    url: `${getApiBase()}${path}`,
    data,
    headers,
    timeout,
  });
}

export async function apiGet(path, getToken, options = {}) {
  return apiRequest("get", path, { getToken, ...options });
}

export async function apiPost(path, data, getToken, options = {}) {
  return apiRequest("post", path, { getToken, data, ...options });
}

export async function apiDelete(path, getToken, options = {}) {
  return apiRequest("delete", path, { getToken, ...options });
}

export async function apiFetchSSE(path, body, getToken, { onChunk, onSession, onDone, onError } = {}) {
  const headers = await authHeaders(getToken, { "Content-Type": "application/json" });
  let response;
  try {
    response = await fetch(`${getApiBase()}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    onError?.("Could not reach the server. Make sure the backend is running on port 5000.");
    return;
  }

  if (!response.ok) {
    let errText = response.status === 401 ? "Please sign in to continue." : "Request failed";
    try {
      const j = await response.json();
      errText = j.error || errText;
    } catch {}
    onError?.(errText);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const raw = line.slice(6).trim();
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw);
          if (parsed.type === "chunk") onChunk?.(parsed.text);
          else if (parsed.type === "session") onSession?.(parsed.sessionId);
          else if (parsed.type === "done") onDone?.(parsed);
          else if (parsed.type === "error") onError?.(parsed.error);
        } catch {}
      }
    }
  }
}
