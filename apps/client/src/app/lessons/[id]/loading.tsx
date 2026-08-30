// S2-035 — skeleton khi lesson đang fetch, cùng lý do với courses/[id]/loading.tsx.
export default function Loading() {
  return (
    <main className="mx-auto flex max-w-2xl animate-pulse flex-col gap-8 px-4 py-12 md:px-6">
      <div className="h-4 w-24 rounded bg-muted" />
      <section className="flex w-full flex-col gap-4 rounded-xl bg-white p-4 md:p-6">
        <div className="h-8 w-2/3 rounded bg-muted" />
        <div className="h-4 w-1/4 rounded bg-muted" />
        <div className="mt-2 flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-muted" />
          ))}
        </div>
      </section>
    </main>
  );
}
