import { Check, PackageSearch, Plus } from 'lucide-react'
import { useState } from 'react'
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue'
import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Field'
import { Pagination } from '../../../shared/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../../shared/ui/States'
import { formatMoney, formatNumber } from '../../../shared/utils/format'
import { useBrands, useCategories, useProducts } from '../api'
import { OptionSelect } from './Selects'

function StockBadge({ qty }) {
  if (qty <= 0) return <Badge tone="red">Out of stock</Badge>
  if (qty < 10) return <Badge tone="amber">{formatNumber(qty)} left</Badge>
  return <Badge tone="green">{formatNumber(qty)} in stock</Badge>
}

/** Find products by name or code, filter by brand and category (FR-05). */
export function ProductSearch({ selectedIds, onAdd }) {
  const [text, setText] = useState('')
  const [brandId, setBrandId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebouncedValue(text.trim(), 300)
  const brands = useBrands()
  const categories = useCategories()
  const products = useProducts({ search, brandId, categoryId, page, limit: 8 })

  const toOptions = (list = []) => list.map((x) => ({ value: String(x.id), label: x.name }))
  const update = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  return (
    <div>
      <div className="grid gap-3 px-5 pt-4 sm:grid-cols-[1fr_160px_160px]">
        <Input type="search" placeholder="Search by product name or code" aria-label="Search products" value={text} onChange={(e) => update(setText)(e.target.value)} maxLength={100} />
        <OptionSelect options={toOptions(brands.data)} value={brandId} onChange={update(setBrandId)} placeholder="All brands" aria-label="Brand" />
        <OptionSelect options={toOptions(categories.data)} value={categoryId} onChange={update(setCategoryId)} placeholder="All categories" aria-label="Category" />
      </div>
      <div className="mt-3">
        {products.isLoading && (
          <ul className="divide-y divide-slate-100">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="px-5 py-3"><Skeleton className="h-10 w-full" /></li>
            ))}
          </ul>
        )}
        {products.isError && <ErrorState error={products.error} onRetry={products.refetch} />}
        {products.data?.data.length === 0 && (
          <EmptyState icon={PackageSearch} title="No products found" description="Try another name or code, or clear the brand and category filters." />
        )}
        {products.data?.data.length > 0 && (
          <ul className={`divide-y divide-slate-100 transition-opacity ${products.isFetching ? 'opacity-60' : ''}`}>
            {products.data.data.map((p) => {
              const added = selectedIds.has(p.id)
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {p.code} · {p.brandName} · {p.categoryName} · {p.unit}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="hidden text-right sm:block">
                      <p className="text-sm font-medium tabular-nums text-slate-900">LKR {formatMoney(p.sellingPrice)}</p>
                      <StockBadge qty={p.availableQty} />
                    </div>
                    <Button size="sm" variant={added ? 'secondary' : 'primary'} icon={added ? Check : Plus} disabled={added} onClick={() => onAdd(p)} aria-label={added ? `${p.name} added` : `Add ${p.name}`}>
                      {added ? 'Added' : 'Add'}
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <Pagination meta={products.data?.meta} onPageChange={setPage} />
    </div>
  )
}
