/** Répartition en barres horizontales (lecture directe des valeurs, pas de légende à décoder). */
export function Bars({ data, labels = {}, tone = 'bg-sea' }: { data: Record<string, number>; labels?: Record<string, string>; tone?: string }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(([, n]) => n));
  if (!rows.length) return <p className="text-sm text-muted">Pas encore de données.</p>;
  return (
    <ul className="space-y-2">
      {rows.map(([key, n]) => (
        <li key={key} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="truncate" title={labels[key] ?? key}>{labels[key] ?? key}</span>
          <span className="h-2 rounded-full bg-line" aria-hidden><span className={`block h-full rounded-full ${tone}`} style={{ width: `${(n / max) * 100}%` }} /></span>
          <span className="text-right tabular-nums text-muted">{n}</span>
        </li>
      ))}
    </ul>
  );
}
