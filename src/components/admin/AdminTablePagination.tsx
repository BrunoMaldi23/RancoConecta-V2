import Link from "next/link";

type Props = {
  pathname: string;
  page: number;
  pageSize: number;
  total: number;
  params: Record<string, string | undefined>;
  label: string;
  pageParam?: string;
  pageSizeParam?: string;
};

export function AdminTablePagination({ pathname, page, pageSize, total, params, label, pageParam = "pagina", pageSizeParam = "limite" }: Props) {
  if (total < 1) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hrefFor = (targetPage: number, targetSize = pageSize) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    query.set(pageParam, String(targetPage));
    query.set(pageSizeParam, String(targetSize));
    return `${pathname}?${query.toString()}`;
  };
  return <div className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
    <p className="text-slate-600">Mostrando <span className="tabular-nums">{Math.min(total, (page - 1) * pageSize + 1)}–{Math.min(total, page * pageSize)}</span> de <span className="tabular-nums">{total.toLocaleString("es-CL")}</span> {label} · página {page} de {totalPages}</p>
    <div className="flex flex-wrap items-center gap-2">
      <form action={pathname} method="get" className="flex items-center gap-2">
        {Object.entries(params).map(([key, value]) => value ? <input key={key} type="hidden" name={key} value={value} /> : null)}
        <input type="hidden" name={pageParam} value="1" />
        <label className="flex items-center gap-1.5 text-xs text-slate-600">Filas
          <select name={pageSizeParam} defaultValue={String(pageSize)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/20">
            {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <button className="h-9 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Aplicar</button>
      </form>
      <nav aria-label={`Paginación de ${label}`} className="flex gap-2">
        {page > 1 && <Link href={hrefFor(page - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Anterior</Link>}
        {page < totalPages && <Link href={hrefFor(page + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Siguiente</Link>}
      </nav>
    </div>
  </div>;
}
