import { studentSections } from "../navigation/studentSections";

export default function StudentPageHeading({ title, section, children, actions }) {
  const sectionLabel = studentSections[section]?.label;
  return (
    <header className="student-page-heading">
      <div>
        {sectionLabel && <p className="student-page-section">{sectionLabel}</p>}
        <h1>{title}</h1>
        {children}
      </div>
      {actions && <div className="student-page-actions">{actions}</div>}
    </header>
  );
}
