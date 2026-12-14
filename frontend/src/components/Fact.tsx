import layout from "./Layout.module.css";

/** A labelled figure in a detail page's header. */
export function Fact({
  label,
  value,
  num,
}: {
  label: string;
  value: React.ReactNode;
  num?: boolean;
}) {
  return (
    <div className={layout.fact}>
      <span className={layout.factLabel}>{label}</span>
      <span className={`${layout.factValue} ${num ? "num" : ""}`}>{value}</span>
    </div>
  );
}
