export function Skeleton({ className = "" }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

export function SkeletonTableRows({ rows = 5, columns = 5 }) {
  return (
    <tbody aria-label="Loading content">
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row} className="border-t border-slate-100">
          {Array.from({ length: columns }, (_, column) => (
            <td key={column} className="p-3">
              <Skeleton className={column === 0 ? "h-4 w-28" : "h-4 w-20"} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading page" className="space-y-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-1 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-48 max-w-full" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-32" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex justify-between gap-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-9 w-28" />
        </div>
        <div className="space-y-4">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
