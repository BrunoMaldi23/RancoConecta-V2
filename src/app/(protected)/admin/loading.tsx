export default function AdminLoading() {
  return <main className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 py-8 md:px-8 md:py-10" aria-label="Cargando Administración" aria-busy="true">
    <div className="animate-pulse border-b border-slate-200/80 pb-6"><div className="h-8 w-56 rounded bg-slate-100" /><div className="mt-3 h-4 w-96 max-w-full rounded bg-slate-100" /></div>
    <div className="flex flex-col gap-6 lg:flex-row"><div className="flex gap-2 overflow-hidden rounded-xl border border-slate-200/80 bg-white p-2.5 lg:w-64 lg:flex-col">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-10 min-w-28 animate-pulse rounded-lg bg-slate-100 lg:min-w-0" />)}</div><div className="min-w-0 flex-1 space-y-4"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-200/80 bg-white" />)}</div><div className="h-72 animate-pulse rounded-xl border border-slate-200/80 bg-white" /></div></div>
  </main>;
}
