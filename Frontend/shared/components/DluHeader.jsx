import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Search, User as UserIcon } from "lucide-react";
import logo from "../assets/logo_dlu_official.png";
import "../styles/dlu-header.css";

export default function DluHeader({ role = "student", user = {}, onSearch, searchPlaceholder, onProfileClick, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);
  const roleLabel = role === "teacher" ? "Giảng viên" : "Sinh viên";
  const fullName = user.fullName || roleLabel;
  const displayName = [user.degree, fullName].filter(Boolean).join(" ");
  const initials = user.initials || fullName.trim().split(/\s+/).slice(-2).map((word) => word[0]).join("").toUpperCase() || (role === "teacher" ? "GV" : "SV");

  useEffect(() => {
    if (!menuOpen) return;

    function closeOutside(event) {
      if (!profileRef.current?.contains(event.target)) setMenuOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        profileButtonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  return (
    <header className="dlu-unified-header">
      <div className="dlu-uh-brand">
        <img src={logo} alt="" className="dlu-uh-logo-img" />
        <div className="dlu-uh-school-text">
          <strong>Đại học Đà Lạt</strong>
          <span>LMS · {roleLabel}</span>
        </div>
      </div>

      <div className="dlu-uh-right">
        {onSearch && (
          <label className="dlu-uh-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" placeholder={searchPlaceholder} aria-label="Tìm kiếm" onChange={(event) => onSearch(event.target.value)} />
          </label>
        )}

        <div className="dlu-uh-profile" ref={profileRef}>
          <button
            ref={profileButtonRef}
            type="button"
            className="dlu-uh-profile-trigger"
            aria-label="Tài khoản"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((previous) => !previous)}
          >
            <span className="dlu-uh-avatar" aria-hidden="true">{initials}</span>
            <strong className="dlu-uh-user-name" title={displayName}>{displayName}</strong>
            <ChevronDown size={15} aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="dlu-uh-dropdown">
              <div className="dlu-uh-dropdown-header">
                <strong>{displayName}</strong>
                <span>{user.subText || roleLabel}</span>
              </div>
              {onProfileClick && (
                <button type="button" onClick={() => { setMenuOpen(false); onProfileClick(); }}>
                  <UserIcon size={16} aria-hidden="true" /> Hồ sơ cá nhân
                </button>
              )}
              {onLogout && (
                <button type="button" onClick={() => { setMenuOpen(false); onLogout(); }}>
                  <LogOut size={16} aria-hidden="true" /> Đăng xuất
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
