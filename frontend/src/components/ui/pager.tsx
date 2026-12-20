import { Button } from './button';

export function Pager({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return <p className="mt-3 text-sm text-muted">{total} résultat{total > 1 ? 's' : ''}</p>;
  return (
    <nav aria-label="Pages" className="mt-3 flex items-center justify-between text-sm text-muted">
      <span>{total} résultats, page {page} sur {pages}</span>
      <span className="flex gap-2">
        <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Précédente</Button>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Suivante</Button>
      </span>
    </nav>
  );
}
