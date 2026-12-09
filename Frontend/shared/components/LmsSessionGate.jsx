
import { useCallback, useEffect, useState } from "react";
import { goToLogin, portalForRole, sessionKey, verifyLmsSession } from "../lmsSession.js";

export function LoginRedirect() {
  useEffect(goToLogin, []);
  return null;
}

export function useVerifiedSession() {
  const [state, setState] = useState({ status: "checking" });
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setState({ status: "checking" });
    setAttempt((previous) => previous + 1);
  }, []);

  useEffect(() => {
    let active = true;
    verifyLmsSession().then(
      (user) => { if (active) setState({ status: "ready", user }); },
      () => { if (active) setState({ status: "error" }); },
    );
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    const onPageShow = (event) => { if (event.persisted) retry(); };
    const onStorage = (event) => { if (event.key === sessionKey || event.key === null) retry(); };
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("storage", onStorage);
    };
  }, [retry]);

  return { ...state, retry };
}

export default function LmsSessionGate({ role, children }) {
  const { status, user, retry } = useVerifiedSession();

  useEffect(() => {
    if (status !== "ready") return;
    if (!user) goToLogin();
    else if (user.role !== role) window.location.replace(portalForRole[user.role]);
  }, [status, user, role]);

  if (status === "error") {
    return (
      <main style={{ padding: "2rem" }}>
        <p role="alert">Chưa thể xác minh phiên đăng nhập.</p>
        <button type="button" onClick={retry}>Thử lại</button>
      </main>
    );
  }
  if (status !== "ready") return <p role="status" style={{ padding: "2rem" }}>Đang kiểm tra phiên đăng nhập…</p>;
  return user?.role === role ? children : null;
}
