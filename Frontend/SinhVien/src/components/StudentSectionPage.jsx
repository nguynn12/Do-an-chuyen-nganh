import { NavLink } from "react-router-dom";
import { studentSections } from "../navigation/studentSections";
import "../styles/StudentNavigation.css";

export default function StudentSectionPage({ section, children, role, "aria-live": live, ...props }) {
  const { label, links } = studentSections[section];

  return (
    <main className="page-full" {...props}>
      <nav className="student-section-nav" aria-label={label}>
        {links.map(({ path, label: linkLabel }) => (
          <NavLink
            key={path}
            to={path}
            end
          >
            {linkLabel}
          </NavLink>
        ))}
      </nav>
      {role ? <div role={role} aria-live={live}>{children}</div> : children}
    </main>
  );
}
