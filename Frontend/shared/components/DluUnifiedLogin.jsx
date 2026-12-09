
import { useEffect, useRef, useState } from "react";
import { Activity, BarChart3, Eye, EyeOff, LineChart, LockKeyhole, UserRound } from "lucide-react";
import campus from "../assets/anh_dai_hoc_da_lat_clean.jpg";
import logo from "../assets/logo_dlu_login_official.png";
import { portalForRole, saveLmsSession } from "../lmsSession.js";
import { useVerifiedSession } from "./LmsSessionGate.jsx";
import "../styles/Login.css";

const highlights = [
  [LineChart, "Phân tích học tập", "Trực quan hóa tiến độ, điểm số và mức độ tham gia"],
  [BarChart3, "Quản lý hiệu quả", "Theo dõi lớp học và phát hiện sớm sinh viên cần hỗ trợ"],
  [Activity, "Hỗ trợ ra quyết định", "Báo cáo trực quan về kết quả học tập"],
];

let googleScript;

function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const identity = window.google?.accounts?.id;
      if (identity) resolve(identity);
      else reject(new Error("Không thể tải đăng nhập Google."));
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return googleScript;
}

export default function DluUnifiedLogin() {
  const { status, user, retry } = useVerifiedSession();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [googleStatus, setGoogleStatus] = useState("loading");
  const googleButton = useRef(null);
  const remember = useRef(null);
  const recoveryDialog = useRef(null);
  const submitting = useRef(false);
  const canSignIn = status === "ready" && !user;

  async function submit(provider, fields) {
    if (submitting.current) return;
    const rememberLogin = remember.current.checked;
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/portal/${provider}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const session = await response.json().catch(() => null);
      if (!response.ok || !session?.success) {
        setError(session?.message || "Không thể đăng nhập. Vui lòng thử lại.");
        return;
      }
      saveLmsSession(session, rememberLogin);
      window.location.replace(portalForRole[session.user.role]);
    } catch {
      setError("Không thể đăng nhập. Vui lòng thử lại.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) window.location.replace(portalForRole[user.role]);
  }, [user]);

  useEffect(() => {
    if (!canSignIn) return;
    const abort = new AbortController();
    async function renderGoogleButton() {
      try {
        const response = await fetch("/api/auth/config", { signal: abort.signal });
        if (!response.ok) throw new Error("Google configuration unavailable");
        const { googleClientId } = await response.json();
        if (abort.signal.aborted) return;
        if (!googleClientId) {
          setGoogleStatus("disabled");
          return;
        }
        const identity = await loadGoogleIdentity();
        const button = googleButton.current;
        if (abort.signal.aborted || !button) return;
        identity.initialize({
          client_id: googleClientId,
          callback: ({ credential }) => {
            if (!abort.signal.aborted) void submit("google", { credential });
          },
        });
        identity.renderButton(button, {
          theme: "outline",
          size: "large",
          text: "signin_with",
          locale: "vi",
          width: Math.min(400, button.clientWidth || 320),
        });
        setGoogleStatus("ready");
      } catch {
        if (!abort.signal.aborted) setGoogleStatus("error");
      }
    }
    void renderGoogleButton();
    return () => abort.abort();
  }, [canSignIn]);

  function handleLogin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void submit("login", { username: String(form.get("username")).trim(), password: form.get("password") });
  }

  return (
    <main className="dlu-login-viewport">
      <div className="dlu-login-wrapper">
        <section className="dlu-login-hero" style={{ backgroundImage: `url(${campus})` }}
          aria-label="Toàn cảnh Trường Đại học Đà Lạt">
          <div className="dlu-hero-overlay" />
          <div className="dlu-hero-top-badge">
            <img src={logo} alt="" />
            <span>DALAT UNIVERSITY</span>
          </div>
          <div className="dlu-hero-main-content">
            <p className="dlu-hero-system-title">HỆ THỐNG DASHBOARD<br />PHÂN TÍCH HỌC TẬP</p>
            <p className="dlu-hero-description">
              Theo dõi tiến độ đào tạo, kết quả học tập và cảnh báo sớm cho giảng viên và sinh viên.
            </p>
          </div>
          <div className="dlu-hero-footer-content">
            <div className="dlu-hero-highlights">
              {highlights.map(([Icon, title, description]) => (
                <div className="dlu-highlight-card" key={title}>
                  <div className="dlu-highlight-icon-wrap"><Icon size={17} aria-hidden="true" /></div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="dlu-hero-curve" aria-hidden="true">
            <svg viewBox="0 0 100 1000" preserveAspectRatio="none">
              <path d="M100 0 C 32 280, 24 720, 100 1000 L100 1000 Z" className="dlu-curve-path" />
            </svg>
          </div>
        </section>

        <section className="dlu-login-form-side" aria-labelledby="dlu-login-title">
          <div className="dlu-form-inner-wrap">
            <div className="dlu-form-header">
              <div className="dlu-form-brand-row">
                <img src={logo} alt="" className="dlu-form-logo" />
                <div className="dlu-form-brand-text">
                  <h3>TRƯỜNG ĐẠI HỌC ĐÀ LẠT</h3>
                  <p>Hệ thống Dashboard Phân tích Học tập</p>
                </div>
              </div>
              <h1 id="dlu-login-title" className="dlu-form-title">Đăng nhập</h1>
              <p className="dlu-form-subtitle">Sử dụng tài khoản LMS của Trường Đại học Đà Lạt.</p>
            </div>

            {status === "error" && (
              <div className="dlu-error-box" role="alert">
                Chưa thể xác minh phiên đăng nhập.
                <button type="button" className="dlu-forgot-link" onClick={retry}>Thử lại</button>
              </div>
            )}
            {(status === "checking" || user) && <p role="status">Đang kiểm tra phiên đăng nhập…</p>}
            {canSignIn && (
              <>
                <form onSubmit={handleLogin}>
                  <div className="dlu-input-group">
                    <label className="dlu-input-label" htmlFor="dlu-account-input">Tên đăng nhập</label>
                    <div className="dlu-input-container">
                      <UserRound size={17} className="dlu-input-icon" aria-hidden="true" />
                      <input id="dlu-account-input" name="username" className="dlu-text-input"
                        placeholder="Nhập tên đăng nhập hoặc email" autoComplete="username"
                        autoCapitalize="none" spellCheck={false} maxLength={320} required disabled={loading} />
                    </div>
                  </div>
                  <div className="dlu-input-group">
                    <label className="dlu-input-label" htmlFor="dlu-password-input">Mật khẩu</label>
                    <div className="dlu-input-container">
                      <LockKeyhole size={17} className="dlu-input-icon" aria-hidden="true" />
                      <input id="dlu-password-input" name="password" className="dlu-text-input"
                        type={showPassword ? "text" : "password"} placeholder="Nhập mật khẩu"
                        autoComplete="current-password" maxLength={1024} required disabled={loading} />
                      <button type="button" className="dlu-toggle-password-btn"
                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        onClick={() => setShowPassword((visible) => !visible)}>
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>
                  <div className="dlu-form-options">
                    <label className="dlu-remember-label">
                      <input ref={remember} type="checkbox" className="dlu-remember-checkbox" disabled={loading} />
                      <span>Ghi nhớ đăng nhập</span>
                    </label>
                    <button type="button" className="dlu-forgot-link" onClick={() => recoveryDialog.current.showModal()}>
                      Quên mật khẩu?
                    </button>
                  </div>
                  {error && <div className="dlu-error-box" role="alert">{error}</div>}
                  <button className="dlu-submit-button" type="submit" disabled={loading}>
                    {loading ? "Đang xác thực…" : "Đăng nhập"}
                  </button>
                </form>

                <div className="dlu-auth-divider"><span>hoặc tiếp tục với</span></div>
                <div className="dlu-sso-group">
                  <div className="dlu-google-button" ref={googleButton} inert={loading || undefined} />
                  {googleStatus !== "ready" && (
                    <button type="button" className="dlu-sso-button" disabled>Đăng nhập bằng Google</button>
                  )}
                  {googleStatus === "disabled" && <p className="dlu-google-status">Google chưa được bật cho hệ thống LMS.</p>}
                  {googleStatus === "error" && <p className="dlu-google-status">Chưa thể kết nối với Google.</p>}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
      <dialog className="dlu-modal-card dlu-recovery-dialog" ref={recoveryDialog} aria-labelledby="dlu-recovery-title">
        <h3 id="dlu-recovery-title">Khôi phục mật khẩu tài khoản</h3>
        <p>Vui lòng liên hệ bộ phận hỗ trợ của Trường Đại học Đà Lạt để được cấp lại mật khẩu LMS.</p>
        <form method="dialog" className="dlu-modal-actions">
          <button className="dlu-modal-btn-close" type="submit">Đóng</button>
        </form>
      </dialog>
    </main>
  );
}
