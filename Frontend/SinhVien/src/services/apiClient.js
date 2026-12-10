import { getStudentToken } from "./studentAuth";
import { handleExpiredSession } from "../../../shared/lmsSession.js";

const BASE_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/v1/student`
  : "/api/v1/student";

/**
 * Helper gọi API GET cho Cổng Sinh viên sử dụng Native Fetch chuẩn Web.
 * - Hỗ trợ đầy đủ các query parameters truyền vào qua config.params.
 * - Chủ động kiểm tra response.ok: ném Error khi HTTP trả về 4xx/5xx để các trang bắt được qua khối catch.
 * - Xử lý an toàn lỗi phân tích cú pháp JSON (empty body hoặc HTML response).
 */
export async function studentGet(path, config = {}) {
  // Khởi tạo URL an toàn thông qua Web URL API
  const urlObj = new URL(`${BASE_URL}${path}`, window.location.origin);

  // 2. Gắn các tham số query params từ config.params
  if (config.params && typeof config.params === "object") {
    Object.entries(config.params).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        urlObj.searchParams.set(key, String(val));
      }
    });
  }

  const finalUrl = `${urlObj.pathname}${urlObj.search}`;

  const token = getStudentToken();

  const response = await fetch(finalUrl, {
    method: "GET",
    credentials: "include",
    signal: config.signal,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(config.headers || {}),
    },
  });

  // 3. Xử lý khi HTTP trả về mã lỗi 4xx hoặc 5xx (fetch không tự ném lỗi)
  if (response.status === 401) handleExpiredSession(token);
  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage = `Yêu cầu máy chủ thất bại (HTTP ${response.status})`;
    try {
      if (errorText) {
        const parsed = JSON.parse(errorText);
        errorMessage = parsed.message || errorMessage;
      }
    } catch {
      if (errorText && errorText.length < 200) {
        errorMessage = errorText;
      }
    }
    const error = new Error(errorMessage);
    error.status = response.status;
    error.response = { status: response.status, data: errorText };
    throw error;
  }

  // 4. Xử lý phân tích cú pháp JSON an toàn
  const text = await response.text();
  if (!text || !text.trim()) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch (parseErr) {
    throw new Error("Dữ liệu trả về không đúng định dạng.", { cause: parseErr });
  }
}

export default {
  get: studentGet,
};
