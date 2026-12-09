import { getStudentToken } from "./studentAuth";
import { handleExpiredSession } from "../../../shared/lmsSession.js";

export async function forumRequest(path, { method = "GET", body, params, signal } = {}) {
  const query = params ? `?${new URLSearchParams(params)}` : "";
  const token = getStudentToken();
  const response = await fetch(`/sinhvien/api/v1/student/forum${path}${query}`, {
    method,
    signal,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) handleExpiredSession(token);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const message = response.status === 401
      ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để dùng diễn đàn."
      : data?.message || "Không thể kết nối diễn đàn. Vui lòng thử lại.";
    throw new Error(message);
  }
  return data;
}

export function deleteForumTopic(topicId) {
  return forumRequest(`/topics/${topicId}`, { method: "DELETE" });
}

export function deleteForumReply(replyId) {
  return forumRequest(`/replies/${replyId}`, { method: "DELETE" });
}
