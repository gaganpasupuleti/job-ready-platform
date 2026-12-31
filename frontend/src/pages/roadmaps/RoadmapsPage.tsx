import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { fetchRoadmapCatalog } from '@/services/roadmapService'
import {
  displayRoadmapDescription,
  displayRoadmapTitle,
} from '@/features/roadmap-official/roadmapDisplay'
import '@/features/roadmap-official/official-roadmap.css'

function categoryForSlug(slug: string): string {
  if (slug.includes('ai') || slug.includes('ml') || slug.includes('data')) return 'Data & AI'
  if (slug.includes('frontend') || slug.includes('react') || slug.includes('vue')) return 'Frontend'
  if (slug.includes('backend') || slug.includes('devops') || slug.includes('cloud')) return 'Platform'
  if (slug.includes('design') || slug.includes('product') || slug.includes('ux')) return 'Design & product'
  return 'Engineering'
}

export function RoadmapsPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['roadmap-catalog'],
    queryFn: fetchRoadmapCatalog,
    retry: false,
  })

  const roadmaps = useMemo(() => data?.roadmaps ?? [], [data?.roadmaps])

  const categories = useMemo(() => {
    const set = new Set(roadmaps.map((item) => categoryForSlug(item.family_slug)))
    return ['all', ...Array.from(set).sort()]
  }, [roadmaps])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return roadmaps.filter((item) => {
      if (category !== 'all' && categoryForSlug(item.family_slug) !== category) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        displayRoadmapTitle(item.title).toLowerCase().includes(q) ||
        item.family_slug.includes(q) ||
        item.description.toLowerCase().includes(q) ||
        displayRoadmapDescription(item.title, item.description).toLowerCase().includes(q)
      )
    })
  }, [roadmaps, query, category])

  const total = data?.meta?.total ?? roadmaps.length

  return (
    <div className="module-page roadmap-catalog space-y-6">
      <header className="module-heading">
        <div>
          <p className="eyebrow">Career</p>
          <h1>Career roadmaps</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-muted)]">
            {total
              ? `${total} role paths. Open a map, follow the topics in order, and read notes when they are available.`
              : 'Interactive career paths with a topic map and notes.'}
          </p>
        </div>
      </header>

      {data?.source === 'bundle' ? (
        <p className="text-xs text-[var(--color-text-muted)]" role="status">
          Showing the saved catalog while live updates are unavailable.
        </p>
      ) : null}

      <div className="roadmap-catalog-tools">
        <label className="roadmap-catalog-search">
          <span>Search</span>
          <input
            className="jr-control px-3 py-2"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Role or skill…"
            aria-label="Search roadmaps"
          />
        </label>
        <div className="roadmap-catalog-filters" role="group" aria-label="Filter by category">
          {categories.map((value) => (
            <button
              key={value}
              type="button"
              className={category === value ? 'roadmap-catalog-chip is-active' : 'roadmap-catalog-chip'}
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              {value === 'all' ? 'All categories' : value}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? <p className="text-sm text-[var(--color-text-muted)]">Loading roadmaps…</p> : null}
      {isError ? (
        <div className="space-y-2">
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            Could not load roadmaps.
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {!isLoading && !isError ? (
        <p className="text-xs text-[var(--color-text-muted)]" role="status">
          {filtered.length === roadmaps.length
            ? `${filtered.length} path${filtered.length === 1 ? '' : 's'}`
            : `${filtered.length} of ${roadmaps.length} paths`}
        </p>
      ) : null}

      <ul className="roadmap-catalog-grid">
        {filtered.map((item) => (
          <li key={item.family_slug}>
            <Link to={`/roadmaps/${item.family_slug}`} className="roadmap-catalog-card">
              <div className="roadmap-catalog-card-top">
                <p className="roadmap-catalog-kicker">{categoryForSlug(item.family_slug)}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {item.preview_only ? <Badge variant="warning">Preview</Badge> : null}
                  {!item.student_eligible ? <Badge variant="default">Staff</Badge> : null}
                </div>
              </div>
              <h2>{displayRoadmapTitle(item.title)}</h2>
              <p className="roadmap-catalog-copy">{displayRoadmapDescription(item.title, item.description)}</p>
              <p className="roadmap-catalog-meta">
                {item.articles_available ? 'Map and topic notes' : 'Map only'}
              </p>
              <span className="roadmap-catalog-open">Open roadmap</span>
            </Link>
          </li>
        ))}
      </ul>

      {!isLoading && !isError && filtered.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          No roadmaps match your search. Try another keyword or category.
        </p>
      ) : null}
    </div>
  )
}
