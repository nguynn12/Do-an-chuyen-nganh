
import { clearLmsSession, getSessionToken, getSessionUser } from "../../../shared/lmsSession.js";

export function getStudentSession() {
  return getSessionUser("student");
}

export function getStudentUserId() {
  return String(getStudentSession()?.userKey ?? "");
}

export function getStudentUsername() {
  return getStudentSession()?.username ?? "";
}

export function isStudentAuthenticated() {
  return Boolean(getStudentSession());
}

export function getStudentToken() {
  return getSessionToken("student");
}

export const clearAuthStorage = clearLmsSession;
