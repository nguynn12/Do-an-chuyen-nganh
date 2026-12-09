import { NavLink } from "react-router-dom";
import { useAIKey } from "../context/AIKeyContext";
import { studentSections } from "../navigation/studentSections";
import "../styles/StudentNavigation.css";

export default function StudentSectionPage({ section, children, role, "aria-live": live, ...props }) {
  const { label, links } = studentSections[section];
  const { isConfigured, setIsModalOpen } = useAIKey();

  return (
    <main className="page-full" {...props}>
      <nav className="student-section-nav" aria-label={label}>
        {links.map(({ path, label: linkLabel, requiresAIKey }) => (
          <NavLink
            key={path}
            to={path}
            end
            onClick={requiresAIKey && !isConfigured ? (event) => {
              if (event.button === 0 && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
                setIsModalOpen(true);
              }
            } : undefined}
          >
            {linkLabel}
          </NavLink>
        ))}
      </nav>
      {role ? <div role={role} aria-live={live}>{children}</div> : children}
    </main>
  );
}
