import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type Viewport,
} from '@xyflow/react'

import { applyNodesDraggable, cloneGraph, type NodeData } from './graph'
import { flowDuration } from './roadmapMotion'
import { nodeTypes } from './roadmapNodes'
import { internalRoadmapPath } from './roadmapShLinks'

const layoutSessions = new Map<string, { nodes: Node[]; edges: Edge[] }>()

function roadmapPane(): HTMLElement | null {
  return document.querySelector('.ors-canvas .react-flow')
}

function fitRoadmapToPane(
  nodes: Node[],
  getNodesBounds: (nodes: Node[]) => { x: number; y: number; width: number; height: number },
  setViewport: (viewport: Viewport, options?: { duration?: number }) => Promise<boolean> | void,
  reduceMotion: boolean,
  durationMs = 220,
) {
  const pane = roadmapPane()
  if (!pane || pane.clientWidth < 80 || pane.clientHeight < 80 || nodes.length === 0) {
    return false
  }
  const bounds = getNodesBounds(nodes)
  const padding = 36
  const widthZoom = (pane.clientWidth - padding * 2) / Math.max(bounds.width, 1)
  const zoom = Math.min(1, Math.max(0.2, widthZoom))
  const x = pane.clientWidth / 2 - (bounds.x + bounds.width / 2) * zoom
  const y = padding - bounds.y * zoom
  void setViewport({ x, y, zoom }, { duration: flowDuration(reduceMotion, durationMs) })
  return true
}

function layoutGuardActive(
  guard: { until: number; snapshot: Viewport } | null,
  userNavigating: boolean,
) {
  return Boolean(guard && !userNavigating && Date.now() < guard.until)
}

function RoadmapViewportFit({
  graphKey,
  focusNodeId,
  reduceMotion,
  resetToken,
  articlePanelOpen,
  layoutGuardRef,
  userNavigatingRef,
}: {
  graphKey: string
  focusNodeId?: string | null
  reduceMotion: boolean
  resetToken: number
  articlePanelOpen: boolean
  layoutGuardRef: MutableRefObject<{ until: number; snapshot: Viewport } | null>
  userNavigatingRef: MutableRefObject<boolean>
}) {
  const { fitView, getNodes, getNodesBounds, setViewport } = useReactFlow()
  const nodesInitialized = useNodesInitialized()
  const fitScopeRef = useRef('')

  const fitOverview = useCallback(() => {
    if (articlePanelOpen || layoutGuardActive(layoutGuardRef.current, userNavigatingRef.current)) {
      return false
    }
    return fitRoadmapToPane(getNodes(), getNodesBounds, setViewport, reduceMotion)
  }, [
    articlePanelOpen,
    getNodes,
    getNodesBounds,
    reduceMotion,
    layoutGuardRef,
    userNavigatingRef,
    setViewport,
  ])

  useEffect(() => {
    if (!nodesInitialized) return
    if (fitScopeRef.current === graphKey) return
    let cancelled = false
    let attempts = 0
    const run = () => {
      if (cancelled) return
      if (fitOverview()) {
        fitScopeRef.current = graphKey
        return
      }
      attempts += 1
      if (attempts < 20) requestAnimationFrame(run)
    }
    requestAnimationFrame(run)
    return () => {
      cancelled = true
    }
  }, [graphKey, nodesInitialized, fitOverview])

  useEffect(() => {
    if (!nodesInitialized || resetToken === 0 || articlePanelOpen) return
    requestAnimationFrame(() => fitOverview())
  }, [resetToken, nodesInitialized, fitOverview, articlePanelOpen])

  useEffect(() => {
    if (!nodesInitialized) return
    const pane = document.querySelector('.ors-canvas .react-flow')
    if (!pane) return
    const observer = new ResizeObserver(() => {
      if (userNavigatingRef.current) return
      if (fitOverview()) fitScopeRef.current = graphKey
    })
    observer.observe(pane)
    return () => observer.disconnect()
  }, [fitOverview, graphKey, nodesInitialized, userNavigatingRef])

  useEffect(() => {
    if (!focusNodeId || !nodesInitialized) return
    fitView({
      nodes: [{ id: focusNodeId }],
      padding: 0.3,
      duration: flowDuration(reduceMotion, 280),
      minZoom: 0.65,
      maxZoom: 1.15,
    })
  }, [focusNodeId, fitView, reduceMotion, nodesInitialized])

  return null
}

function RoadmapControls({
  onReset,
  reduceMotion,
  minimapOpen,
  onToggleMinimap,
}: {
  onReset: () => void
  reduceMotion: boolean
  minimapOpen: boolean
  onToggleMinimap: () => void
}) {
  const { zoomIn, zoomOut, getNodes, getNodesBounds, setViewport } = useReactFlow()
  const duration = (ms: number) => flowDuration(reduceMotion, ms)
  const [host, setHost] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    setHost(document.getElementById('ors-map-controls'))
  }, [])

  if (!host) return null

  return createPortal(
    <div className="ors-controls" role="group" aria-label="Map view">
      <button
        type="button"
        className="ors-controls-btn"
        onClick={() => zoomIn({ duration: duration(200) })}
        aria-label="Zoom in"
      >
        <ZoomIn size={16} />
      </button>
      <button
        type="button"
        className="ors-controls-btn"
        onClick={onReset}
        aria-label="Reset layout to original"
        title="Reset layout"
      >
        <RotateCcw size={16} />
      </button>
      <button
        type="button"
        className="ors-controls-btn"
        onClick={() => zoomOut({ duration: duration(200) })}
        aria-label="Zoom out"
      >
        <ZoomOut size={16} />
      </button>
      <button
        type="button"
        className="ors-controls-btn"
        onClick={() => {
          fitRoadmapToPane(getNodes(), getNodesBounds, setViewport, reduceMotion, 280)
        }}
        aria-label="Fit overview"
        title="Fit overview"
      >
        ⛶
      </button>
      <button
        type="button"
        className="ors-controls-btn"
        onClick={onToggleMinimap}
        aria-label={minimapOpen ? 'Hide minimap' : 'Show minimap'}
        title={minimapOpen ? 'Hide minimap' : 'Show minimap'}
      >
        ◫
      </button>
    </div>,
    host,
  )
}

interface RoadmapFlowCanvasProps {
  graphKey: string
  initialNodes: Node[]
  initialEdges: Edge[]
  focusNodeId?: string | null
  selectedNodeId?: string | null
  articlePanelOpen?: boolean
  onTopicSelect: (raw: import('@/services/roadmapOfficialService').OfficialRoadmapNode) => void
  onRoadmapNavigate: (path: string) => void
  layoutLocked?: boolean
  allowedSlugs?: ReadonlySet<string>
}

export function RoadmapFlowCanvas({
  graphKey,
  initialNodes,
  initialEdges,
  focusNodeId,
  selectedNodeId,
  articlePanelOpen = false,
  onTopicSelect,
  onRoadmapNavigate,
  layoutLocked = false,
  allowedSlugs,
}: RoadmapFlowCanvasProps) {
  const [reduceMotion, setReduceMotion] = useState(false)
  const [minimapOpen, setMinimapOpen] = useState(false)
  const [resetToken, setResetToken] = useState(0)
  const snapshotRef = useRef(cloneGraph(initialNodes, initialEdges))
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const { getNodes, getEdges, getViewport, setViewport } = useReactFlow()
  const containerRef = useRef<HTMLDivElement>(null)
  const dragMovedRef = useRef(false)
  const loadedKeyRef = useRef<string | null>(null)
  const layoutGuardRef = useRef<{ until: number; snapshot: Viewport } | null>(null)
  const userNavigatingRef = useRef(false)
  const articlePanelOpenRef = useRef(articlePanelOpen)

  const beginLayoutTransition = useCallback(() => {
    userNavigatingRef.current = false
    layoutGuardRef.current = {
      until: Date.now() + 750,
      snapshot: getViewport(),
    }
  }, [getViewport])

  useLayoutEffect(() => {
    if (articlePanelOpenRef.current === articlePanelOpen) return
    articlePanelOpenRef.current = articlePanelOpen
    beginLayoutTransition()
  }, [articlePanelOpen, beginLayoutTransition])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const guard = layoutGuardRef.current
      if (!layoutGuardActive(guard, userNavigatingRef.current) || !guard) return
      setViewport(guard.snapshot)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [setViewport])

  const onMoveStart = useCallback((event: MouseEvent | TouchEvent | null) => {
    if (!event) return
    userNavigatingRef.current = true
    layoutGuardRef.current = null
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduceMotion(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    snapshotRef.current = cloneGraph(initialNodes, initialEdges)
  }, [initialNodes, initialEdges])

  useEffect(() => {
    if (loadedKeyRef.current === graphKey) return
    loadedKeyRef.current = graphKey
    const cached = layoutSessions.get(graphKey)
    const base = cached ?? snapshotRef.current
    if (!cached) {
      layoutSessions.set(graphKey, cloneGraph(base.nodes, base.edges))
    }
    setNodes(applyNodesDraggable(base.nodes, layoutLocked))
    setEdges(base.edges.map((edge) => ({ ...edge })))
  }, [graphKey, initialNodes, initialEdges, layoutLocked, setNodes, setEdges])

  useEffect(() => {
    setNodes((current) => applyNodesDraggable(current, layoutLocked))
  }, [layoutLocked, setNodes])

  useEffect(() => {
    if (!selectedNodeId) {
      setNodes((current) => current.map((node) => (node.selected ? { ...node, selected: false } : node)))
      return
    }
    setNodes((current) =>
      current.map((node) => ({
        ...node,
        selected: node.id === selectedNodeId,
      })),
    )
  }, [selectedNodeId, setNodes])

  const resetLayout = useCallback(() => {
    const snap = cloneGraph(snapshotRef.current.nodes, snapshotRef.current.edges)
    layoutSessions.set(graphKey, snap)
    setNodes(applyNodesDraggable(snap.nodes, layoutLocked))
    setEdges(snap.edges)
    setResetToken((token) => token + 1)
  }, [setNodes, setEdges, layoutLocked, graphKey])

  const displayEdges = useMemo(
    () =>
      edges.map((edge) => ({
        ...edge,
        animated: reduceMotion ? false : edge.animated,
      })),
    [edges, reduceMotion],
  )

  const onNodeDragStart = useCallback(() => {
    dragMovedRef.current = false
  }, [])

  const onNodeDrag = useCallback(() => {
    dragMovedRef.current = true
  }, [])

  const onNodeDragStop = useCallback(() => {
    layoutSessions.set(graphKey, cloneGraph(getNodes(), getEdges()))
    window.setTimeout(() => {
      dragMovedRef.current = false
    }, 0)
  }, [graphKey, getNodes, getEdges])

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (dragMovedRef.current) return
      const raw = (node.data as { raw?: import('@/services/roadmapOfficialService').OfficialRoadmapNode })
        .raw
      if (!raw) return
      const t = raw.type
      if (t === 'button') {
        const href = raw.data?.href ?? ''
        const path = internalRoadmapPath(href, allowedSlugs)
        if (path) {
          onRoadmapNavigate(path)
          return
        }
        if (href.startsWith('http')) {
          window.open(href, '_blank', 'noopener,noreferrer')
          return
        }
      }
      if (t === 'resourceButton') {
        const href = raw.data?.href ?? ''
        if (href.startsWith('http')) {
          window.open(href, '_blank', 'noopener,noreferrer')
          return
        }
      }
      if (t === 'subtopic' || t === 'topic' || t === 'todo' || t === 'resourceButton') {
        beginLayoutTransition()
        onTopicSelect(raw)
      }
    },
    [onTopicSelect, onRoadmapNavigate, allowedSlugs, beginLayoutTransition],
  )

  const onNodesChangeWrapped = useCallback(
    (changes: import('@xyflow/react').NodeChange[]) => {
      onNodesChange(changes)
    },
    [onNodesChange],
  )

  return (
    <div ref={containerRef} className="ors-flow-host">
      <ReactFlow
        nodes={nodes}
        edges={displayEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChangeWrapped}
        onEdgesChange={onEdgesChange}
        onMoveStart={onMoveStart}
        onNodeClick={onNodeClick}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        nodesDraggable={!layoutLocked}
        nodeDragThreshold={10}
        autoPanOnNodeDrag={false}
        panOnDrag
        panOnScroll
        selectNodesOnDrag={false}
        zoomOnScroll
        zoomOnPinch
        nodesConnectable={false}
        elementsSelectable
        deleteKeyCode={null}
        minZoom={0.2}
        maxZoom={1.75}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{ type: 'smoothstep' }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="var(--ors-paper-dot)"
        />
        <RoadmapViewportFit
          graphKey={graphKey}
          focusNodeId={focusNodeId}
          reduceMotion={reduceMotion}
          resetToken={resetToken}
          articlePanelOpen={articlePanelOpen}
          layoutGuardRef={layoutGuardRef}
          userNavigatingRef={userNavigatingRef}
        />
        <RoadmapControls
          onReset={resetLayout}
          reduceMotion={reduceMotion}
          minimapOpen={minimapOpen}
          onToggleMinimap={() => setMinimapOpen((open) => !open)}
        />
        {minimapOpen ? (
          <MiniMap
            pannable
            zoomable
            className="ors-minimap"
            maskColor="var(--ors-minimap-mask)"
            nodeColor={(node) => {
              const kind = (node.data as NodeData).nodeType
              if (kind === 'topic') return 'var(--ors-milestone)'
              if (kind === 'subtopic') return 'var(--ors-subtopic)'
              if (kind === 'button') return 'var(--color-border)'
              return 'var(--color-text-subtle)'
            }}
          />
        ) : null}
      </ReactFlow>
    </div>
  )
}
