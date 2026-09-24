// Skeleton khi question đang fetch — cùng cấu trúc app/lessons/[id]/loading.tsx.
export default function Loading() {
  return (
    <main className="mx-auto flex max-w-2xl animate-pulse flex-col gap-8 px-4 py-12 md:px-6">
      <div className="h-4 w-24 rounded bg-muted" />
      <section className="flex w-full flex-col gap-4 rounded-xl bg-white p-4 md:p-6">
        <div className="h-4 w-3/4 rounded bg-muted" />
        <div className="mt-2 flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded-lg bg-muted" />
          ))}
        </div>
      </section>
    </main>
  );
}
