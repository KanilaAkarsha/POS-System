export default function PageHeader({ title, description, eyebrow = "Workspace" }) {
  return (
    <div className="page-heading">
      <div className="page-heading-mark" aria-hidden="true" />
      <div>
        <p className="page-heading-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="page-heading-description">{description}</p>}
      </div>
    </div>
  );
}
