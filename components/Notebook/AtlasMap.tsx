import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent, type ReactNode } from "react"
import { Copy, ExternalLink, LocateFixed, Minus, MoreHorizontal, Move, Plus, ScanLine, Tags, Trash2, Waves } from "lucide-react"
import type { Placement, Zone } from "@/db/notebook"
import { actionLabel, ItemIcon, itemKey, itemTitle, MediaView, type Item } from "./items"
import { NodeStylePicker, Piece, type NodeAppearanceChange } from "./Pieces"
import type { Atlas } from "./atlases"
import { beaconSize, beaconSizes } from "./beacons"
import { createMapRenderer } from "./MapRenderer"
import { canPlace, constrainPlacement, constrainPoint, dioramaSize, labelZoom, mapWidth, mapHeight, opaqueTerrain, postcardHeight, Terrain, useMotionAllowed, type Camera, type Point } from "./Terrain"

export const pieceTransfer = "application/x-brrrt-piece"
export const nodeTransfer = "application/x-brrrt-new-node"
const nodeTools = [
  { kind: "note", label: "Note" },
  { kind: "clip", label: "Clip" },
  { kind: "beacon", label: "Beacon" },
] as const
export type NodeKind = typeof nodeTools[number]["kind"]

const oldSectors = [[174,193],[397,140],[627,204],[252,358],[480,305],[704,373]]
function legacyPoint(sector: number): Point {
  const [x, y] = oldSectors[sector % oldSectors.length]
  return constrainPoint({ x: x - 445, y: y - 245 + Math.floor(sector / oldSectors.length) * 444 })
}

export function mapPositions(items: Item[], placements: Placement[], zones: Zone[], diorama = false) {
  const spacing = diorama ? 5 : 1
  const positions = new Map<string, Point>()
  const zoneIndex = new Map(zones.map((zone) => [zone.id, zone]))
  for (const placement of placements) {
    if (placement.x !== undefined && placement.y !== undefined) {
      const point = { x: placement.x, y: placement.y }
      positions.set(placement.id, diorama ? constrainPlacement(point, true) : constrainPoint(point))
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
      const position = slots[slot] ?? (() => {
        const index = slot - slots.length
        const ring = 1 + Math.floor(index / 16)
        const angle = (index % 16) * Math.PI / 8
        return { x: Math.round(Math.cos(angle) * (225 + ring * 95)), y: Math.round(Math.sin(angle) * (149 + ring * 75)) }
      })()
      point = constrainPlacement({ x: position.x * spacing, y: position.y * spacing }, diorama)
      slot++
    } while (slot < 300 && [...positions.values()].some((other) => Math.hypot(point.x - other.x, point.y - other.y) < 56 * spacing))
    positions.set(key, point)
  }
  return positions
}

export const taskChainKey = "task-track"

function taskRowSpacing(count: number, { columns, spacing }: Atlas["tasks"]) {
  return Math.min(108, 375 / Math.max(1, Math.ceil(count / columns) - 1)) * spacing / 128
}

function constrainTaskOrigin(point: Point, count: number, area: Atlas["tasks"], diorama = false, saved = false): Point {
  const width = Math.max(0, Math.min(count, area.columns) - 1) * area.spacing
  const height = Math.max(0, Math.ceil(count / area.columns) - 1) * taskRowSpacing(count, area)
  const limit = saved && !diorama ? constrainPoint : (position: Point) => constrainPlacement(position, diorama)
  const y = limit({ x: point.x, y: limit(point).y + height }).y - height
  const first = limit({ x: point.x, y })
  const last = limit({ x: first.x + width, y })
  return { x: last.x - width, y }
}

export function taskSequence(tasks: Item[], area: Atlas["tasks"], saved?: Point, diorama = false) {
  const tasksPerRow = area.columns
  const origin = constrainTaskOrigin(saved ?? area.origin, tasks.length, area, diorama, Boolean(saved))
  const rowSpacing = taskRowSpacing(tasks.length, area)
  const positions = new Map<string, Point>()
  const links: { left: number; top: number; width: number; height: number }[] = []
  let previous: Point | undefined
  tasks.forEach((item, index) => {
    const row = Math.floor(index / tasksPerRow)
    const offset = index % tasksPerRow
    const column = row % 2 ? tasksPerRow - offset - 1 : offset
    const point = { x: origin.x + column * area.spacing, y: origin.y + row * rowSpacing }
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
const viewportPadding = 32
type ViewSize = { width: number; height: number }

function minimumZoom({ width, height }: ViewSize, terrain: ViewSize, zoomLimit: number) {
  return Math.min(zoomLimit, .9 * Math.min(width / terrain.width, height / terrain.height))
}

function initialCamera(size: ViewSize, terrain: ViewSize, zoomLimit: number, storageKey: string): Camera {
  const overviewZoom = minimumZoom(size, terrain, zoomLimit)
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null")
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) && Number.isFinite(saved.zoom) && saved.zoom > 0) {
      // Existing overview presets used a smaller terrain canvas.
      const previousOverview = Math.max(1, size.width / (2720 * .65), size.height / (1664 * .69))
      const overview = saved.overview ?? saved.zoom <= previousOverview + .001
      return { x: saved.x, y: saved.y, zoom: overview ? overviewZoom : Math.min(saved.zoom, zoomLimit) }
    }
  } catch { /* Start centered if no usable camera is available. */ }
  return { x: 0, y: 0, zoom: overviewZoom }
}

type DragPiece = { id: string; point: Point; node?: HTMLDivElement }
type Gesture = { id: number; key?: string; start: Point; origin: Point; moved: boolean; pieces: DragPiece[]; box: boolean; sweep: boolean; swept: Set<string> }

function groupOffset(pieces: { point: Point }[], x: number, y: number, diorama = false) {
  if (diorama) {
    const fits = (fraction: number) => pieces.every(({ point }) => canPlace({
      x: point.x + x * fraction, y: point.y + y * fraction,
    }, true))
    if (fits(1)) return { x, y }
    let low = 0
    let high = 1
    for (let step = 0; step < 20; step++) {
      const mid = (low + high) / 2
      if (fits(mid)) low = mid
      else high = mid
    }
    return { x: x * low, y: y * low }
  }
  for (const { point } of pieces) {
    const limited = constrainPlacement({ x: point.x + x, y: point.y + y })
    x = x >= 0 ? Math.max(0, Math.min(x, limited.x - point.x)) : Math.min(0, Math.max(x, limited.x - point.x))
    y = y >= 0 ? Math.max(0, Math.min(y, limited.y - point.y)) : Math.min(0, Math.max(y, limited.y - point.y))
  }
  return { x, y }
}

export function AtlasMap({ atlas, dark, items, positions, zones, selected, locate, previewTask, onTaskPreview, placing, onSelect, onActivate, onClipAction, onConfigure, beaconEditor, onBeaconText, onSaveBeacon, onChooseTool, onCreate, onAddTask, onMove, onMoveGroup, onDiscardSelection, onNodeStyle, onDismiss, viewCenter, onZoomFocus, onAddAt, ready, taskOrder, taskLinks, taskOrigin, onMoveTaskChain, beaconMembers, contextFor, subtitleFor, appearanceControls }: {
  atlas: Atlas
  dark: boolean
  appearanceControls: ReactNode
  ready: boolean
  items: Item[]
  positions: Map<string, Point>
  taskOrder: Map<string, number>
  taskLinks: ReturnType<typeof taskSequence>["links"]
  taskOrigin: Point
  onMoveTaskChain: (point: Point) => void
  zones: Zone[]
  selected?: string
  previewTask?: string
  onTaskPreview: (id?: string) => void
  locate?: { key: string; token: number }
  placing?: NodeKind
  onSelect: (item: Item) => void
  onActivate: (item: Item) => void
  onClipAction: (item: Item) => void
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
  onZoomFocus: (point?: Point) => void
  onAddAt: (point: Point, screen: Point) => void
  beaconMembers: Map<string, Set<string>>
  contextFor: (item: Item) => string
  subtitleFor: (item: Item) => string | undefined
}) {
  const selectedMembers = selected ? beaconMembers.get(selected) : undefined
  const nearbyItems = useMemo(() => new Set([...beaconMembers.values()].flatMap(members => [...members])), [beaconMembers])
  const byKey = useMemo(() => new Map(items.map(item => [itemKey(item), item])), [items])
  const beacons = useMemo(() => items.filter(item => item.type === "notes" && item.value.beacon), [items])
  const coverage = useRef(new Map<string, HTMLSpanElement>())
  const surface = useRef<HTMLDivElement>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const nodes = useRef(new Map<string, HTMLDivElement>())
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState(() => new Set<string>())
  const [moveCursor, setMoveCursor] = useState<Point>()
  const moveButton = useRef<HTMLButtonElement>(null)
  const [discarding, setDiscarding] = useState(false)
  const selectedItems = useMemo(() => placing ? [] : items.filter((item) =>
    selecting ? picked.has(itemKey(item)) : itemKey(item) === selected
  ), [placing,items,selecting,picked,selected])
  const hasSelection = selectedItems.length > 0
  useEffect(() => {
    if (!hasSelection) setMoveCursor(undefined)
  }, [hasSelection])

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
      if (event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey || gesture.current || moveCursor) return
      if (event.key === "Escape" && selecting) { setSelectMode(false); return }
      if (!placing && event.key.toLowerCase() === "v" && !(event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]"))) {
        event.preventDefault()
        setSelectMode(!selecting)
      }
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [selecting, placing, moveCursor])

  useEffect(() => {
    if (placing) {
      setMoveCursor(undefined)
      if (selecting) setSelectMode(false)
    }
  }, [placing, selecting])
  const layer = useRef<HTMLDivElement>(null)
  const terrainLayer = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createMapRenderer>>()
  const [fallbackArt, setFallbackArt] = useState(!atlas.diorama)
  const [showLabels, setShowLabels] = useState(() => {
    try { return localStorage.getItem("brrrt-map-labels") !== "false" }
    catch { return true }
  })
  const labelsEnabled = useRef(showLabels)
  const [focused, setFocused] = useState<string>()
  const focusRequest = useRef<string>()
  const controls = new Set(picked)
  for (const id of [selected, focused, locate && taskOrder.has(locate.key) ? locate.key : undefined,
    beaconEditor && "notes:"+beaconEditor.id, previewTask && "notes:"+previewTask]) {
    if (id) controls.add(id)
  }
  const activeControls = useRef(controls)
  const editingKey = beaconEditor && "notes:" + beaconEditor.id
  const activeEditor = useRef(editingKey)
  const controlItems = fallbackArt ? items : [...controls].flatMap(id => byKey.get(id) ?? [])
  const room = useRef<HTMLDivElement>(null)
  const motion = useMotionAllowed()
  const scene = useRef({items, positions, selected, selectedMembers})
  const zoomLabel = useRef<HTMLButtonElement>(null)
  const size = useRef({ width: innerWidth, height: innerHeight })
  const camera = useRef<Camera>()
  const gesture = useRef<Gesture>()
  const frame = useRef<number>()
  const glide = useRef<{from: Camera; to: Camera; start: number; duration: number}>()
  const pan = useRef<{x: number; y: number; time: number; vx: number; vy: number}>()
  const persistTimer = useRef<number>()
  const zoomTimer = useRef<number>()
  const pendingFocus = useRef<Point | null>()
  const markerZoom = useRef<number>()
  const suppressClick = useRef(false)
  const [showTerrainDetail, setShowTerrainDetail] = useState(false)
  const scheme = dark ? "dark" : "light"
  const art = atlas.dioramaArt?.[scheme]
  const board = art?.board ?? atlas.terrain
  const workbench = art?.workbench ?? atlas.dioramaBackdrop
  const terrain = atlas.diorama ? dioramaSize : { width: mapWidth, height: atlas.postcardFrame ? postcardHeight : mapHeight }
  const panBounds = atlas.diorama || atlas.postcardFrame ? terrain : opaqueTerrain
  const zoomLimit = atlas.diorama ? .84 : 6
  const storageKey = atlas.diorama ? `${cameraKey}-${atlas.id}` : cameraKey

  function overviewZoom() {
    return minimumZoom(size.current, terrain, zoomLimit)
  }

  function saveView() {
    window.clearTimeout(persistTimer.current)
    persistTimer.current = undefined
    const { zoom } = camera.current!
    const overview = zoom <= overviewZoom() + .001
    try { localStorage.setItem(storageKey, JSON.stringify({ ...viewCenter.current, zoom, overview })) }
    catch { /* The map still works when local storage is unavailable. */ }
  }

  function syncMarkers(zoom: number) {
    const percent = Math.round(100 * zoom / overviewZoom()) + "%"
    if (zoomLabel.current && zoomLabel.current.textContent !== percent) zoomLabel.current.textContent = percent
    const world = layer.current
    if (!world || markerZoom.current === zoom) return
    markerZoom.current = zoom
    world.style.setProperty("--node-scale", String(atlas.diorama ? 5.5 : 1 / zoom))
    world.style.setProperty("--label-scale", String(atlas.diorama ? 1 / (5.5 * zoom) : 1))
    world.classList.toggle("map-overview", zoom < (atlas.diorama ? labelZoom : .9))
    if (atlas.terrainOverview) setShowTerrainDetail(zoom * devicePixelRatio * terrain.height > 1152)
  }

  function finishZoom() {
    zoomTimer.current = undefined
    syncMarkers(camera.current!.zoom)
    if (pendingFocus.current !== undefined) onZoomFocus(pendingFocus.current ?? undefined)
    pendingFocus.current = undefined
  }

  function drawMap() {
    const view = camera.current
    if (!view) return
    const { width, height } = size.current
    renderer.current?.draw(view, width, height, activeControls.current, labelsEnabled.current, activeEditor.current)
  }

  useLayoutEffect(() => {
    const old = activeControls.current
    activeControls.current = controls
    const changed = labelsEnabled.current !== showLabels || activeEditor.current !== editingKey
    activeEditor.current = editingKey
    labelsEnabled.current = showLabels
    if (changed || old.size !== controls.size || [...old].some(id => !controls.has(id))) drawMap()
    if (focusRequest.current) {
      const node = nodes.current.get(focusRequest.current)
      focusRequest.current = undefined
      node?.querySelector<HTMLButtonElement>(".piece-primary")?.focus({preventScroll:true})
    }
  })

  useLayoutEffect(() => {
    // Notebook rebuilds its lists when drawers or search change. Keep the
    // existing instance buffer if marker records and coordinates are identical.
    const previous = scene.current
    if (previous.selected === selected && previous.items.length === items.length &&
      items.every((item, index) => {
        if (previous.items[index].value !== item.value) return false
        const key = itemKey(item)
        const a = positions.get(key)
        const b = previous.positions.get(key)
        return a?.x === b?.x && a?.y === b?.y
      })) return
    scene.current = { items, positions, selected, selectedMembers }
    renderer.current?.update(items, positions, selected, selectedMembers)
    drawMap()
  }, [items, positions, selected, selectedMembers])

  useLayoutEffect(() => {
    const node = canvas.current
    const map = surface.current
    if (!node || !map || !atlas.diorama) return
    const gpu = createMapRenderer(node, atlas, board)
    if (!gpu) { setFallbackArt(true); return }
    let active = true
    function fallback() {
      active = false
      renderer.current = undefined
      delete map!.dataset.gpu
      gpu?.dispose()
    }
    function lost() { fallback(); setFallbackArt(true) }
    node.addEventListener("webglcontextlost", lost)
    void gpu.ready.then(ready => {
      if (!active) return
      if (!ready) { lost(); return }
      const current = scene.current
      gpu.update(current.items, current.positions, current.selected, current.selectedMembers)
      renderer.current = gpu
      drawMap()
      map.dataset.gpu = "true"
      setFallbackArt(false)
    })
    return () => {
      node.removeEventListener("webglcontextlost", lost)
      fallback()
    }
  }, [board, atlas])

  function updateCamera(next: Camera, duration = 0) {
    const { width, height } = size.current
    const zoomedDiorama = atlas.diorama && next.zoom > overviewZoom()
    // The room fills space around the board, so a zoomed camera can center on its edges.
    const maxX = Math.max(0, (panBounds.width * next.zoom - (zoomedDiorama ? 0 : width)) / 2)
    const maxY = Math.max(0, (panBounds.height * next.zoom - (zoomedDiorama ? 0 : height)) / 2)
    const x = Math.max(width / 2 - maxX, Math.min(width / 2 + maxX, next.x))
    const y = Math.max(height / 2 - maxY, Math.min(height / 2 + maxY, next.y))
    const to = { ...next, x, y }
    glide.current = duration && motion && camera.current
      ? {from: camera.current, to, start: performance.now(), duration} : undefined
    if (!glide.current) {
      camera.current = to
      viewCenter.current = { x: (width / 2 - x) / next.zoom, y: (height / 2 - y) / next.zoom }
    }
    if (frame.current === undefined) frame.current = requestAnimationFrame(function paint(now) {
      frame.current = undefined
      const animation = glide.current
      if (animation) {
        const {from, to, duration, start} = animation
        const t = Math.min(1, Math.max(4, now - start) / duration)
        // Interpolate translation and scale together to keep the pointer anchored.
        const mix = 1 - (1-t)**3
        const zoom = from.zoom + (to.zoom-from.zoom)*mix
        const x = from.x + (to.x-from.x)*mix
        const y = from.y + (to.y-from.y)*mix
        camera.current = t === 1 ? to : {x,y,zoom}
        viewCenter.current = {x:(size.current.width/2-x)/zoom, y:(size.current.height/2-y)/zoom}
        if (t < 1) frame.current = requestAnimationFrame(paint)
        else glide.current = undefined
      }
      const { x, y, zoom } = camera.current!
      drawMap()
      if (room.current) {
        const { width, height } = size.current
        const dx = Math.tanh((x-width/2)/width)*12
        const dy = Math.tanh((y-height/2)/height)*12
        room.current.style.transform = motion ? `translate(${dx}px,${dy}px)` : ""
      }
      const transform = `translate3d(${x}px, ${y}px, 0) scale(${zoom})`
      if (terrainLayer.current) terrainLayer.current.style.transform = transform
      if (layer.current) {
        layer.current.style.transform = transform
        if (atlas.diorama && activeControls.current.size) {
          layer.current.style.setProperty("--label-scale", String(1 / (5.5 * zoom)))
        }
        if (zoomTimer.current === undefined || markerZoom.current === undefined) syncMarkers(zoom)
      }
    })
    window.clearTimeout(persistTimer.current)
    persistTimer.current = window.setTimeout(saveView, duration+110)
  }

  function center(point: Point = { x: 0, y: 0 }, requestedZoom = 1, target?: Point, duration = 0) {
    const { width, height } = size.current
    const zoom = Math.min(zoomLimit, Math.max(requestedZoom, overviewZoom()))
    updateCamera({ x: (target?.x ?? width / 2) - point.x * zoom, y: (target?.y ?? height / 2) - point.y * zoom, zoom }, duration)
  }

  function locateTarget(): Point {
    const { width, height } = size.current
    const middle = height / 2
    const drawers = [...(surface.current?.closest(".notebook")?.querySelectorAll(".drawer") ?? [])]
      .map((drawer) => drawer.getBoundingClientRect())
      .filter(({ width, top, bottom }) => width > 0 && top < middle && bottom > middle)
      .sort((a, b) => a.left - b.left)
    if (!drawers.length) return { x: width / 2, y: middle }
    let end = 0
    let widest = { left: 0, width: 0 }
    for (const drawer of drawers) {
      if (drawer.left - end > widest.width) widest = { left: end, width: drawer.left - end }
      end = Math.max(end, drawer.right)
    }
    if (width - end > widest.width) widest = { left: end, width: width - end }
    if (widest.width >= 110) return { x: widest.left + widest.width / 2, y: middle }
    const bottom = Math.max(...drawers.map((drawer) => drawer.bottom))
    const paletteTop = surface.current?.parentElement?.querySelector(".node-palette")?.getBoundingClientRect().top ?? height
    return { x: width / 2, y: bottom + Math.max(0, (paletteTop - bottom) / 2) }
  }

  useLayoutEffect(() => {
    const node = surface.current
    if (!node) return
    size.current = { width: node.clientWidth, height: node.clientHeight }
    const initial = initialCamera(size.current, terrain, zoomLimit, storageKey)
    center(initial, initial.zoom)
    const resize = new ResizeObserver(() => {
      const currentCenter = viewCenter.current
      const { zoom } = camera.current!
      const overview = zoom <= overviewZoom() + .001
      size.current = { width: node.clientWidth, height: node.clientHeight }
      center(currentCenter, overview ? overviewZoom() : zoom)
    })
    resize.observe(node)
    const flush = () => { if (persistTimer.current !== undefined) saveView() }
    window.addEventListener("pagehide", flush)
    return () => {
      resize.disconnect()
      window.removeEventListener("pagehide", flush)
      flush()
      window.clearTimeout(zoomTimer.current)
      zoomTimer.current = undefined
      pendingFocus.current = undefined
      markerZoom.current = undefined
      window.cancelAnimationFrame(frame.current ?? 0)
      frame.current = undefined
    }
  }, [terrain.width, terrain.height, zoomLimit, storageKey])

  useEffect(() => {
    if (!locate) return
    const point = positions.get(locate.key)
    if (point) center(point, camera.current!.zoom, locateTarget(), 280)
  }, [locate])


  function zoomAt(point: Point, amount: number) {
    const previous = zoomTimer.current !== undefined && glide.current ? glide.current.to : camera.current!
    const overview = overviewZoom()
    const zoom = Math.max(overview, Math.min(zoomLimit, previous.zoom * amount))
    if (zoom === previous.zoom) return
    if (zoom > previous.zoom) {
      pendingFocus.current = { x: (point.x - previous.x) / previous.zoom, y: (point.y - previous.y) / previous.zoom }
    } else if (zoom === overview) {
      pendingFocus.current = null
    }
    // Restore screen-sized labels without changing compositor layers at rest.
    window.clearTimeout(zoomTimer.current)
    zoomTimer.current = window.setTimeout(finishZoom, 100)
    const factor = zoom / previous.zoom
    updateCamera({ x: point.x - (point.x - previous.x) * factor, y: point.y - (point.y - previous.y) * factor, zoom }, 72)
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
    const padding = atlas.diorama ? 0 : viewportPadding
    return x >= padding && x <= width - padding && y >= padding && y <= height - padding
  }

  function visiblePlacement(point: Point) {
    const { x, y, zoom } = camera.current!
    return canPlace(point, atlas.diorama) && insideViewport({ x: x + point.x * zoom, y: y + point.y * zoom })
  }

  function pointerPlacement(x: number, y: number) {
    if (!insideViewport(screen(x, y))) return undefined
    const point = world(x, y)
    return canPlace(point, atlas.diorama) ? point : undefined
  }

  useEffect(() => {
    const node = surface.current
    if (!node) return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      // The map surface fills the new tab, so client coordinates are already local.
      zoomAt({ x: event.clientX, y: event.clientY }, Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * .006))
    }
    node.addEventListener("wheel", wheel, { passive: false })
    return () => node.removeEventListener("wheel", wheel)
  }, [storageKey, terrain.width, terrain.height, zoomLimit, onZoomFocus])

  function startMove() {
    const item = selectedItems[0]
    const point = item && positions.get(itemKey(item))
    if (!point) return
    setMoveCursor(point)
    center(point, camera.current?.zoom, locateTarget())
    surface.current?.focus({ preventScroll: true })
  }

  function finishMove(destination?: Point) {
    setMoveCursor(undefined)
    if (destination) {
      const pieces = selectedItems.flatMap((item) => {
        const id = itemKey(item)
        const point = positions.get(id)
        return point ? [{ id, point }] : []
      })
      const anchor = pieces[0]?.point
      if (anchor) {
        const x = destination.x - anchor.x
        const y = destination.y - anchor.y
        if (taskOrder.has(pieces[0].id)) {
          onMoveTaskChain(constrainTaskOrigin({ x: taskOrigin.x + x, y: taskOrigin.y + y }, taskOrder.size, atlas.tasks, atlas.diorama))
        } else {
          const offset = groupOffset(pieces, x, y, atlas.diorama)
          onMoveGroup(pieces.map(({ id, point }) => ({ id, x: point.x + offset.x, y: point.y + offset.y })))
        }
      }
    }
    moveButton.current?.focus({ preventScroll: true })
  }

  function begin(event: PointerEvent, key?: string) {
    if (moveCursor && event.button !== 1) return
    const pan = event.button === 1
    if ((!pan && event.button !== 0) || !event.isPrimary) return
    glide.current = undefined
    if (pan) event.preventDefault()
    if (key) event.stopPropagation()
    const origin = key === taskChainKey ? taskOrigin : key ? positions.get(key) : camera.current
    if (!origin) return
    const keys = key ? (picked.has(key) ? [...picked] : [key]) : []
    const pieces = keys.flatMap((id) => {
      const point = positions.get(id)
      const node = nodes.current.get(id)
      return point && !taskOrder.has(id) ? [{ id, point, node }] : []
    })
    gesture.current = { id: event.pointerId, key, start: { x: event.clientX, y: event.clientY }, origin, moved: false, pieces,
      box: !pan && !key && selecting, sweep: false, swept: new Set() }
    suppressClick.current = false
  }

  function boxEdges(start: Point, end: Point) {
    return { left: Math.min(start.x, end.x), right: Math.max(start.x, end.x), top: Math.min(start.y, end.y), bottom: Math.max(start.y, end.y) }
  }

  function taskChainDestination(drag: Gesture, x: number, y: number) {
    const { zoom } = camera.current!
    return constrainTaskOrigin({
      x: drag.origin.x + (x - drag.start.x) / zoom,
      y: drag.origin.y + (y - drag.start.y) / zoom,
    }, taskOrder.size, atlas.tasks, atlas.diorama)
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
      if (selecting && drag.key && drag.key !== taskChainKey && !picked.has(drag.key)) setPicked(new Set([drag.key]))
    }
    if (drag.key === taskChainKey) {
      const point = taskChainDestination(drag, event.clientX, event.clientY)
      for (const id of taskOrder.keys()) {
        const start = positions.get(id)
        if (start) renderer.current?.move(id, {x: start.x + point.x-taskOrigin.x, y: start.y + point.y-taskOrigin.y})
      }
      drawMap()
      layer.current?.style.setProperty("--task-drag-x", `${point.x - taskOrigin.x}px`)
      layer.current?.style.setProperty("--task-drag-y", `${point.y - taskOrigin.y}px`)
    } else if (drag.key) {
      const zoom = camera.current!.zoom
      const offset = groupOffset(drag.pieces, dx / zoom, dy / zoom, atlas.diorama)
      for (const { id, point } of drag.pieces) renderer.current?.move(id, {x: point.x+offset.x, y: point.y+offset.y})
      drawMap()
      for (const { node } of drag.pieces) {
        if (!node) continue
        node.classList.add("dragging")
        node.style.setProperty("--drag-x", `${offset.x}px`)
        node.style.setProperty("--drag-y", `${offset.y}px`)
      }
      for (const { id } of drag.pieces) {
        const field = coverage.current.get(id)
        field?.style.setProperty("--drag-x", `${offset.x}px`)
        field?.style.setProperty("--drag-y", `${offset.y}px`)
      }
    } else if (drag.sweep) {
      const item = renderer.current?.hit(event.clientX, event.clientY)
      if (item) {
        const key = itemKey(item)
        if (!taskOrder.has(key) && !drag.swept.has(key)) {
          drag.swept.add(key)
          setSelectMode(true)
          setPicked((current) => new Set([...current, key]))
        }
      }
    } else if (drag.box && marquee.current) {
      const edge = boxEdges(screen(drag.start.x, drag.start.y), screen(event.clientX, event.clientY))
      Object.assign(marquee.current.style, { left: `${edge.left}px`, top: `${edge.top}px`, width: `${edge.right - edge.left}px`, height: `${edge.bottom - edge.top}px` })
      marquee.current.hidden = false
    } else if (!drag.sweep) {
      surface.current?.classList.add("panning")
      const last = pan.current
      const elapsed = last ? Math.max(4,event.timeStamp-last.time) : 0
      pan.current = { x:dx, y:dy, time:event.timeStamp,
        vx:last ? (dx-last.x)/elapsed : 0, vy:last ? (dy-last.y)/elapsed : 0 }
      updateCamera({ ...camera.current!, x: drag.origin.x + dx, y: drag.origin.y + dy })
    }
  }

  function finish(event: PointerEvent, commit: boolean) {
    const drag = gesture.current
    if (!drag || drag.id !== event.pointerId) return
    gesture.current = undefined
    const velocity = pan.current
    pan.current = undefined
    surface.current?.classList.remove("panning")
    if (marquee.current) marquee.current.hidden = true
    suppressClick.current = drag.moved
    for (const { node } of drag.pieces) {
      if (!node) continue
      node.classList.remove("dragging")
      node.style.removeProperty("--drag-x")
      node.style.removeProperty("--drag-y")
    }
    for (const { id } of drag.pieces) {
      const field = coverage.current.get(id)
      field?.style.removeProperty("--drag-x")
      field?.style.removeProperty("--drag-y")
    }
    if (!drag.moved) return
    if (drag.key) {
      renderer.current?.update(items, positions, selected, selectedMembers)
      drawMap()
    }
    if (drag.key === taskChainKey) {
      layer.current?.style.removeProperty("--task-drag-x")
      layer.current?.style.removeProperty("--task-drag-y")
      if (commit && insideViewport(screen(event.clientX, event.clientY))) onMoveTaskChain(taskChainDestination(drag, event.clientX, event.clientY))
      return
    }
    if (drag.key && commit && insideViewport(screen(event.clientX, event.clientY))) {
      const zoom = camera.current!.zoom
      const offset = groupOffset(drag.pieces, (event.clientX - drag.start.x) / zoom, (event.clientY - drag.start.y) / zoom, atlas.diorama)
      onMoveGroup(drag.pieces.map(({ id, point }) => ({ id, x: point.x + offset.x, y: point.y + offset.y })))
      if (selecting) setSelectMode(false)
    } else if (drag.box && commit) {
      const edge = boxEdges(world(drag.start.x, drag.start.y), world(event.clientX, event.clientY))
      const hits = items.filter((item) => {
        const point = positions.get(itemKey(item))
        return !taskOrder.has(itemKey(item)) && point && point.x >= edge.left && point.x <= edge.right && point.y >= edge.top && point.y <= edge.bottom
      }).map(itemKey)
      setPicked((current) => new Set(event.shiftKey ? [...current, ...hits] : hits))
    } else if (!drag.key && !drag.box && !drag.sweep) {
      if (commit && velocity && motion && event.timeStamp-velocity.time < 60) {
        const view = camera.current!
        const coast = Math.min(76,220/Math.hypot(velocity.vx,velocity.vy))
        updateCamera({...view,x:view.x+velocity.vx*coast,y:view.y+velocity.vy*coast},228)
      } else saveView()
    }
  }

  function selectPiece(item: Item, immediate: boolean, extend: boolean) {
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
    onSelect(item)
  }

  return <section className="map-shell" aria-label="Notebook map" data-atlas={atlas.id} data-diorama={atlas.diorama || undefined}>
    <div ref={surface} className={`map-surface ${placing || moveCursor ? "placing" : ""} ${selecting ? "selecting" : ""}`} style={{ backgroundColor: atlas.surround[scheme] }} tabIndex={0} aria-label="Map. Drag or use arrow keys to pan. Use plus or minus to zoom."
      onPointerDownCapture={(event) => {
        if (event.button !== 1) return
        begin(event)
        event.stopPropagation()
      }}
      onPointerDown={(event) => {
        if (event.button === 1) return
        const item = renderer.current?.hit(event.clientX,event.clientY)
        const key = item && itemKey(item)
        begin(event, key && taskOrder.has(key) ? taskChainKey : key)
      }} onPointerMove={(event) => {
        if (!gesture.current && renderer.current && !event.buttons) {
          // Pointer travel must not replace labels or change the collision layout.
          const item = renderer.current.hit(event.clientX,event.clientY)
          event.currentTarget.classList.toggle("over-marker", !!item)
        }
        if (placing && camera.current) event.currentTarget.classList.toggle("outside-placement", !pointerPlacement(event.clientX, event.clientY))
        move(event)
      }} onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)} onPointerLeave={(event) => {
        event.currentTarget.classList.remove("over-marker")
        if (!gesture.current?.moved) gesture.current = undefined
      }}
      onContextMenu={(event) => {
        if (event.defaultPrevented || selecting || placing) return
        const item = renderer.current?.hit(event.clientX,event.clientY)
        if (item) { event.preventDefault(); onConfigure(item) }
      }}
      onClickCapture={(event) => {
        if (!moveCursor || suppressClick.current) return
        event.stopPropagation()
        const point = pointerPlacement(event.clientX, event.clientY)
        if (point) finishMove(point)
      }}
      onClick={(event) => {
        if (suppressClick.current) { suppressClick.current = false; return }
        const item = renderer.current?.hit(event.clientX,event.clientY)
        if (item) {
          const task = taskOrder.has(itemKey(item))
          if (!task || !selecting) selectPiece(item, false, event.shiftKey && !task)
          return
        }
        if (placing) {
          const point = pointerPlacement(event.clientX, event.clientY)
          if (point) onCreate(placing, point)
          return
        }
        if (selecting) setPicked(new Set())
        onDismiss()
      }}
      onDoubleClick={(event) => {
        if (!placing && !moveCursor && !selecting && !suppressClick.current) {
          const item = renderer.current?.hit(event.clientX,event.clientY)
          if (item) { onActivate(item); return }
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
        const fromMap = event.target === event.currentTarget
        const fromNodeButton = event.target instanceof HTMLButtonElement && !!event.target.closest(".map-piece")
        if (fromNodeButton && event.key === "Escape" && !selecting && !moveCursor && !placing && !beaconEditor) {
          event.preventDefault()
          event.stopPropagation()
          surface.current?.focus({preventScroll:true})
          onDismiss()
          return
        }
        if (event.key === "Tab" && renderer.current && !moveCursor && (fromMap || fromNodeButton)) {
          const target = event.target as HTMLElement
          const node = target.closest<HTMLElement>(".map-piece")
          const buttons = node?.querySelectorAll("button")
          const edge = buttons && buttons[event.shiftKey ? 0 : buttons.length-1]
          if ((fromMap && !event.shiftKey) || edge === target) {
            const index = node ? items.findIndex(item => itemKey(item) === node.dataset.key) : -1
            const next = items[index + (event.shiftKey ? -1 : 1)]
            if (next) {
              event.preventDefault()
              focusRequest.current = itemKey(next)
              setFocused(focusRequest.current)
            }
          }
        }
        if (!moveCursor && (fromMap || fromNodeButton) && !event.ctrlKey && !event.metaKey && !event.altKey
          && ["+", "=", "-"].includes(event.key)) {
          event.preventDefault()
          const { width, height } = size.current
          zoomAt({ x: width / 2, y: height / 2 }, event.key === "-" ? .85 : 1.18)
          return
        }
        if (!fromMap) return
        const directions: Record<string, Point> = { ArrowLeft: { x: 75, y: 0 }, ArrowRight: { x: -75, y: 0 }, ArrowUp: { x: 0, y: 55 }, ArrowDown: { x: 0, y: -55 } }
        const offset = directions[event.key]
        if (moveCursor) {
          if (offset || event.key === "Escape" || event.key === "Enter") {
            event.preventDefault()
            event.stopPropagation()
            if (offset) {
              const zoom = camera.current!.zoom
              const next = constrainPlacement({ x: moveCursor.x - offset.x / zoom / 3, y: moveCursor.y - offset.y / zoom / 3 }, atlas.diorama)
              setMoveCursor(next)
              if (!visiblePlacement(next)) center(next, zoom, locateTarget())
            } else finishMove(event.key === "Enter" ? moveCursor : undefined)
          }
          return
        }
        if (offset) {
          event.preventDefault()
          const current = camera.current!
          updateCamera({ ...current, x: current.x + offset.x, y: current.y + offset.y })
          saveView()
        }
        if (event.key === "Enter" && placing && canPlace(viewCenter.current, atlas.diorama)) {
          event.preventDefault()
          onCreate(placing, viewCenter.current)
        }
      }}>
      {atlas.diorama && workbench && <div ref={room} className="atlas-room" aria-hidden="true"
        style={{ backgroundImage: `url(${JSON.stringify(workbench)})` }} />}
      <canvas className="map-canvas" ref={canvas} aria-hidden="true" />
      <div className="world-terrain" ref={terrainLayer}>
        <Terrain atlas={atlas} board={board} hasWorkbench={!!workbench} showDetail={showTerrainDetail} />
      </div>
      <div className="world-pieces" ref={layer} data-labels={showLabels || undefined}>
        {moveCursor && <span className="map-cursor" aria-hidden="true" style={{ left: moveCursor.x, top: moveCursor.y }} />}
        {taskLinks.map((link, index) => <span key={index} aria-hidden="true"
          className={`map-task-link ${link.height ? "vertical" : "horizontal"}`}
          style={{ left: link.left, top: link.top, width: link.width || undefined, height: link.height || undefined }}
          onPointerDown={(event) => { if (!placing) begin(event, taskChainKey) }}
          onDoubleClick={(event) => event.stopPropagation()} />)}
        {zones.map((zone) => {
          const point = legacyPoint(zone.sector)
          return <span key={zone.id} className={`legacy-zone zone-${zone.color}`} style={{ left: point.x, top: point.y }}>{zone.title}</span>
        })}
        {beacons.map((item) => {
          const key = itemKey(item)
          if (item.type !== "notes" || !item.value.beacon) return null
          const point = positions.get(key)
          if (!point) return null
          const highlight = item.value.highlight
          const diameter = 2 * beaconSizes[beaconSize(item.value)].radius
          return <span key={key} className={`atlas-region ${selected === key ? "atlas-region-selected" : ""}`}
            ref={(node) => { if (node) coverage.current.set(key, node); else coverage.current.delete(key) }}
            style={{ left: point.x, top: point.y, width: diameter, height: diameter,
              "--beacon-accent": highlight ? atlas.highlights[highlight] : undefined } as CSSProperties} aria-hidden="true" />
        })}
        {controlItems.map((item) => {
          const key = itemKey(item)
          const point = positions.get(key)
          if (!point) return null
          const taskNumber = taskOrder.get(key)
          const task = taskNumber !== undefined
          const taskHighlighted = task && (previewTask ? previewTask === item.value.id : locate?.key === key)
          const beacon = item.type === "notes" && item.value.beacon
          const clip = item.type === "clips" ? item.value : undefined
          const image = clip?.kind === "image" && !clip.masked
          const title = itemTitle(item)
          const preview = item.type === "notes" ? !beacon && !task && item.value.body
            : !item.value.masked && item.value.kind === "text" && item.value.content
          const context = subtitleFor(item)
          const action = actionLabel(item)
          const ActionIcon = action === "Open link" ? ExternalLink : clip?.kind === "audio" ? Waves : Copy
          const showActions = !selecting && !placing
          const highlight = item.value.highlight ? atlas.highlights[item.value.highlight] : undefined
          const editingBeacon = beacon && beaconEditor?.id === item.value.id ? beaconEditor : undefined
          return <div key={key} className={`map-piece ${selected === key ? "selected" : ""} ${picked.has(key) ? "group-picked" : ""} ${beacon ? `beacon-piece ${editingBeacon ? "beacon-editing" : ""}` : ""} ${nearbyItems.has(key) ? "near-beacon" : ""} ${selectedMembers?.has(key) ? "in-coverage" : ""} ${taskHighlighted ? "task-highlighted" : ""} ${task ? `task-piece ${item.type === "notes" && item.value.done ? "task-piece-done" : ""}` : ""}`}
            data-key={key} data-clip-node={clip ? "" : undefined}
            data-highlight={highlight ? "" : undefined}
            ref={(node) => { if (node) nodes.current.set(key, node); else nodes.current.delete(key) }}
            style={{ left: point.x, top: point.y, "--node-highlight": highlight, "--piece-depth": Math.max(1, Math.min(99999, Math.round(50000 + point.y))) } as CSSProperties}
            onPointerEnter={beacon ? () => coverage.current.get(key)?.classList.add("atlas-region-hovered")
              : task ? () => onTaskPreview(item.value.id) : undefined}
            onPointerLeave={beacon ? () => coverage.current.get(key)?.classList.remove("atlas-region-hovered")
              : task ? () => onTaskPreview() : undefined}
            onFocus={(event) => {
              setFocused(key)
              if (task) onTaskPreview(item.value.id)
              if (!(event.target instanceof HTMLElement) || !event.target.matches(":focus-visible")) return
              const rect = event.currentTarget.getBoundingClientRect()
              const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
              if (!hit || hit.closest(".drawer, .notebook-toolbar, .map-navigation, .node-palette")) {
                center(point, camera.current?.zoom, locateTarget())
              }
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                if (task) onTaskPreview()
                setFocused(current => current === key ? undefined : current)
              }
            }}
            onPointerDown={(event) => {
              if (task && placing) {
                event.stopPropagation()
                suppressClick.current = false
              } else begin(event, task ? taskChainKey : key)
            }}
            onClick={(event) => {
              event.stopPropagation()
              if (task && selecting) return
              selectPiece(item, event.detail === 0, event.shiftKey && !task)
            }}
            onDoubleClick={(event) => {
              event.stopPropagation()
              if (!selecting && !placing && !moveCursor && !suppressClick.current && !event.shiftKey) onActivate(item)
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
                  onMoveTaskChain(constrainTaskOrigin({ x: taskOrigin.x + offset.x, y: taskOrigin.y + offset.y }, taskOrder.size, atlas.tasks, atlas.diorama))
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
            {editingBeacon ? <div className="piece-caption beacon-inline" onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
              <input autoFocus aria-label="Beacon title" maxLength={70} placeholder="Name this place"
                onFocus={(event) => {
                  const input = event.currentTarget
                  input.setSelectionRange(input.value.length, input.value.length)
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  onSaveBeacon()
                }}
                onBlur={onSaveBeacon}
                value={editingBeacon.text} onChange={(event) => onBeaconText(event.currentTarget.value)} />
            </div> : <div className={`piece-caption ${image ? "caption-image" : ""}`}>
              <button type="button" className="piece-primary"
                aria-keyshortcuts={placing || selecting ? undefined : task ? "Enter ArrowLeft ArrowRight ArrowUp ArrowDown" : "Enter"}
                aria-pressed={placing ? undefined : selecting ? picked.has(key) : selected === key}
                aria-label={`${placing ? "Place near" : "Select"} ${title}`}
                title={[title, contextFor(item), beacon ? "Double-click to rename" : "Double-click for primary action"].filter(Boolean).join(" · ")}
                onDoubleClick={beacon ? (event) => {
                  event.stopPropagation()
                  if (!selecting && !placing && !moveCursor && !suppressClick.current && !event.shiftKey) onConfigure(item)
                } : undefined}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || placing || selecting || moveCursor) return
                  event.preventDefault()
                  if (!event.repeat) (beacon ? onConfigure : onActivate)(item)
                }}>
                {beacon ? null : image ? <span className="piece-image"><MediaView clip={clip} preview /></span> : <ItemIcon item={item} size={beacon ? 16 : 12} />}
                <span className="piece-caption-text"><span className="piece-name">{title}</span>
                  {!beacon && context && <small>{context}</small>}
                  {preview && preview.trim() !== title && <span className="piece-preview">{preview.slice(0,180)}</span>}
                </span>
              </button>
              {showActions && clip && <>
                <button type="button" className="piece-details piece-clip-action" title={action} aria-label={`${action} ${title}`}
                  onPointerDown={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
                  onClick={(event) => { event.stopPropagation(); onClipAction(item) }}>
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
    {(moveCursor || placing || selecting) && <div className="select-hint" role="status">
      {moveCursor || placing ? "Click the map or use arrows and Enter · Esc to cancel" : picked.size ? `${picked.size} selected · Move or drag` : "Click pieces or drag a selection box"}
    </div>}
    <div className="node-palette" role="group" aria-label={hasSelection ? "Selected map nodes" : "Add map nodes"}>
      {selectedItems.length === 1 && <NodeStylePicker key={itemKey(selectedItems[0])} item={selectedItems[0]}
        atlas={atlas} disabled={discarding} onChange={onNodeStyle} />}
      {hasSelection && <button type="button" className="move-selection" ref={moveButton} aria-pressed={!!moveCursor} onClick={() => moveCursor ? finishMove() : startMove()}><Move size={16} aria-hidden="true" />Move</button>}
      {hasSelection ? <button type="button" className="delete-selection" disabled={discarding}
        onClick={() => void discardSelection()}><Trash2 size={17} aria-hidden="true" />{selectedItems.length === 1 ? "Delete node" : `Delete ${selectedItems.length} nodes`}</button> : <>
        {nodeTools.map(({ kind, label }) => <button key={kind} type="button" disabled={!ready} draggable={ready}
          title={`Drag to place a ${label.toLowerCase()}`} aria-pressed={placing === kind}
          onClick={() => {
            onChooseTool(placing === kind ? undefined : kind)
            if (placing !== kind) surface.current?.focus({ preventScroll: true })
          }}
          onDragStart={(event) => {
            event.dataTransfer.setData(nodeTransfer, kind)
            event.dataTransfer.effectAllowed = "copy"
          }}><img alt="" draggable={false} src={kind === "beacon" ? atlas.sprites.beacon : atlas.sprites[kind].standard.image} /><span>Place {label.toLowerCase()}</span></button>)}
        <button type="button" disabled={!ready} className="task-palette-button" title="Add a to-do"
          onClick={onAddTask}><img alt="" draggable={false} src={atlas.sprites.task} /><span>Add to-do</span></button>
      </>}
    </div>
    <div className="map-navigation">
      <button type="button" className="select-mode labels-toggle" aria-label="Labels" aria-pressed={showLabels}
        title={showLabels ? "Hide map labels" : "Show map labels"} onClick={() => {
          setShowLabels(!showLabels)
          try { localStorage.setItem("brrrt-map-labels", String(!showLabels)) }
          catch { /* The preference still applies in this tab. */ }
        }}><Tags size={16} /><span>Labels</span></button>
      <button className="select-mode" type="button" aria-label={`${selecting ? "Select" : "Move"} mode. Click to switch modes`} title={`Current mode: ${selecting ? "Select" : "Move"} (click to switch)`} disabled={!!placing || !!moveCursor}
        onClick={() => setSelectMode(!selecting)}><ScanLine size={16} /> <span>{selecting ? "Select" : "Move"}</span></button>
      <button type="button" aria-label="Zoom out" onClick={() => { const node = surface.current; if (node) zoomAt({ x: node.clientWidth / 2, y: node.clientHeight / 2 }, .82) }}><Minus size={17} /></button>
      <button type="button" className="zoom-level" ref={zoomLabel} aria-label="Fit map" title="Fit map"
        onClick={() => {
          pendingFocus.current = undefined
          center({ x: 0, y: 0 }, overviewZoom())
          onZoomFocus()
          saveView()
        }} />
      <button type="button" aria-label="Center map" onClick={() => { center({ x: 0, y: 0 }, camera.current?.zoom, locateTarget()); saveView() }}><LocateFixed size={17} /></button>
      <button type="button" aria-label="Zoom in" onClick={() => { const node = surface.current; if (node) zoomAt({ x: node.clientWidth / 2, y: node.clientHeight / 2 }, 1.22) }}><Plus size={17} /></button>
      {appearanceControls}
    </div>
  </section>
}
