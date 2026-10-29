export default function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="ph">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className="ph-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="ph-actions">{actions}</div> : null}
    </header>
  );
}
