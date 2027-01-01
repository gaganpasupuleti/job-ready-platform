import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { type NodeProps, type NodeTypes } from '@xyflow/react'

import type { OfficialRoadmapNode } from '@/services/roadmapOfficialService'

import type { NodeData } from './graph'
import { RoadmapHandles } from './roadmapHandles'
import { useQuery } from '@tanstack/react-query'

import { fetchRoadmapCatalog } from '@/services/roadmapService'

import { internalRoadmapPath } from './roadmapShLinks'

function inlineFromRaw(raw: OfficialRoadmapNode, kind: string): CSSProperties {
  const s = raw.data?.style ?? {}
  const style: CSSProperties = {}

  if (typeof s.fontSize === 'number') style.fontSize = `${s.fontSize}px`
  if (typeof s.textAlign === 'string') style.textAlign = s.textAlign as CSSProperties['textAlign']
  if (typeof s.justifyContent === 'string') {
    style.justifyContent = s.justifyContent as CSSProperties['justifyContent']
  }
  if (typeof s.color === 'string') style.color = s.color
  if (raw.data?.color) style.color = raw.data.color
  if (typeof s.backgroundColor === 'string') style.background = s.backgroundColor
  if (typeof s.borderColor === 'string') style.borderColor = s.borderColor
  if (typeof s.padding === 'number') style.padding = `${s.padding}px`

  if (kind === 'button' && raw.data?.backgroundColor) {
    style.background = raw.data.backgroundColor
  }

  return style
}

function connectorLineStyle(
  raw: OfficialRoadmapNode,
  axis: 'vertical' | 'horizontal',
): CSSProperties {
  const style = raw.data?.style ?? {}
  const stroke = (style.stroke as string) ?? '#2B78E4'
  const width = Number(style.strokeWidth ?? 3.5)
  const dash = style.strokeDasharray as string | undefined
  const lineStyle = dash && dash !== '0' ? 'dashed' : 'solid'

  if (axis === 'vertical') {
    return {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: `calc(50% - ${width / 2}px)`,
      borderLeft: `${width}px ${lineStyle} ${stroke}`,
    }
  }

  return {
    position: 'absolute',
    left: 0,
    right: 0,
    top: `calc(50% - ${width / 2}px)`,
    borderTop: `${width}px ${lineStyle} ${stroke}`,
  }
}

function VerticalConnector({ data }: NodeProps) {
  const raw = (data as NodeData).raw
  return (
    <div className="ors-connector ors-connector--vertical">
      <RoadmapHandles />
      <span style={connectorLineStyle(raw, 'vertical')} />
    </div>
  )
}

function HorizontalConnector({ data }: NodeProps) {
  const raw = (data as NodeData).raw
  return (
    <div className="ors-connector ors-connector--horizontal">
      <RoadmapHandles />
      <span style={connectorLineStyle(raw, 'horizontal')} />
    </div>
  )
}

function SectionGroup({ data }: NodeProps) {
  const raw = (data as NodeData).raw
  const style = raw.data?.style ?? {}
  const border = (style.borderColor as string) ?? '#0a0a0a'
  const bg = (style.backgroundColor as string) ?? '#fffef8'
  const label = raw.data?.label?.trim()
  return (
    <div className="ors-section" style={{ background: bg, borderColor: border }}>
      <RoadmapHandles />
      {label ? <span className="ors-section-label">{label}</span> : null}
    </div>
  )
}

function classForKind(kind: string): string {
  switch (kind) {
    case 'subtopic':
    case 'todo':
      return 'ors-node ors-node--subtopic'
    case 'topic':
      return 'ors-node ors-node--topic'
    case 'title':
      return 'ors-node ors-node--title'
    case 'button':
      return 'ors-node ors-node--button'
    case 'resourceButton':
      return 'ors-node ors-node--resource'
    case 'paragraph':
      return 'ors-node ors-node ors-node--paragraph'
    case 'label':
      return 'ors-node ors-node--label'
    default:
      return 'ors-node ors-node--other'
  }
}

function RoadmapNodeCard({ data }: NodeProps) {
  const payload = data as NodeData
  const kind = payload.nodeType
  const raw = payload.raw
  const className = classForKind(kind)
  const inline = inlineFromRaw(raw, kind)
  const badge = raw.data?.badge?.trim()

  return (
    <div className={className} style={inline}>
      <RoadmapHandles />
      {badge ? <span className="ors-node-badge">{badge}</span> : null}
      <span className="ors-node-text">{payload.label}</span>
    </div>
  )
}

function LegendNode({ data }: NodeProps) {
  const raw = (data as NodeData).raw
  const items = raw.data?.legends ?? []
  return (
    <div className="ors-legend">
      <RoadmapHandles />
      <p className="ors-legend-title">Legend</p>
      <ul>
        {items.map((item) => (
          <li key={item.id ?? item.label}>
            <span className="ors-legend-swatch" style={{ background: item.color ?? '#64748b' }} />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ChecklistNode({ data }: NodeProps) {
  const raw = (data as NodeData).raw
  const items = raw.data?.checklists ?? []
  return (
    <div className="ors-checklist">
      <RoadmapHandles />
      <p className="ors-legend-title">Checklist</p>
      <ul>
        {items.map((item) => (
          <li key={item.id ?? item.label}>{item.label}</li>
        ))}
      </ul>
    </div>
  )
}

function LinksGroupNode({ data }: NodeProps) {
  const raw = (data as NodeData).raw
  const title = raw.data?.label?.trim() ?? 'Related paths'
  const links = raw.data?.links ?? []
  const catalogQuery = useQuery({
    queryKey: ['roadmap-catalog'],
    queryFn: fetchRoadmapCatalog,
    staleTime: 60_000,
  })
  const allowedSlugs = new Set(
    (catalogQuery.data?.roadmaps ?? []).map((row) => row.family_slug),
  )

  return (
    <div className="ors-linksgroup">
      <RoadmapHandles />
      <p className="ors-linksgroup-title">{title}</p>
      <ul className="ors-linksgroup-list">
        {links.map((link) => {
          const target = internalRoadmapPath(
            link.url ?? link.href ?? '',
            allowedSlugs.size ? allowedSlugs : undefined,
          )
          if (!target) return null
          return (
            <li key={link.id ?? link.label}>
              <Link
                to={target}
                className="ors-linksgroup-link"
                onClick={(event) => event.stopPropagation()}
              >
                {link.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export const nodeTypes: NodeTypes = {
  roadmap: RoadmapNodeCard,
  linksgroup: LinksGroupNode,
  vertical: VerticalConnector,
  horizontal: HorizontalConnector,
  section: SectionGroup,
  legend: LegendNode,
  checklist: ChecklistNode,
}
