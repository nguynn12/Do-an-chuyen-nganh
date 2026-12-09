import { useEffect, useId, useRef, useState } from "react";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { matchPath, NavLink, useLocation } from "react-router-dom";
import "../styles/dlu-sidebar.css";

export default function DluSidebar({ items, storageKey, onLogout }) {
  const id = useId();
  const location = useLocation();
  const toggleRef = useRef(null);
  const panelRef = useRef(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(storageKey) === "true");
  const [mobilePath, setMobilePath] = useState(null);
  const mobileOpen = mobilePath === location.key;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--dlu-sidebar-desktop-width", collapsed ? "56px" : "208px");
    root.style.setProperty("--dlu-sidebar-width", "var(--dlu-sidebar-layout-width)");
    localStorage.setItem(storageKey, String(collapsed));
    return () => {
      root.style.removeProperty("--dlu-sidebar-desktop-width");
      root.style.removeProperty("--dlu-sidebar-width");
    };
  }, [collapsed, storageKey]);

  useEffect(() => {
    if (!mobileOpen) return;

    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobilePath(null);
        toggleRef.current?.focus();
      }
    }

    const desktop = window.matchMedia("(min-width: 769px)");
    const closeAtDesktop = (event) => {
      if (event.matches) setMobilePath(null);
    };
    document.addEventListener("keydown", handleEscape);
    desktop.addEventListener("change", closeAtDesktop);
    panelRef.current?.querySelector("a")?.focus();
    return () => {
      document.removeEventListener("keydown", handleEscape);
      desktop.removeEventListener("change", closeAtDesktop);
    };
  }, [mobileOpen]);

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        className="dlu-nav-mobile-toggle"
        aria-label={mobileOpen ? "Đóng điều hướng" : "Mở điều hướng"}
        aria-expanded={mobileOpen}
        aria-controls={id}
        onClick={() => setMobilePath(mobileOpen ? null : location.key)}
      >
        {mobileOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
      </button>
      {mobileOpen && (
        <div className="dlu-nav-scrim" aria-hidden="true" onClick={() => setMobilePath(null)} />
      )}
      <aside
        ref={panelRef}
        id={id}
        className={`dlu-nav-panel${collapsed ? " dlu-nav-compact" : ""}${mobileOpen ? " dlu-nav-open" : ""}`}
      >
        <button
          type="button"
          className="dlu-nav-collapse"
          aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          aria-expanded={!collapsed}
          title={collapsed ? "Mở rộng" : "Thu gọn"}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          <span>Thu gọn</span>
        </button>
        <nav className="dlu-nav-links" aria-label="Điều hướng chính">
          {items.map(({ path, label, icon: Icon, onClick, status, connected, matchPaths = [] }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              aria-label={label}
              title={collapsed || status ? [label, status].filter(Boolean).join(" · ") : undefined}
              className={({ isActive }) => `dlu-nav-link${isActive || matchPaths.some((entry) => matchPath({ path: entry, end: false }, location.pathname)) ? " dlu-nav-current" : ""}`}
              onClick={() => {
                setMobilePath(null);
                onClick?.();
              }}
            >
              <span className="dlu-nav-icon" aria-hidden="true">
                <Icon size={19} strokeWidth={1.8} />
                {connected && <i />}
              </span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {onLogout && (
          <button
            type="button"
            className="dlu-nav-link dlu-nav-logout"
            aria-label="Đăng xuất"
            title={collapsed ? "Đăng xuất" : undefined}
            onClick={onLogout}
          >
            <LogOut size={19} aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        )}
        <div className="dlu-nav-brand" aria-hidden="true">
          <div className="dlu-nav-tower"><span>DLU</span></div>
          <strong>ĐẠI HỌC ĐÀ LẠT</strong>
          <small>Tri thức kiến tạo tương lai</small>
        </div>
      </aside>
    </>
  );
}
