// S2-035 — skeleton khi course tree đang fetch (Server Component page không
// có loading state trước đây, gây layout trống/giật khi network chậm).
export default function Loading() {
  return (
    <main className="mx-auto flex max-w-2xl animate-pulse flex-col gap-8 px-4 py-12 md:px-6">
      <div className="h-4 w-6 rounded bg-muted" />
      <div className="h-8 w-2/3 rounded bg-muted" />
      <div className="flex flex-col gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="h-5 w-1/3 rounded bg-muted" />
            <div className="h-16 rounded-xl bg-muted" />
            <div className="h-16 rounded-xl bg-muted" />
          </div>
        ))}
      </div>
    </main>
  );
}
