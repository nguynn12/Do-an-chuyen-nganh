
export const sessionKey = "dlu-lms-student-session";
const legacyKeys = [
  "isLoggedIn", "userRole", "teacherToken", "studentToken", "token",
  "currentTeacherId", "currentUserKey", "currentUsername", "currentUserName",
  "currentUserEmail", "teacherUser", "rememberLogin", "studentUserKey", "studentMoodleId",
  "studentName", "studentUsername", "studentEmail", "rememberStudentLogin",
];

export const portalForRole = Object.freeze({ student: "/sinhvien", teacher: "/giangvien" });

function readSession() {
  for (const storage of [sessionStorage, localStorage]) {
    try {
      const record = JSON.parse(storage.getItem(sessionKey));
      if (record?.token) return { ...record, storage };
    } catch {
      // An unreadable record is treated as an expired local session.
    }
  }
  const legacyRole = localStorage.getItem("userRole");
  const teacherToken = localStorage.getItem("teacherToken");
  const studentToken = localStorage.getItem("studentToken") || localStorage.getItem("token");
  const token = legacyRole === "teacher" ? teacherToken : legacyRole === "student" ? studentToken : null;
  return token ? { token, storage: localStorage } : null;
}

export function getSessionUser(role) {
  const user = readSession()?.user;
  return user?.role === role ? user : null;
}

export function getSessionToken(role) {
  const session = readSession();
  return session?.user?.role === role ? session.token : "";
}

export function clearLmsSession() {
  for (const storage of [sessionStorage, localStorage]) {
    storage.removeItem(sessionKey);
    if (storage.getItem("userRole") === "student") {
      legacyKeys.forEach((key) => storage.removeItem(key));
    }
  }
}

export function saveLmsSession({ token, user }, remember) {
  if (!token || !Object.hasOwn(portalForRole, user?.role)) {
    throw new Error("Phiên đăng nhập trả về không hợp lệ.");
  }
  clearLmsSession();
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(sessionKey, JSON.stringify({ token, user }));
}

let pendingSession;

export function verifyLmsSession() {
  const current = readSession();
  if (!current) return Promise.resolve(null);
  if (pendingSession?.token === current.token) return pendingSession.result;
  const result = (async () => {
    const response = await fetch("/sinhvien/api/auth/session", {
      headers: { Authorization: `Bearer ${current.token}` },
      cache: "no-store",
    });
    if (readSession()?.token !== current.token) return verifyLmsSession();
    if (response.status === 401 || response.status === 403) {
      clearLmsSession();
      return null;
    }
    if (!response.ok) throw new Error("Chưa thể xác minh phiên đăng nhập.");
    const { user } = await response.json();
    if (!Object.hasOwn(portalForRole, user?.role)) throw new Error("Phiên đăng nhập trả về không hợp lệ.");
    if (readSession()?.token !== current.token) return verifyLmsSession();
    current.storage.setItem(sessionKey, JSON.stringify({ token: current.token, user }));
    if (localStorage.getItem("userRole") === "student") {
      legacyKeys.forEach((key) => localStorage.removeItem(key));
    }
    return user;
  })().finally(() => {
    if (pendingSession?.result === result) pendingSession = undefined;
  });
  pendingSession = { token: current.token, result };
  return result;
}

export function goToLogin() {
  const inStudentPortal = /^\/sinhvien(?:\/|$)/.test(window.location.pathname);
  window.location.replace(inStudentPortal ? "/sinhvien/dang-nhap" : "/login");
}

export function handleExpiredSession(token) {
  if (token && readSession()?.token === token) {
    clearLmsSession();
    goToLogin();
  }
}
