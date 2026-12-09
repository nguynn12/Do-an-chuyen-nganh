
import { clearLmsSession, getSessionToken, getSessionUser } from "../../../shared/lmsSession.js";

export function getTeacherSession() {
  const user = getSessionUser("teacher");
  return user ? { ...user, teacherId: Number(user.moodleUserId) || null } : null;
}

export function isTeacherAuthenticated() {
  return Boolean(getTeacherSession());
}

export function getTeacherToken() {
  return getSessionToken("teacher");
}

export async function ensureTeacherToken() {
  return getTeacherToken();
}

export const clearTeacherSession = clearLmsSession;
