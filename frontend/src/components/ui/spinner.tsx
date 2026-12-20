export function Spinner({ label = 'Chargement' }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-muted">
      <span className="size-4 animate-spin rounded-full border-2 border-sea border-r-transparent" aria-hidden />
      {label}…
    </span>
  );
}
