import { ChevronRight, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";

export default function DluQuickLinks({ items }) {
  return (
    <section className="right-card dlu-quick-links">
      <h2 className="quick-title">Liên kết nhanh</h2>
      {items.map(({ label, icon: Icon, path, href, external }) => {
        const Arrow = external ? ExternalLink : ChevronRight;
        const content = (
          <>
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
            <Arrow size={14} aria-hidden="true" />
          </>
        );

        return path ? (
          <Link key={label} className="quick-link" to={path}>{content}</Link>
        ) : (
          <a
            key={label}
            className="quick-link"
            href={href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
          >
            {content}
          </a>
        );
      })}
    </section>
  );
}
