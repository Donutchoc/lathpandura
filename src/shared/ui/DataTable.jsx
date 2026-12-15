import { cn } from '../utils/cn'
import { EmptyState, ErrorState, Skeleton } from './States'

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' }

/**
 * A table with built-in loading, empty and error states.
 *
 * columns: [{ key, header, cell: (row) => node, align, className, headerClassName }]
 * empty:   { title, description, action, icon }
 */
export function DataTable({ columns, rows, rowKey = (row) => row.id, loading, fetching, error, onRetry, empty, onRowClick, caption, footer }) {
  if (error && !rows?.length) return <ErrorState error={error} onRetry={onRetry} />
  if (!loading && !rows?.length) return <EmptyState {...empty} />

  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-max text-sm transition-opacity', fetching && !loading && 'opacity-60')}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70">
            {columns.map((col) => (
              <th key={col.key} scope="col" className={cn('px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500', ALIGN[col.align ?? 'left'], col.headerClassName)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading
            ? Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-[140px]" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row, rowIndex) => (
                <tr
                  key={rowKey(row, rowIndex)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('text-slate-700', onRowClick && 'cursor-pointer hover:bg-brand-50/50')}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-4 py-3 align-middle', ALIGN[col.align ?? 'left'], col.align === 'right' && 'tabular-nums', col.className)}>
                      {col.cell ? col.cell(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
        {footer && !loading && <tfoot className="border-t-2 border-slate-200 bg-slate-50/70 font-semibold text-slate-900">{footer}</tfoot>}
      </table>
    </div>
  )
}
