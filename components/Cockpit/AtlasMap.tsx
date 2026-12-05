import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent, type ReactNode } from "react"
import { Clipboard, Compass, Copy, ExternalLink, FileText, ListTodo, LocateFixed, Minus, MoreHorizontal, Plus, RadioTower, ScanLine, Trash2, Waves } from "lucide-react"
import type { Placement, Zone } from "@/db/notebook"
import { actionLabel, ItemIcon, itemKey, itemTitle, MediaView, type Item } from "./items"
import { NodeStylePicker, Piece, type NodeAppearanceChange } from "./Pieces"
import type { Atlas } from "./atlases"
import { canPlace, constrainPlacement, constrainPoint, mapHeight, mapWidth, opaqueTerrain, Terrain, type Camera, type Point } from "./Terrain"

export const pieceTransfer = "application/x-brrrt-piece"
export const nodeTransfer = "application/x-brrrt-new-node"
const nodeTools = [
  { kind: "note", label: "Note", Icon: FileText },
  { kind: "clip", label: "Clip", Icon: Clipboard },
  { kind: "beacon", label: "Beacon", Icon: RadioTower },
] as const
export type NodeKind = typeof nodeTools[number]["kind"]

export const beaconReach = { x: 360, y: 245 }

const oldSectors = [[174,193],[397,140],[627,204],[252,358],[480,305],[704,373]]
function legacyPoint(sector: number): Point {
  const [x, y] = oldSectors[sector % oldSectors.length]
  return constrainPoint({ x: x - 445, y: y - 245 + Math.floor(sector / oldSectors.length) * 444 })
}

export function mapPositions(items: Item[], placements: Placement[], zones: Zone[]) {
  const positions = new Map<string, Point>()
  const zoneIndex = new Map(zones.map((zone) => [zone.id, zone]))
  for (const placement of placements) {
    if (placement.x !== undefined && placement.y !== undefined) {
      positions.set(placement.id, constrainPoint({ x: placement.x, y: placement.y }))
      continue
    }
    const zone = placement.zoneId && zoneIndex.get(placement.zoneId)
    if (!zone) continue
    const { x, y } = legacyPoint(zone.sector)
    const cell = placement.cell ?? 4
    const row = Math.floor(cell / 3) - 1
    const col = cell % 3 - 1
    positions.set(placement.id, constrainPoint({ x: x + (row - col) * 42, y: y + (row + col) * 23 }))
  }
  const slots: Point[] = [
    { x: -55, y: -52 }, { x: 65, y: -8 }, { x: -142, y: 6 }, { x: 14, y: 65 },
    { x: 147, y: 44 }, { x: -163, y: -96 }, { x: 153, y: -81 }, { x: -62, y: 126 },
  ]
  let slot = 0
  for (const item of [...items].reverse()) {
    const key = itemKey(item)
    if (positions.has(key)) continue
    let point: Point
    do {
      point = constrainPlacement(slots[slot] ?? (() => {
        const index = slot - slots.length
        const ring = 1 + Math.floor(index / 16)
        const angle = (index % 16) * Math.PI / 8
        return { x: Math.round(Math.cos(angle) * (225 + ring * 95)), y: Math.round(Math.sin(angle) * (149 + ring * 75)) }
      })())
      slot++
    } while (slot < 300 && [...positions.values()].some((other) => Math.hypot(point.x - other.x, point.y - other.y) < 56))
    positions.set(key, point)
  }
  return positions
}

const taskSpacing = 112
export const taskTrackId = "task-track"

function taskRowSpacing(count: number, tasksPerRow: number) {
  return Math.min(108, 375 / Math.max(1, Math.ceil(count / tasksPerRow) - 1))
}

function constrainTaskOrigin(point: Point, count: number, tasksPerRow: number, limit = constrainPlacement): Point {
  const width = Math.max(0, Math.min(count, tasksPerRow) - 1) * taskSpacing
  const height = Math.max(0, Math.ceil(count / tasksPerRow) - 1) * taskRowSpacing(count, tasksPerRow)
  const first = limit(point)
  const last = limit({ x: first.x + width, y: first.y + height })
  return { x: last.x - width, y: last.y - height }
}

export function taskSequence(tasks: Item[], area: Atlas["tasks"], saved?: Point) {
  const tasksPerRow = area.columns
  const origin = constrainTaskOrigin(saved ?? area.origin, tasks.length, tasksPerRow, saved ? constrainPoint : constrainPlacement)
  const rowSpacing = taskRowSpacing(tasks.length, tasksPerRow)
  const positions = new Map<string, Point>()
  const links: { left: number; top: number; width: number; height: number }[] = []
  let previous: Point | undefined
  tasks.forEach((item, index) => {
    const row = Math.floor(index / tasksPerRow)
    const offset = index % tasksPerRow
    const column = row % 2 ? tasksPerRow - offset - 1 : offset
    const point = { x: origin.x + column * taskSpacing, y: origin.y + row * rowSpacing }
    positions.set(itemKey(item), point)
    if (previous) links.push({
      left: Math.min(previous.x, point.x), top: Math.min(previous.y, point.y),
      width: Math.abs(previous.x - point.x), height: Math.abs(previous.y - point.y),
    })
    previous = point
  })
  return { origin, positions, links }
}

const cameraKey = "brrrt-map-view"
const maxZoom = 2.5
const viewportPadding = 32

function minimumZoom({ width, height }: { width: number; height: number }) {
  // Keep the opaque terrain framed comfortably while allowing a wider overview
  // where nodes read as map markers without enlarging the terrain asset.
  return Math.min(maxZoom, Math.max(width / opaqueTerrain.width, height / opaqueTerrain.height) * .5)
}

function initialCamera(size: { width: number; height: number }): Camera {
  const overviewZoom = minimumZoom(size)
  try {
    const saved = JSON.parse(localStorage.getItem(cameraKey) ?? "null")
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) && saved.zoom > 0 && saved.zoom <= maxZoom) {
      // Existing overview presets used a smaller terrain canvas.
      const previousOverview = Math.max(1, size.width / (2720 * .65), size.height / (1664 * .69))
      const overview = saved.overview ?? saved.zoom <= previousOverview + .001
      return { x: saved.x, y: saved.y, zoom: overview ? overviewZoom : saved.zoom }
    }
  } catch { /* Start centered if no usable camera is available. */ }
  return { x: 0, y: 0, zoom: overviewZoom }
}

function spaceCaptions(layer: HTMLElement) {
  if (layer.classList.contains("map-overview")) return
  const captions = Array.from(layer.querySelectorAll<HTMLElement>(".piece-caption")).map((node) => {
    const rect = node.getBoundingClientRect()
    const offset = Number.parseFloat(node.style.getPropertyValue("--caption-offset")) || 0
    return {
      node, left: rect.left, right: rect.right, top: rect.top - offset, height: rect.height,
      beacon: !!node.closest(".beacon-piece"), selected: !!node.closest(".selected"),
    }
  })
  captions.sort((a, b) => Number(b.beacon) - Number(a.beacon) || Number(b.selected) - Number(a.selected) || a.top - b.top)
  const occupied: { left: number; right: number; top: number; bottom: number }[] = []
  for (const caption of captions) {
    const { left, right, height } = caption
    let top = caption.top
    if (!caption.beacon) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const collision = occupied.find((rect) =>
          left < rect.right + 3 && right + 3 > rect.left && top < rect.bottom + 3 && top + height + 3 > rect.top
        )
        if (!collision) break
        top = collision.bottom + 4
      }
      caption.node.style.setProperty("--caption-offset", `${top - caption.top}px`)
    }
    occupied.push({ left, right, top, bottom: top + height })
  }
}

type DragPiece = { id: string; point: Point; node: HTMLDivElement }
type Gesture = { id: number; key?: string; start: Point; origin: Point; moved: boolean; pieces: DragPiece[]; box: boolean }

function groupOffset(pieces: DragPiece[], x: number, y: number) {
  for (const { point } of pieces) {
    const limited = constrainPlacement({ x: point.x + x, y: point.y + y })
    x = x >= 0 ? Math.max(0, Math.min(x, limited.x - point.x)) : Math.min(0, Math.max(x, limited.x - point.x))
    y = y >= 0 ? Math.max(0, Math.min(y, limited.y - point.y)) : Math.min(0, Math.max(y, limited.y - point.y))
  }
  return { x, y }
}

export function AtlasMap({ atlas, dark, items, positions, zones, selected, locate, placing, onUse, onSelectClip, onCopyClip, onConfigure, beaconEditor, onBeaconText, onSaveBeacon, onChooseTool, onCreate, onAddTask, onMove, onMoveGroup, onDiscardSelection, onNodeStyle, onDismiss, viewCenter, onAddAt, ready, taskOrder, taskLinks, taskOrigin, onMoveTaskTrack, beaconMembers, contextFor, subtitleFor, themeControl }: {
  atlas: Atlas
  dark: boolean
  themeControl: ReactNode
  ready: boolean
  items: Item[]
  positions: Map<string, Point>
  taskOrder: Map<string, number>
  taskLinks: ReturnType<typeof taskSequence>["links"]
  taskOrigin: Point
  onMoveTaskTrack: (point: Point) => void
  zones: Zone[]
  selected?: string
  locate?: { key: string; token: number }
  placing?: NodeKind
  onUse: (item: Item) => void
  onSelectClip: (item: Item) => void
  onCopyClip: (clip: Extract<Item, { type: "clips" }>["value"]) => void
  beaconEditor?: { id: string; text: string }
  onBeaconText: (text: string) => void
  onSaveBeacon: () => void
  onConfigure: (item: Item) => void
  onChooseTool: (kind?: NodeKind) => void
  onAddTask: () => void
  onCreate: (kind: NodeKind, point: Point) => void
  onMove: (key: string, point: Point) => void
  onDiscardSelection: (items: Item[]) => Promise<boolean>
  onNodeStyle: (item: Item, change: NodeAppearanceChange) => Promise<boolean>
  onMoveGroup: (points: (Point & { id: string })[]) => void
  onDismiss: () => void
  viewCenter: MutableRefObject<Point>
  onAddAt: (point: Point, screen: Point) => void
  beaconMembers: Map<string, Set<string>>
  contextFor: (item: Item) => string
  subtitleFor: (item: Item) => string | undefined
}) {
  const selectedMembers = selected ? beaconMembers.get(selected) : undefined
  const selectedAnchor = selectedMembers && selected ? positions.get(selected) : undefined
  const coverage = useRef<HTMLSpanElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const nodes = useRef(new Map<string, HTMLDivElement>())
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState(() => new Set<string>())
  const [discarding, setDiscarding] = useState(false)
  const selectedItems = placing ? [] : items.filter((item) =>
    selecting ? picked.has(itemKey(item)) : itemKey(item) === selected
  )
  const hasSelection = selectedItems.length > 0
  const anchorHighlight = selectedAnchor && items.find((item) => itemKey(item) === selected)?.value.highlight

  async function discardSelection() {
    if (!hasSelection || discarding) return
    setDiscarding(true)
    try {
      if (await onDiscardSelection(selectedItems)) {
        const removed = new Set(selectedItems.map(itemKey))
        setPicked((current) => new Set([...current].filter((key) => !removed.has(key))))
      }
    } finally {
      setDiscarding(false)
    }
  }

  function setSelectMode(enabled: boolean) {
    setSelecting(enabled)
    if (!enabled) setPicked(new Set())
  }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey || gesture.current) return
      if (event.key === "Escape" && selecting) { setSelectMode(false); return }
      if (!placing && event.key.toLowerCase() === "v" && !(event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]"))) {
        event.preventDefault()
        setSelectMode(!selecting)
      }
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [selecting, placing])

  useEffect(() => {
    if (placing && selecting) setSelectMode(false)
  }, [placing, selecting])
  const layer = useRef<HTMLDivElement>(null)
  const size = useRef({ width: innerWidth, height: innerHeight })
  const camera = useRef<Camera>()
  const gesture = useRef<Gesture>()
  const frame = useRef<number>()
  const persistTimer = useRef<number>()
  const captionTimer = useRef<number>()
  const suppressClick = useRef(false)

  function saveView() {
    window.clearTimeout(persistTimer.current)
    persistTimer.current = undefined
    const { zoom } = camera.current!
    const overview = zoom <= minimumZoom(size.current) + .001
    try { localStorage.setItem(cameraKey, JSON.stringify({ ...viewCenter.current, zoom, overview })) }
    catch { /* The map still works when local storage is unavailable. */ }
  }

  function updateCamera(next: Camera) {
    const { width, height } = size.current
    const maxX = mapWidth * next.zoom / 2 + width / 2
    const maxY = mapHeight * next.zoom / 2 + height / 2
    const x = Math.max(width / 2 - maxX, Math.min(width / 2 + maxX, next.x))
    const y = Math.max(height / 2 - maxY, Math.min(height / 2 + maxY, next.y))
    camera.current = { ...next, x, y }
    viewCenter.current = { x: (width / 2 - x) / next.zoom, y: (height / 2 - y) / next.zoom }
    if (frame.current === undefined) frame.current = requestAnimationFrame(() => {
      frame.current = undefined
      const { x, y, zoom } = camera.current!
      if (layer.current) {
        // Layout zoom lets Chrome rasterize fine lines and type at the current scale.
        layer.current.style.zoom = String(zoom)
        layer.current.style.transform = `translate(${x / zoom}px, ${y / zoom}px)`
        layer.current.classList.toggle("map-overview", zoom < .9)
        const scale = String(1 / zoom)
        if (layer.current.style.getPropertyValue("--node-scale") !== scale) {
          layer.current.style.setProperty("--node-scale", scale)
          window.clearTimeout(captionTimer.current)
          captionTimer.current = window.setTimeout(() => {
            if (layer.current) spaceCaptions(layer.current)
          }, 120)
        }
      }
    })
    window.clearTimeout(persistTimer.current)
    persistTimer.current = window.setTimeout(saveView, 100)
  }

  function center(point: Point = { x: 0, y: 0 }, requestedZoom = 1, target?: Point) {
    const { width, height } = size.current
    const zoom = Math.max(requestedZoom, minimumZoom(size.current))
    updateCamera({ x: (target?.x ?? width / 2) - point.x * zoom, y: (target?.y ?? height / 2) - point.y * zoom, zoom })
  }

  function locateTarget(): Point {
    const { width, height } = size.current
    const middle = height / 2
    const drawers = [...(surface.current?.closest(".village")?.querySelectorAll(".drawer") ?? [])]
      .map((drawer) => drawer.getBoundingClientRect())
      .filter(({ top, bottom }) => top < middle && bottom > middle)
      .sort((a, b) => a.left - b.left)
    if (!drawers.some(({ left, right }) => left <= width / 2 && right >= width / 2)) return { x: width / 2, y: middle }
    let end = 0
    let widest = { left: 0, width: 0 }
    for (const drawer of drawers) {
      if (drawer.left - end > widest.width) widest = { left: end, width: drawer.left - end }
      end = Math.max(end, drawer.right)
    }
    if (width - end > widest.width) widest = { left: end, width: width - end }
    if (widest.width >= 110) return { x: widest.left + widest.width / 2, y: middle }
    const bottom = Math.max(...drawers.map((drawer) => drawer.bottom))
    return { x: width / 2, y: bottom + Math.min(37, (height - bottom) / 2) }
  }

  useLayoutEffect(() => {
    const node = surface.current
    if (!node) return
    size.current = { width: node.clientWidth, height: node.clientHeight }
    const initial = initialCamera(size.current)
    center(initial, initial.zoom)
    const resize = new ResizeObserver(() => {
      const currentCenter = viewCenter.current
      const { zoom } = camera.current!
      const overview = zoom <= minimumZoom(size.current) + .001
      size.current = { width: node.clientWidth, height: node.clientHeight }
      center(currentCenter, overview ? minimumZoom(size.current) : zoom)
    })
    resize.observe(node)
    const flush = () => { if (persistTimer.current !== undefined) saveView() }
    window.addEventListener("pagehide", flush)
    return () => {
      resize.disconnect()
      window.removeEventListener("pagehide", flush)
      window.clearTimeout(persistTimer.current)
      window.clearTimeout(captionTimer.current)
      window.cancelAnimationFrame(frame.current ?? 0)
    }
  }, [])

  useLayoutEffect(() => {
    if (layer.current && camera.current) spaceCaptions(layer.current)
  }, [items, positions, selected, selecting, placing, beaconEditor?.id])

  useEffect(() => {
    if (!locate) return
    const point = positions.get(locate.key)
    if (point) { center(point, camera.current!.zoom, locateTarget()); saveView() }
  }, [locate])


  function zoomAt(point: Point, amount: number) {
    const previous = camera.current!
    const zoom = Math.max(minimumZoom(size.current), Math.min(maxZoom, previous.zoom * amount))
    if (zoom === previous.zoom) return
    const factor = zoom / previous.zoom
    updateCamera({ x: point.x - (point.x - previous.x) * factor, y: point.y - (point.y - previous.y) * factor, zoom })
    saveView()
  }

  function screen(x: number, y: number) {
    const bounds = surface.current!.getBoundingClientRect()
    return { x: x - bounds.left, y: y - bounds.top }
  }

  function world(x: number, y: number) {
    const point = screen(x, y)
    const view = camera.current!
    return { x: (point.x - view.x) / view.zoom, y: (point.y - view.y) / view.zoom }
  }

  function insideViewport({ x, y }: Point) {
    const { width, height } = size.current
    return x >= viewportPadding && x <= width - viewportPadding
      && y >= viewportPadding && y <= height - viewportPadding
  }

  function visiblePlacement(point: Point) {
    const { x, y, zoom } = camera.current!
    return canPlace(point) && insideViewport({ x: x + point.x * zoom, y: y + point.y * zoom })
  }

  function pointerPlacement(x: number, y: number) {
    if (!insideViewport(screen(x, y))) return undefined
    const point = world(x, y)
    return canPlace(point) ? point : undefined
  }

  useEffect(() => {
    const node = surface.current
    if (!node) return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomAt(screen(event.clientX, event.clientY), Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * .006))
    }
    node.addEventListener("wheel", wheel, { passive: false })
    return () => node.removeEventListener("wheel", wheel)
  }, [])

  function begin(event: PointerEvent, key?: string) {
    const pan = event.button === 1
    if ((!pan && event.button !== 0) || !event.isPrimary) return
    if (pan) event.preventDefault()
    if (key) event.stopPropagation()
    const origin = key === taskTrackId ? taskOrigin : key ? positions.get(key) : camera.current
    if (!origin) return
    const keys = key ? (picked.has(key) ? [...picked] : [key]) : []
    const pieces = keys.flatMap((id) => {
      const point = positions.get(id)
      const node = nodes.current.get(id)
      return point && node && !taskOrder.has(id) ? [{ id, point, node }] : []
    })
    gesture.current = { id: event.pointerId, key, start: { x: event.clientX, y: event.clientY }, origin, moved: false, pieces, box: !pan && !key && selecting }
    suppressClick.current = false
  }

  function boxEdges(start: Point, end: Point) {
    return { left: Math.min(start.x, end.x), right: Math.max(start.x, end.x), top: Math.min(start.y, end.y), bottom: Math.max(start.y, end.y) }
  }

  function trackDestination(drag: Gesture, x: number, y: number) {
    const { zoom } = camera.current!
    return constrainTaskOrigin({
      x: drag.origin.x + (x - drag.start.x) / zoom,
      y: drag.origin.y + (y - drag.start.y) / zoom,
    }, taskOrder.size, atlas.tasks.columns)
  }

  function move(event: PointerEvent) {
    const drag = gesture.current
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.start.x
    const dy = event.clientY - drag.start.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    if (!drag.moved) {
      drag.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      if (selecting && drag.key && drag.key !== taskTrackId && !picked.has(drag.key)) setPicked(new Set([drag.key]))
    }
    if (drag.key === taskTrackId) {
      const point = trackDestination(drag, event.clientX, event.clientY)
      layer.current?.style.setProperty("--task-drag-x", `${point.x - taskOrigin.x}px`)
      layer.current?.style.setProperty("--task-drag-y", `${point.y - taskOrigin.y}px`)
    } else if (drag.key) {
      const zoom = camera.current!.zoom
      const offset = groupOffset(drag.pieces, dx / zoom, dy / zoom)
      for (const { node } of drag.pieces) {
        node.classList.add("dragging")
        node.style.setProperty("--drag-x", `${offset.x}px`)
        node.style.setProperty("--drag-y", `${offset.y}px`)
      }
      if (coverage.current && drag.pieces.some(({ id }) => id === selected)) {
        coverage.current.style.setProperty("--drag-x", `${offset.x}px`)
        coverage.current.style.setProperty("--drag-y", `${offset.y}px`)
      }
    } else if (drag.box && marquee.current) {
      const edge = boxEdges(screen(drag.start.x, drag.start.y), screen(event.clientX, event.clientY))
      Object.assign(marquee.current.style, { left: `${edge.left}px`, top: `${edge.top}px`, width: `${edge.right - edge.left}px`, height: `${edge.bottom - edge.top}px` })
      marquee.current.hidden = false
    } else {
      surface.current?.classList.add("panning")
      updateCamera({ ...camera.current!, x: drag.origin.x + dx, y: drag.origin.y + dy })
    }
  }

  function finish(event: PointerEvent, commit: boolean) {
    const drag = gesture.current
    if (!drag || drag.id !== event.pointerId) return
    gesture.current = undefined
    surface.current?.classList.remove("panning")
    if (marquee.current) marquee.current.hidden = true
    suppressClick.current = drag.moved
    for (const { node } of drag.pieces) {
      node.classList.remove("dragging")
      node.style.removeProperty("--drag-x")
      node.style.removeProperty("--drag-y")
    }
    coverage.current?.style.removeProperty("--drag-x")
    coverage.current?.style.removeProperty("--drag-y")
    if (!drag.moved) return
    if (drag.key === taskTrackId) {
      layer.current?.style.removeProperty("--task-drag-x")
      layer.current?.style.removeProperty("--task-drag-y")
      if (commit && insideViewport(screen(event.clientX, event.clientY))) onMoveTaskTrack(trackDestination(drag, event.clientX, event.clientY))
      return
    }
    if (drag.key && commit && insideViewport(screen(event.clientX, event.clientY))) {
      const zoom = camera.current!.zoom
      const offset = groupOffset(drag.pieces, (event.clientX - drag.start.x) / zoom, (event.clientY - drag.start.y) / zoom)
      onMoveGroup(drag.pieces.map(({ id, point }) => ({ id, x: point.x + offset.x, y: point.y + offset.y })))
      if (selecting) setSelectMode(false)
    } else if (drag.box && commit) {
      const edge = boxEdges(world(drag.start.x, drag.start.y), world(event.clientX, event.clientY))
      const hits = items.filter((item) => {
        const point = positions.get(itemKey(item))
        return !taskOrder.has(itemKey(item)) && point && point.x >= edge.left && point.x <= edge.right && point.y >= edge.top && point.y <= edge.bottom
      }).map(itemKey)
      setPicked((current) => new Set(event.shiftKey ? [...current, ...hits] : hits))
    } else if (!drag.key && !drag.box) saveView()
  }

  function usePiece(item: Item, immediate: boolean, extend: boolean) {
    if (suppressClick.current && !immediate) return
    const key = itemKey(item)
    if (placing) {
      const point = positions.get(key)
      if (point) {
        const nearby = { x: point.x + 37, y: point.y + 16 }
        const opposite = { x: point.x - 37, y: point.y - 16 }
        if (visiblePlacement(nearby)) onCreate(placing, nearby)
        else if (visiblePlacement(opposite)) onCreate(placing, opposite)
      }
      return
    }
    if (selecting || extend) {
      setSelectMode(true)
      setPicked((current) => {
        const next = new Set(current)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      })
      return
    }
    if (item.type === "clips") {
      if (item.value.kind === "audio" && immediate) onConfigure(item)
      else {
        if (!immediate && document.activeElement === surface.current) {
          nodes.current.get(key)?.querySelector<HTMLButtonElement>(".piece-primary")?.focus({ preventScroll: true })
        }
        onSelectClip(item)
        if (item.value.kind !== "audio") onCopyClip(item.value)
      }
    } else onUse(item)
  }

  return <section className="map-shell" aria-label="Notebook map" data-atlas={atlas.id}>
    <div ref={surface} className={`map-surface ${placing ? "placing" : ""} ${selecting ? "selecting" : ""}`} style={{ backgroundColor: atlas.surround[dark ? "dark" : "light"] }} tabIndex={0} aria-label="Map. Drag or use arrow keys to pan. Use plus or minus to zoom."
      onPointerDownCapture={(event) => {
        if (event.button !== 1) return
        begin(event)
        event.stopPropagation()
      }}
      onPointerDown={(event) => { if (event.button !== 1) begin(event) }} onPointerMove={(event) => {
        if (placing && camera.current) event.currentTarget.classList.toggle("outside-placement", !pointerPlacement(event.clientX, event.clientY))
        move(event)
      }} onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)} onPointerLeave={() => { if (!gesture.current?.moved) gesture.current = undefined }}
      onClick={(event) => {
        if (suppressClick.current) { suppressClick.current = false; return }
        if (placing) {
          const point = pointerPlacement(event.clientX, event.clientY)
          if (point) onCreate(placing, point)
          return
        }
        if (selecting) setPicked(new Set())
        onDismiss()
      }}
      onDoubleClick={(event) => {
        if (!placing && !selecting && !suppressClick.current) {
          const point = pointerPlacement(event.clientX, event.clientY)
          if (point) {
            onAddAt(point, { x: event.clientX, y: event.clientY })
          }
        }
      }}
      onDragOver={(event) => {
        if (!pointerPlacement(event.clientX, event.clientY)) return
        if (event.dataTransfer.types.includes(nodeTransfer)) {
          event.preventDefault()
          event.dataTransfer.dropEffect = "copy"
        } else if (event.dataTransfer.types.includes(pieceTransfer)) {
          event.preventDefault()
          event.dataTransfer.dropEffect = "move"
        }
      }}
      onDrop={(event) => {
        const point = pointerPlacement(event.clientX, event.clientY)
        if (!point) return
        if (event.dataTransfer.types.includes(nodeTransfer)) {
          event.preventDefault()
          const kind = event.dataTransfer.getData(nodeTransfer)
          const tool = nodeTools.find((option) => option.kind === kind)
          if (tool) onCreate(tool.kind, point)
          return
        }
        const key = event.dataTransfer.getData(pieceTransfer)
        if (!key || !positions.has(key)) return
        event.preventDefault()
        onMove(key, point)
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        const directions: Record<string, Point> = { ArrowLeft: { x: 75, y: 0 }, ArrowRight: { x: -75, y: 0 }, ArrowUp: { x: 0, y: 55 }, ArrowDown: { x: 0, y: -55 } }
        const offset = directions[event.key]
        if (offset) {
          event.preventDefault()
          const current = camera.current!
          updateCamera({ ...current, x: current.x + offset.x, y: current.y + offset.y })
          saveView()
        }
        if (["+", "=", "-"].includes(event.key)) {
          event.preventDefault()
          zoomAt({ x: event.currentTarget.clientWidth / 2, y: event.currentTarget.clientHeight / 2 }, event.key === "-" ? .85 : 1.18)
        }
        if (event.key === "Enter" && placing && canPlace(viewCenter.current)) {
          event.preventDefault()
          onCreate(placing, viewCenter.current)
        }
      }}>
      <div className="world-pieces" ref={layer}>
        <Terrain atlas={atlas} />
        {taskLinks.map((link, index) => <span key={index} aria-hidden="true"
          className={`map-task-link ${link.height ? "vertical" : "horizontal"}`}
          style={{ left: link.left, top: link.top, width: link.width || undefined, height: link.height || undefined }}
          onPointerDown={(event) => { if (!placing) begin(event, taskTrackId) }}
          onDoubleClick={(event) => event.stopPropagation()} />)}
        {zones.map((zone) => {
          const point = legacyPoint(zone.sector)
          return <span key={zone.id} className={`legacy-zone zone-${zone.color}`} style={{ left: point.x, top: point.y }}>{zone.title}</span>
        })}
        {selectedAnchor && <span key={selected} ref={coverage} className="atlas-region"
          style={{ left: selectedAnchor.x, top: selectedAnchor.y, width: beaconReach.x * 2, height: beaconReach.y * 2,
            "--beacon-accent": anchorHighlight ? atlas.highlights[anchorHighlight] : undefined } as CSSProperties} aria-hidden="true" />}
        {items.map((item) => {
          const key = itemKey(item)
          const point = positions.get(key)
          if (!point) return null
          const taskNumber = taskOrder.get(key)
          const task = taskNumber !== undefined
          const beacon = item.type === "notes" && item.value.beacon
          const clip = item.type === "clips" ? item.value : undefined
          const image = clip?.kind === "image" && !clip.masked
          const title = itemTitle(item)
          const context = subtitleFor(item)
          const action = actionLabel(item)
          const ActionIcon = action === "Open link" ? ExternalLink : clip?.kind === "audio" ? Waves : Copy
          const showActions = !selecting && !placing
          const highlight = item.value.highlight ? atlas.highlights[item.value.highlight] : undefined
          const editingBeacon = beacon && beaconEditor?.id === item.value.id ? beaconEditor : undefined
          return <div key={key} className={`map-piece ${selected === key ? "selected" : ""} ${picked.has(key) ? "group-picked" : ""} ${beacon ? `beacon-piece ${editingBeacon ? "beacon-editing" : ""}` : ""} ${selectedMembers?.has(key) ? "in-coverage" : ""} ${task ? `task-piece ${item.type === "notes" && item.value.done ? "task-piece-done" : ""}` : ""}`}
            data-clip-node={clip ? "" : undefined}
            data-highlight={highlight ? "" : undefined}
            ref={(node) => { if (node) nodes.current.set(key, node); else nodes.current.delete(key) }}
            style={{ left: point.x, top: point.y, "--node-highlight": highlight, "--piece-depth": Math.max(1, Math.min(99999, Math.round(50000 + point.y))) } as CSSProperties}
            onPointerDown={(event) => {
              if (task && placing) {
                event.stopPropagation()
                suppressClick.current = false
              } else begin(event, task ? taskTrackId : key)
            }}
            onClick={(event) => {
              event.stopPropagation()
              if (beacon && !editingBeacon) event.currentTarget.querySelector<HTMLButtonElement>(".piece-primary")?.focus({ preventScroll: true })
              if (task && selecting) return
              usePiece(item, event.detail === 0, event.shiftKey && !task)
            }}
            onDoubleClick={(event) => {
              event.stopPropagation()
              if (clip && !selecting && !placing && !suppressClick.current) onConfigure(item)
            }}
            onContextMenu={(event) => { event.preventDefault(); if (!selecting && !placing) onConfigure(item) }}
            onKeyDown={(event) => {
              if (task && !placing && !selecting) {
                const directions: Record<string, Point> = {
                  ArrowLeft: { x: -24, y: 0 }, ArrowRight: { x: 24, y: 0 },
                  ArrowUp: { x: 0, y: -24 }, ArrowDown: { x: 0, y: 24 },
                }
                const offset = directions[event.key]
                if (offset) {
                  event.preventDefault()
                  onMoveTaskTrack(constrainTaskOrigin({ x: taskOrigin.x + offset.x, y: taskOrigin.y + offset.y }, taskOrder.size, atlas.tasks.columns))
                  return
                }
              }
              if (!selecting && !placing && (event.key === "F2" || event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) {
                event.preventDefault()
                onConfigure(item)
              }
            }}>
            <Piece item={item} atlas={atlas} />
            {task && <span className="task-marker-number" aria-hidden="true">{taskNumber}</span>}
            {editingBeacon ? <form className="piece-caption beacon-inline" onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
              onSubmit={(event) => { event.preventDefault(); onSaveBeacon() }}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) onSaveBeacon() }}>
              <input autoFocus aria-label="Beacon title" maxLength={70} placeholder="Name this place"
                value={editingBeacon.text} onChange={(event) => onBeaconText(event.currentTarget.value)} />
              <button type="submit" className="piece-details" aria-label="Save beacon title">✓</button>
            </form> : <div className={`piece-caption ${image ? "caption-image" : ""}`}>
              <button type="button" className="piece-primary"
                aria-keyshortcuts={task && !placing && !selecting ? "ArrowLeft ArrowRight ArrowUp ArrowDown" : undefined}
                aria-pressed={selecting ? picked.has(key) : beacon && !placing ? selected === key : undefined}
                aria-label={`${selecting ? "Select" : placing ? "Place near" : beacon && selected === key ? "Hide coverage for" : clip ? (clip.kind === "audio" ? "Edit label for" : "Copy") : action} ${title}`}
                title={[title, contextFor(item), beacon ? "Double-click to rename" : task ? "Drag to move the to-do chain" : "Drag to move"].filter(Boolean).join(" · ")}
                onDoubleClick={beacon ? (event) => {
                  event.stopPropagation()
                  if (!selecting && !placing && !suppressClick.current) onConfigure(item)
                } : undefined}>
                {beacon ? null : image ? <span className="piece-image"><MediaView clip={clip} preview /></span> : <ItemIcon item={item} size={beacon ? 16 : 12} />}
                <span className="piece-caption-text"><span className="piece-name">{title}</span>
                  {!beacon && context && <small>{context}</small>}
                </span>
              </button>
              {showActions && clip && <>
                <button type="button" className="piece-details piece-clip-action" title={action} aria-label={`${action} ${title}`}
                  onPointerDown={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
                  onClick={(event) => { event.stopPropagation(); onUse(item) }}>
                  <ActionIcon size={13} aria-hidden="true" />{image && "Copy"}
                </button>
                <button type="button" className="piece-details" title="Edit clip label" aria-label={`Details for ${title}`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => { event.stopPropagation(); onConfigure(item) }}>
                  <MoreHorizontal size={15} aria-hidden="true" />
                </button>
              </>}
            </div>}
          </div>
        })}
      </div>
      <div className="map-marquee" ref={marquee} hidden aria-hidden="true" />
    </div>
    {selecting && <div className="select-hint" role="status">{picked.size ? `${picked.size} selected · Drag to move` : "Click pieces or drag a selection box"}</div>}
    <div className="node-palette" role="group" aria-label={hasSelection ? "Selected map nodes" : "Add map nodes"}>
      {selectedItems.length === 1 && <NodeStylePicker key={itemKey(selectedItems[0])} item={selectedItems[0]}
        atlas={atlas} disabled={discarding} onChange={onNodeStyle} />}
      {hasSelection ? <button type="button" className="delete-selection" disabled={discarding}
        onClick={() => void discardSelection()}><Trash2 size={17} aria-hidden="true" />{selectedItems.length === 1 ? "Delete node" : `Delete ${selectedItems.length} nodes`}</button> : <>
        {nodeTools.map(({ kind, label, Icon }) => <button key={kind} type="button" disabled={!ready} draggable={ready}
          title={`Drag to place ${label.toLowerCase()}`} aria-pressed={placing === kind}
          onClick={() => {
            onChooseTool(placing === kind ? undefined : kind)
            if (placing !== kind) surface.current?.focus({ preventScroll: true })
          }}
          onDragStart={(event) => {
            event.dataTransfer.setData(nodeTransfer, kind)
            event.dataTransfer.effectAllowed = "copy"
          }}><Icon size={17} aria-hidden="true" /><span>{label}</span></button>)}
        <button type="button" disabled={!ready} className="task-palette-button" title="Add to the to-do lane"
          onClick={onAddTask}><ListTodo size={17} aria-hidden="true" /><span>To-do</span></button>
      </>}
    </div>
    <div className="map-navigation">
      <button className="select-mode" type="button" aria-pressed={selecting} aria-label={selecting ? "Exit Select mode" : "Select pieces"} title="Select pieces (V)" disabled={!!placing}
        onClick={() => setSelectMode(!selecting)}><ScanLine size={16} /> <span>{selecting ? "Done" : "Select"}</span></button>
      <span className="compass"><Compass size={18} /> N</span>
      <button type="button" aria-label="Zoom out" onClick={() => { const node = surface.current; if (node) zoomAt({ x: node.clientWidth / 2, y: node.clientHeight / 2 }, .82) }}><Minus size={17} /></button>
      <button type="button" aria-label="Center map" onClick={() => { center({ x: 0, y: 0 }, camera.current?.zoom); saveView() }}><LocateFixed size={17} /></button>
      <button type="button" aria-label="Zoom in" onClick={() => { const node = surface.current; if (node) zoomAt({ x: node.clientWidth / 2, y: node.clientHeight / 2 }, 1.22) }}><Plus size={17} /></button>
      {themeControl}
    </div>
  </section>
}
