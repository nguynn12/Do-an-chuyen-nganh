import "../styles/dlu-dashboard.css";

export default function DluPageHeading({ title, name, details = [], description }) {
  const metadata = [name, ...details].filter(Boolean);

  return (
    <header className="dlu-page-heading">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {metadata.length > 0 && (
        <p>
          {metadata.map((item, index) => <span key={index}>{item}</span>)}
        </p>
      )}
    </header>
  );
}
