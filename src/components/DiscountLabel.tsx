/**
 * A discount line's name with its trailing "(one-time)" or "(10%)" kept on one
 * line, so a narrow receipt never breaks it at the hyphen into "(one-" / "time)".
 */
export default function DiscountLabel({ label }: { label: string }) {
  const i = label.lastIndexOf(" (");
  if (i < 0) return <>{label}</>;
  return (
    <>
      {label.slice(0, i)}{" "}
      <span className="whitespace-nowrap">{label.slice(i + 1)}</span>
    </>
  );
}
