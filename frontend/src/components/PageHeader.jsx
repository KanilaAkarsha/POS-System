export default function PageHeader({ title, description, eyebrow = "Workspace" }) {
  const normalizedTitle = title.toLowerCase();
  const icon = normalizedTitle.includes("inventory") || normalizedTitle.includes("product") ? "⬡"
    : normalizedTitle.includes("report") ? "▥"
      : normalizedTitle.includes("customer") ? "♟"
        : normalizedTitle.includes("setting") ? "⚙"
          : normalizedTitle.includes("supplier") ? "♧"
            : normalizedTitle.includes("team") || normalizedTitle.includes("user") ? "♙"
              : normalizedTitle.includes("receipt") || normalizedTitle.includes("sale") || normalizedTitle.includes("payment") ? "▣" : "⌂";
  return (
    <div className="page-heading">
      <div className="page-heading-mark" aria-hidden="true">{icon}</div>
      <div>
        <p className="page-heading-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="page-heading-description">{description}</p>}
      </div>
    </div>
  );
}
