export function SessionLoader({ opening = false }: { opening?: boolean }) {
  return (
    <div className="session-loader" role="status" aria-live="polite">
      <span className="rose" aria-hidden="true" />
      <span>{opening ? "Connecting to Google…" : "Checking your session…"}</span>
    </div>
  );
}
