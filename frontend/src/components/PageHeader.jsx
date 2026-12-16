import Icon from "./Icon.jsx";

export default function PageHeader({ title, description, eyebrow = "Workspace" }) {
  const normalizedTitle = title.toLowerCase();
  const icon = normalizedTitle.includes("inventory") || normalizedTitle.includes("product") ? "inventory"
    : normalizedTitle.includes("report") ? "reports"
      : normalizedTitle.includes("customer") ? "customers"
        : normalizedTitle.includes("setting") ? "settings"
          : normalizedTitle.includes("supplier") ? "suppliers"
            : normalizedTitle.includes("team") || normalizedTitle.includes("user") ? "users"
              : normalizedTitle.includes("receipt") || normalizedTitle.includes("sale") || normalizedTitle.includes("payment") ? "sales" : "pos";
  return (
    <div className="page-heading">
      <div className="page-heading-mark"><Icon name={icon} className="h-6 w-6" /></div>
      <div>
        <p className="page-heading-eyebrow sr-only">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="page-heading-description">{description}</p>}
      </div>
    </div>
  );
}
