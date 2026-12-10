import { getTeacherToken } from "./authService";

const API_URL = import.meta.env.VITE_API_URL || "/api";

export async function apiGet(path) {
  const token = getTeacherToken();
  const response = await fetch(`${API_URL}${path}`, {
    method: "GET",
    credentials: "include",
    headers: {
      ...(token && { Authorization: "Bearer " + token }),
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `API error: ${response.status}`);
  }

  return response.json();
}
