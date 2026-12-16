const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:3000")
  .trim()
  .replace(/\/$/, "");

export interface ApiRequestOptions extends RequestInit {
  auth?: boolean;
}

function getAuthToken(): string | null {
  return localStorage.getItem("token");
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { auth = true, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);

  if (!headers.has("Content-Type") && fetchOptions.body) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAuthToken();
    if (!token) {
      throw new Error("Sesión no iniciada");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...fetchOptions,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data?.message === "string"
        ? data.message
        : `Error HTTP ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}