import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ClipboardEvent, type DragEvent, type KeyboardEvent } from "react"
import {
  ArrowDown, Check, ChevronLeft, ChevronRight, Clipboard, ClipboardPaste, Clock3, Copy, ExternalLink, FileText, ListTodo, MapPin, Monitor, Moon, Radio, RadioTower, Search, Sun, Trash2, Undo2, Upload, X,
} from "lucide-react"
import {
  addClips, addItems, addNoteAt, ensurePositions, noteDraftPrefix, readItems, recoverNoteDrafts, saveNoteContent, savePositions, setItemsDiscarded, stageNoteContent, updateItem,
  type Clip, type Media, type Note, type Placement, type Zone,
} from "@/db/notebook"
import { resolveTheme, savedTheme, themeKey, uiThemes } from "@/lib/theme"
import { AtlasMap, mapPositions, nodeTransfer, pieceTransfer, taskSequence, taskChainKey, type NodeKind } from "./AtlasMap"
import { beaconSize, beaconSizes } from "./beacons"
import { NotesDrawer } from "./NotesDrawer"
import { TasksDrawer } from "./TasksDrawer"
import { ClipDetails } from "./ClipDetails"
import { moveListFocus, submitOnShortcut } from "./keyboard"
import { noteBuilding, type NodeAppearanceChange } from "./Pieces"
import { actionLabel, ItemIcon, itemKey, itemTitle, MediaView, type Item } from "./items"
import { atlasKey, atlases, atlasUiStyle, getAtlas, savedAtlas, type Atlas } from "./atlases"
import { constrainPlacement, type Point } from "./Terrain"
import { copyClip, downloadClip, mediaCapture, textCapture, webLink, type Capture } from "./media"

type Data = { notes: Note[]; clips: Clip[]; zones: Zone[]; placements: Placement[] }
type Store = keyof Data
type Feed = "inbox" | "timeline" | "discarded"

const themeOptions = [
  { id: "auto", title: "System", icon: Monitor },
  ...uiThemes.map((theme) => ({ ...theme, icon: theme.scheme === "light" ? Sun : Moon })),
]

const groupNames: Record<Feed, string> = { inbox: "Clips", timeline: "Timeline", discarded: "Discarded" }
const feedIcons = { inbox: Clipboard, timeline: Clock3, discarded: Trash2 }
const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
const timestamp = (item: Item) => item.type === "notes" ? item.value.created ?? item.value.updated : item.value.created
const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" })
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
const captureDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })

function displayContext(item: Item, zone?: Zone, nearby?: string) {
  const hint = item.type === "clips" ? item.value.context : item.value.beacon ? "Map beacon" : item.value.task ? (item.value.done ? "Done" : "To-do") : "Note"
  return [hint, zone?.title ?? (nearby ? `Near ${nearby}` : undefined)].filter(Boolean).join(" · ")
}

function ItemBadge({ item }: { item: Item }) {
  return <span className="item-badge">
    {item.type === "clips" && item.value.kind === "image" && !item.value.masked
      ? <MediaView clip={item.value} preview />
      : <ItemIcon item={item} />}
  </span>
}

function savedNote() {
  try { return localStorage.getItem("brrrt-active-note") || undefined } catch { return undefined }
}

const compactDrawerQuery = "(max-width: 750px)"

function compactDrawers() {
  return matchMedia(compactDrawerQuery).matches
}

function subscribeToCompactDrawers(listener: () => void) {
  const media = matchMedia(compactDrawerQuery)
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}

function useLocalToggle(key: string) {
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(key) === "true" } catch { return false }
  })

  function setOpenState(next: boolean) {
    setOpen(next)
    try { localStorage.setItem(key, String(next)) } catch { /* Keep this tab usable if storage is unavailable. */ }
  }

  return [open, setOpenState] as const
}

export function Notebook() {
  const [theme, setTheme] = useState(savedTheme)
  const [atlas, setAtlas] = useState(savedAtlas)
  const [systemDark, setSystemDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches)
  const appearance = resolveTheme(theme, systemDark)
  const dark = appearance.scheme === "dark"
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.colorScheme = appearance.scheme
  }, [theme, appearance.scheme])

  useEffect(() => {
    const preference = matchMedia("(prefers-color-scheme: dark)")
    const updateSystem = () => setSystemDark(preference.matches)
    const updateTheme = (event: StorageEvent) => {
      if (event.storageArea === localStorage && (event.key === themeKey || event.key === null)) setTheme(savedTheme())
      if (event.storageArea === localStorage && (event.key === atlasKey || event.key === null)) setAtlas(savedAtlas())
    }
    preference.addEventListener("change", updateSystem)
    window.addEventListener("storage", updateTheme)
    return () => {
      preference.removeEventListener("change", updateSystem)
      window.removeEventListener("storage", updateTheme)
    }
  }, [])

  const themeIndex = themeOptions.findIndex(({ id }) => id === theme)
  const currentTheme = themeOptions[themeIndex]
  const nextTheme = themeOptions[(themeIndex + 1) % themeOptions.length]
  const ThemeIcon = currentTheme.icon
  const themeLabel = `Theme: ${currentTheme.title}. Switch to ${nextTheme.title}`

  function cycleTheme() {
    setTheme(nextTheme.id)
    try { localStorage.setItem(themeKey, nextTheme.id) } catch { /* Keep the current tab's choice. */ }
  }

  function chooseAtlas(next: Atlas) {
    setAtlas(next)
    try { localStorage.setItem(atlasKey, next.id) } catch { /* Keep this tab's choice. */ }
  }

  function stepAtlas(direction: number) {
    const index = atlases.indexOf(atlas)
    chooseAtlas(atlases[(index + direction + atlases.length) % atlases.length])
  }

  const [data, setData] = useState<Data>({ notes: [], clips: [], zones: [], placements: [] })
  const [ready, setReady] = useState(false)
  const [notice, setNotice] = useState("")
  useEffect(() => {
    if (!/^(Copied to clipboard|Piece moved|\d+ pieces moved|Beacon placed|Clip added|\d+ clips added)/.test(notice)) return
    const timer = window.setTimeout(() => setNotice(""), 2400)
    return () => window.clearTimeout(timer)
  }, [notice])
  const [selectedId, setSelectedId] = useState<string | null | undefined>(savedNote)
  const [tasksDrawerOpen, saveTasksDrawerOpen] = useLocalToggle("brrrt-widget-todos")
  const [taskFocus, setTaskFocus] = useState(0)
  const [editorFocus, setEditorFocus] = useState(0)
  const [selectedPiece, setSelectedPiece] = useState<string>()
  const [editingClip, setEditingClip] = useState<string>()
  const [editingTask, setEditingTask] = useState<string>()
  const [previewTask, setPreviewTask] = useState<string>()
  const [placing, setPlacing] = useState<NodeKind>()
  const [beaconEditor, setBeaconEditor] = useState<{ id: string; text: string }>()
  const [addMenu, setAddMenu] = useState<{ point: Point; screen: Point }>()
  const [clipOrigin, setClipOrigin] = useState<Point>()
  const viewCenter = useRef<Point>({ x: 0, y: 0 })
  const beaconWrite = useRef(false)
  const [clipboardOpen, saveClipboardOpen] = useLocalToggle("brrrt-widget-clipboard")
  const [notesOpen, saveNotesOpen] = useLocalToggle("brrrt-widget-notes")
  // Closed drawers need the last focus when they open, but no live sorting.
  const zoomFocus = useRef<Point>()
  const [, refreshOrder] = useState(0)
  const sorting = useRef(false)
  useLayoutEffect(() => {
    sorting.current = clipboardOpen || notesOpen || tasksDrawerOpen
  }, [clipboardOpen, notesOpen, tasksDrawerOpen])
  const updateZoomFocus = useCallback((point?: Point) => {
    const previous = zoomFocus.current
    if (previous === point || (previous && point && Math.hypot(previous.x - point.x, previous.y - point.y) < .01)) return
    zoomFocus.current = point
    if (sorting.current) refreshOrder(version => version + 1)
  }, [])
  useEffect(() => { updateZoomFocus() }, [atlas.id, updateZoomFocus])
  const compact = useSyncExternalStore(subscribeToCompactDrawers, compactDrawers)
  const [lastDrawer, setLastDrawer] = useState<"clipboard" | "notes" | "tasks">()
  const clipboardToggle = useRef<HTMLButtonElement>(null)
  const notesToggle = useRef<HTMLButtonElement>(null)
  const tasksToggle = useRef<HTMLButtonElement>(null)
  const activeDrawer = (
    (lastDrawer === "clipboard" && clipboardOpen) ||
    (lastDrawer === "notes" && notesOpen) ||
    (lastDrawer === "tasks" && tasksDrawerOpen)
  ) ? lastDrawer : clipboardOpen ? "clipboard" : notesOpen ? "notes" : tasksDrawerOpen ? "tasks" : undefined

  function setClipboardOpen(open: boolean) {
    saveClipboardOpen(open)
    if (open) setLastDrawer("clipboard")
    else clipboardToggle.current?.focus()
  }

  function setNotesOpen(open: boolean) {
    saveNotesOpen(open)
    if (open) setLastDrawer("notes")
    else notesToggle.current?.focus()
  }

  function setTasksDrawerOpen(open: boolean) {
    saveTasksDrawerOpen(open)
    if (!open) setPreviewTask(undefined)
    if (open) setLastDrawer("tasks")
    else tasksToggle.current?.focus()
  }

  function toggleDrawer(drawer: typeof lastDrawer, open: boolean, setOpen: (open: boolean) => void) {
    if (open && activeDrawer !== drawer && compactDrawers()) {
      setLastDrawer(drawer)
    } else setOpen(!open)
  }
  const [notesExpanded, setNotesExpanded] = useLocalToggle("brrrt-notes-expanded")
  const [lastDiscard, setLastDiscard] = useState<Item[]>([])
  const [locating, setLocating] = useState<{ key: string; token: number }>()
  const [feed, setFeed] = useState<Feed>("inbox")
  const [feedLimit, setFeedLimit] = useState(12)
  const [query, setQuery] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const [dragging, setDragging] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [composing, setComposing] = useState(false)
  const [clipText, setClipText] = useState("")
  const searchInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const channel = useRef<BroadcastChannel>()
  const revisions = useRef({ notes: 0, clips: 0, zones: 0, placements: 0 })
  const queuedNotes = useRef(new Map<string, Promise<void>>())
  const pendingMedia = useRef(new Map<string, number>())
  const pendingPositions = useRef(new Set<string>())
  const unsavedBodies = useRef(new Map<string, Pick<Note, "body" | "html" | "updated">>())

  async function refresh(store: Store) {
    const version = ++revisions.current[store]
    if (store === "notes") {
      await recoverNoteDrafts()
      const notes = await readItems("notes")
      if (revisions.current.notes !== version) return
      setData((current) => {
        const updated = notes.map((note) => {
          const body = unsavedBodies.current.get(note.id)
          return body === undefined ? note : { ...note, ...body }
        })
        const savedIds = new Set(updated.map((note) => note.id))
        const drafts = current.notes.filter((note) => !savedIds.has(note.id) && unsavedBodies.current.has(note.id))
        return { ...current, notes: [...updated, ...drafts] }
      })
      return
    }
    const items = await readItems(store)
    if (revisions.current[store] === version) setData((current) => ({ ...current, [store]: items }))
  }

  useEffect(() => {
    const updates = new BroadcastChannel("brrrt-notebook")
    channel.current = updates
    updates.onmessage = ({ data: store }) => {
      if (store === "notes" || store === "clips" || store === "zones" || store === "placements") {
        void refresh(store).catch(() => setNotice("Could not refresh local data."))
      }
    }
    const refreshNotebook = () => Promise.all((["notes", "clips", "zones", "placements"] as const).map(refresh))
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshNotebook().catch(() => setNotice("Could not refresh local data."))
      }
    }
    const onDraft = (event: StorageEvent) => {
      if (event.newValue && event.key?.startsWith(noteDraftPrefix)) {
        void refresh("notes").catch(() => setNotice("Could not refresh local data."))
      }
    }
    document.addEventListener("visibilitychange", refreshWhenVisible)
    window.addEventListener("focus", refreshWhenVisible)
    window.addEventListener("storage", onDraft)
    void refreshNotebook().then(
      () => setReady(true), (error) => setNotice(error instanceof Error ? error.message : "Local storage is unavailable.")
    )
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible)
      window.removeEventListener("focus", refreshWhenVisible)
      window.removeEventListener("storage", onDraft)
      updates.close()
      channel.current = undefined
    }
  }, [])

  async function persist(stores: Store[], operation: () => Promise<void>, error = "Local storage operation failed.") {
    try {
      await operation()
    } catch {
      setNotice(error)
      return false
    }
    for (const store of stores) channel.current?.postMessage(store)
    try { await Promise.all(stores.map(refresh)) } catch { setNotice("Saved. Could not refresh this view.") }
    return true
  }

  function saveNoteBuilding(value: Note, building: Note["building"]) {
    return persist(["notes"], () => updateItem("notes", value.id, { building }))
  }

  function saveNodeStyle(item: Item, change: NodeAppearanceChange) {
    if (change.kind === "beacon-size") {
      return item.type === "notes" && item.value.beacon
        ? persist(["notes"], () => updateItem("notes", item.value.id, { beaconSize: change.value }))
        : Promise.resolve(false)
    }
    if (change.kind === "highlight") {
      const { type, value } = item
      return persist([type], () => updateItem(type, value.id, { highlight: change.value }))
    }
    return item.type === "notes"
      ? saveNoteBuilding(item.value, noteBuilding(change.value))
      : persist(["clips"], () => updateItem("clips", item.value.id, { sprite: change.value }))
  }

  const notes = data.notes.filter((note) => !note.discarded && !note.task && !note.beacon).sort((a, b) => (b.created ?? b.updated) - (a.created ?? a.updated))
  const tasks = data.notes.filter((note) => !note.discarded && note.task).sort((a, b) => (a.created ?? a.updated) - (b.created ?? b.updated) || a.id.localeCompare(b.id))
  const note = selectedId === null ? undefined : notes.find((item) => item.id === selectedId) ?? notes[0]
  useEffect(() => {
    if (!ready) return
    if (note?.id && note.id !== selectedId) setSelectedId(note.id)
    try {
      if (note) localStorage.setItem("brrrt-active-note", note.id)
      else localStorage.removeItem("brrrt-active-note")
    } catch { /* IndexedDB is the source of truth for notes. */ }
  }, [ready, note?.id, selectedId])

  const allItems: Item[] = [
    ...data.notes.map((value): Item => ({ type: "notes", value })),
    ...data.clips.map((value): Item => ({ type: "clips", value })),
  ].sort((a, b) => timestamp(b) - timestamp(a))
  const activeItems = allItems.filter((item) => !item.value.discarded)
  const mapItems = allItems.filter((item) => item.type === "clips" || !item.value.task)
  const activeMapItems = mapItems.filter((item) => !item.value.discarded)
  const mapTasks = tasks.map((value): Item => ({ type: "notes", value }))
  const taskOrder = new Map(mapTasks.map((task, index) => [itemKey(task), index + 1]))
  const taskKeys = new Set(allItems.filter((item) => item.type === "notes" && item.value.task).map(itemKey))
  const itemIndex = new Map(activeItems.map((item) => [itemKey(item), item]))
  const placements = new Map(data.placements.map((placement) => [placement.id, placement]))
  const taskChainPlacementId = `${taskChainKey}:${atlas.id}`
  const taskChainPlacement = placements.get(taskChainPlacementId)
  const sequence = taskSequence(mapTasks, atlas.tasks, taskChainPlacement?.x !== undefined && taskChainPlacement.y !== undefined ? { x: taskChainPlacement.x, y: taskChainPlacement.y } : undefined, atlas.diorama)
  const zoneIndex = new Map(data.zones.map((zone) => [zone.id, zone]))
  const zoneOf = (item: Item) => taskKeys.has(itemKey(item)) ? undefined : zoneIndex.get(placements.get(itemKey(item))?.zoneId ?? "")
  const mapKeys = new Set(mapItems.map(itemKey))
  const placementSpacing = atlas.diorama ? 5 : 1
  const placedPositions = mapPositions(mapItems, data.placements.filter((placement) => mapKeys.has(placement.id)), data.zones, atlas.diorama)
  const positions = new Map([...placedPositions, ...sequence.positions])
  const beacons = activeMapItems.flatMap((item) => item.type === "notes" && item.value.beacon
    ? [{ item, radius: beaconSizes[beaconSize(item.value)].radius }]
    : [])
  const nearbyBeacons = new Map<string, Item>()
  const nearbyBeaconNames = new Map<string, string[]>()
  const beaconMembers = new Map(beacons.map(({ item }) => [itemKey(item), new Set<string>()]))
  for (const item of [...activeMapItems, ...mapTasks]) {
    if (item.type === "notes" && item.value.beacon) continue
    const key = itemKey(item)
    const point = positions.get(key)
    if (!point) continue
    let best: Item | undefined
    let smallestRadius = Infinity
    let nearest = Infinity
    for (const { item: beacon, radius } of beacons) {
      const beaconKey = itemKey(beacon)
      const anchor = positions.get(beaconKey)
      if (!anchor) continue
      const distance = Math.hypot(anchor.x - point.x, anchor.y - point.y)
      if (distance > radius) continue
      beaconMembers.get(beaconKey)?.add(key)
      const names = nearbyBeaconNames.get(key)
      if (names) names.push(itemTitle(beacon))
      else nearbyBeaconNames.set(key, [itemTitle(beacon)])
      if (radius < smallestRadius || (radius === smallestRadius && distance < nearest)) {
        best = beacon
        smallestRadius = radius
        nearest = distance
      }
    }
    if (best) nearbyBeacons.set(key, best)
  }

  const contextOf = (item: Item) => {
    const beacon = nearbyBeacons.get(itemKey(item))
    return displayContext(item, zoneOf(item), beacon && itemTitle(beacon))
  }
  const titleCounts = new Map<string, number>()
  for (const item of activeMapItems) {
    const title = normalize(itemTitle(item))
    titleCounts.set(title, (titleCounts.get(title) ?? 0) + 1)
  }

  function mapSubtitle(item: Item) {
    const context = item.type === "clips" ? item.value.context : undefined
    if ((titleCounts.get(normalize(itemTitle(item))) ?? 0) < 2) return context
    const beacon = nearbyBeacons.get(itemKey(item))
    return [context || (beacon && `Near ${itemTitle(beacon)}`), captureDate.format(timestamp(item))].filter(Boolean).join(" · ")
  }

  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean)
  const matches = terms.length ? activeItems.filter((item) => {
    const zone = zoneOf(item)
    const clip = item.type === "clips" ? item.value : undefined
    const haystack = normalize([
      itemTitle(item), contextOf(item), nearbyBeaconNames.get(itemKey(item))?.join(" "), zone?.aliases, clip?.kind,
      clip && !clip.masked ? clip.content : undefined,
      item.type === "notes" ? (item.value.beacon ? "map beacon coverage" : item.value.task ? "todo task" : "note") : "clip",
      item.type === "notes" ? item.value.body : undefined,
    ].filter(Boolean).join(" "))
    return terms.every((term) => haystack.includes(term))
  }) : []
  const searchText = terms.join(" ")
  function titleRank(item: Item) {
    const title = normalize(itemTitle(item))
    if (title === searchText) return 0
    if (title.startsWith(searchText)) return 1
    return terms.every((term) => title.includes(term)) ? 2 : 3
  }
  const results = matches
    .map((item) => ({ item, rank: titleRank(item) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item)
  const searchIndex = Math.max(0, Math.min(cursor, results.length - 1))
  const searchResult = results[searchIndex]
  const searchVerb = searchResult?.type === "clips" && searchResult.value.kind !== "audio" ? "copy" : "open"
  useEffect(() => {
    if (searchOpen && cursor >= 0) document.getElementById(`search-result-${cursor}`)?.scrollIntoView({ block: "nearest" })
  }, [cursor, searchOpen])
  const selectedItem = selectedPiece ? itemIndex.get(selectedPiece) : undefined
  useEffect(() => {
    if (!ready) return
    const missing: Placement[] = []
    for (const item of mapItems) {
      const id = itemKey(item)
      const point = positions.get(id)
      if (!placements.has(id) && !pendingPositions.current.has(id) && point) {
        pendingPositions.current.add(id)
        missing.push({ id, ...point })
      }
    }
    if (!missing.length) return
    void persist(["placements"], () => ensurePositions(missing)).finally(() => {
      for (const { id } of missing) pendingPositions.current.delete(id)
    })
  }, [ready, data.clips, data.notes, data.placements, data.zones, placementSpacing])
  const inbox = activeItems.filter((item) => item.type === "clips")
  const feedItems = feed === "discarded" ? allItems.filter((item) => item.value.discarded) : inbox
  function byZoomDistance<T>(items: T[], keyFor: (item: T) => string) {
    const focus = zoomFocus.current
    if (!focus) return items
    return items.map((item) => {
      const point = positions.get(keyFor(item))
      const distance = point ? Math.hypot(point.x - focus.x, point.y - focus.y) : Infinity
      return { item, distance }
    }).sort((a, b) => a.distance === b.distance ? 0 : a.distance - b.distance).map(({ item }) => item)
  }

  const sortedFeedItems = clipboardOpen && feed === "inbox"
    ? byZoomDistance(feedItems, itemKey) : feedItems

  function newPosition(id: string, origin: Point, occupied = [...placedPositions.values()]): Placement {
    const start = constrainPlacement(origin, atlas.diorama)
    const distance = 70 * placementSpacing
    const step = 82 * placementSpacing
    let point = start
    let index = 0
    while (index < 112 && occupied.some((other) => Math.hypot(point.x - other.x, point.y - other.y) < distance)) {
      const ring = 1 + Math.floor(index / 8)
      const angle = (index % 8) * Math.PI / 4
      point = constrainPlacement({ x: start.x + Math.cos(angle) * ring * step, y: start.y + Math.sin(angle) * ring * step }, atlas.diorama)
      index++
    }
    occupied.push(point)
    return { id, ...point }
  }

  async function saveCaptures(captures: Capture[], at?: Point) {
    if (!captures.length) return false
    const origin = at ?? viewCenter.current
    const occupied = [...placedPositions.values()]
    if (at) occupied.push(at)
    const entries = captures.map((capture, index) => {
      const id = `clips:${capture.clip.id}`
      const position = at && index === 0 ? { id, ...at } : newPosition(id, origin, occupied)
      return { ...capture, position }
    })
    if (!await persist(["clips", "placements"], () => addClips(entries))) return false
    setFeed("inbox")
    setFeedLimit(12)
    setNotice(captures.length === 1 ? "Clip added to the map." : `${captures.length} clips added to the map.`)

    return true
  }

  async function importFiles(files: File[]) {
    const captures = (await Promise.all(files.map((file) => mediaCapture(file, file.name)))).filter((item): item is Capture => !!item)
    if (captures.length) await saveCaptures(captures)
    else setNotice("Choose an image or audio file.")
    if (captures.length && captures.length < files.length) setNotice("Supported media saved. Some files were skipped.")
  }

  function capturePaste(event: ClipboardEvent<HTMLElement>) {
    if (!ready || (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]"))) return
    const files = Array.from(event.clipboardData.files)
    const text = event.clipboardData.getData("text/plain")
    if (!files.length && !text.trim()) return
    event.preventDefault()
    if (files.length) void importFiles(files)
    else void saveCaptures([textCapture(text)])
  }

  function dropFiles(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    if (!ready) return
    const files = Array.from(event.dataTransfer.files)
    const text = event.dataTransfer.getData("text/plain")
    if (files.length) void importFiles(files)
    else if (text.trim()) void saveCaptures([textCapture(text)])
  }

  async function pasteClip(origin?: Point) {
    setCapturing(true)
    try {
      const captures: Capture[] = []
      if (navigator.clipboard.read) {
        for (const entry of await navigator.clipboard.read()) {
          const type = entry.types.find((part) => part.startsWith("image/") || part.startsWith("audio/"))
          if (type) {
            const capture = await mediaCapture(await entry.getType(type), type.startsWith("image/") ? "Clipboard image" : "Clipboard audio")
            if (capture) captures.push(capture)
          } else if (entry.types.includes("text/plain")) {
            const text = await (await entry.getType("text/plain")).text()
            if (text.trim()) captures.push(textCapture(text))
          }
        }
      } else {
        const text = await navigator.clipboard.readText()
        if (text.trim()) captures.push(textCapture(text))
      }
      if (captures.length) await saveCaptures(captures, origin)
      else setNotice("The clipboard has no supported content.")
    } catch {
      setNotice("Clipboard access failed. Try pasting outside a text field.")
    } finally { setCapturing(false) }
  }

  async function newNote(at?: Point) {
    const now = Date.now()
    const value: Note = { id: crypto.randomUUID(), title: "", body: "", created: now, updated: now }
    const id = `notes:${value.id}`
    const position = at ? { id, ...at } : newPosition(id, viewCenter.current)
    if (!await persist(["notes", "placements"], () => addNoteAt(value, position))) return
    setSelectedId(value.id)
    setSelectedPiece(`notes:${value.id}`)
    setNotesOpen(true)
    setEditorFocus((current) => current + 1)
  }

  function editNote(id: string, body: string, html: string, media?: Media[]) {
    const currentNote = data.notes.find((entry) => entry.id === id)
    if (!currentNote) return
    const updated = Math.max(performance.timeOrigin + performance.now(), (unsavedBodies.current.get(id)?.updated ?? currentNote.updated) + 0.001)
    const changes = { body, html, updated }
    if (media?.length) pendingMedia.current.set(id, (pendingMedia.current.get(id) ?? 0) + 1)
    if (!pendingMedia.current.has(id)) stageNoteContent({ id, ...changes })
    unsavedBodies.current.set(id, changes)
    setData((current) => ({
      ...current, notes: current.notes.map((item) => item.id === id ? { ...item, ...changes } : item),
    }))
    const write = saveNoteContent({ ...currentNote, ...changes }, media).finally(() => {
      if (!media?.length) return
      const outstanding = (pendingMedia.current.get(id) ?? 1) - 1
      if (outstanding > 0) pendingMedia.current.set(id, outstanding)
      else pendingMedia.current.delete(id)
    })
    queuedNotes.current.set(id, write)
    void write.then(() => {
      if (queuedNotes.current.get(id) === write) {
        queuedNotes.current.delete(id)
        unsavedBodies.current.delete(id)
        channel.current?.postMessage("notes")
      }
    }, () => setNotice("Could not save your note. Edit it again to retry."))
  }

  async function addTask(body: string) {
    const now = Date.now()
    const task: Note = { id: crypto.randomUUID(), title: "", body, task: true, created: now, updated: now }
    return persist(["notes"], () => addItems("notes", [task]))
  }

  async function discard(selection: Item | Item[], discarded = true) {
    const items = Array.isArray(selection) ? selection : [selection]
    if (!items.length) return false
    try {
      await Promise.all(items.map((item) => item.type === "notes" ? queuedNotes.current.get(item.value.id) : undefined))
    } catch {
      setNotice("This draft has unsaved changes. Edit it again before discarding.")
      return false
    }

    const entries = items.map(({ type, value }) => ({ type, id: value.id }))
    const stores = [...new Set(entries.map(({ type }) => type))]
    if (!await persist(stores, () => setItemsDiscarded(entries, discarded))) return false

    const keys = new Set(items.map(itemKey))
    if (discarded) {
      if (note && keys.has(`notes:${note.id}`)) {
        setSelectedId(notes.find((entry) => !keys.has(`notes:${entry.id}`))?.id ?? null)
      }
      setSelectedPiece((current) => current && keys.has(current) ? undefined : current)
      setEditingClip((current) => current && keys.has(current) ? undefined : current)
      setEditingTask((current) => current && keys.has(`notes:${current}`) ? undefined : current)
      setBeaconEditor((current) => current && keys.has(`notes:${current.id}`) ? undefined : current)
      setLastDiscard(items)
    } else {
      setLastDiscard((current) => current.filter((item) => !keys.has(itemKey(item))))
      const item = items[0]
      if (items.length === 1 && item.type === "notes" && !item.value.task && !item.value.beacon) {
        setSelectedId(item.value.id)
        setNotesOpen(true)
      }
    }
    const label = items.length === 1 ? "Item" : `${items.length} items`
    setNotice(discarded ? (items.length === 1 ? "Moved to Discarded." : `${label} moved to Discarded.`) : `${label} restored.`)
    return true
  }

  async function reuse(item: Item) {
    if (item.type === "notes") {
      if (item.value.beacon) {
        setSelectedPiece(itemKey(item))
        setBeaconEditor(undefined)
        return
      }
      setSelectedPiece(itemKey(item))
      if (item.value.task) {
        setEditingTask(item.value.id)
        setTasksDrawerOpen(true)
      } else {
        setNotesOpen(true)
        setSelectedId(item.value.id)
        setEditorFocus((value) => value + 1)
      }
      return
    }
    const clip = item.value
    if (clip.kind === "audio") { configure(item); return }
    const url = clip.action === "open" ? webLink(clip.content ?? "") : undefined
    if (url) {
      window.open(url.href, "_blank", "noopener,noreferrer")
      return
    }
    await copyToClipboard(clip)
  }

  async function copyToClipboard(clip: Clip) {
    try { await copyClip(clip); setNotice("Copied to clipboard.") }
    catch { setNotice(clip.kind === "image" ? "Could not copy image. Try Download." : "Could not copy text.") }
  }

  function configure(item: Item) {
    if (item.type === "notes") {
      if (item.value.beacon) {
        setSelectedPiece(itemKey(item))
        setBeaconEditor({ id: item.value.id, text: item.value.title })
      } else void reuse(item)
      return
    }
    const key = itemKey(item)
    setSelectedPiece(key)
    setEditingClip(key)
    setClipboardOpen(true)
    setPlacing(undefined)

  }

  function activateNode(item: Item) {
    setSelectedPiece(itemKey(item))
    if (item.type === "clips") {
      if (item.value.kind === "audio") configure(item)
      else void copyToClipboard(item.value)
    } else if (item.value.beacon) {
      setQuery(itemTitle(item))
      setSearchOpen(true)
      setCursor(-1)
      searchInput.current?.focus()
    } else void reuse(item)
  }

  function locate(item: Item, select = true) {
    if (select) setSelectedPiece(itemKey(item))
    setLocating({ key: itemKey(item), token: Date.now() })
  }

  async function placeBeacon(point: Point) {
    if (beaconWrite.current) return false
    beaconWrite.current = true
    const now = Date.now()
    const beacon: Note = { id: crypto.randomUUID(), title: "", body: "", beacon: true, created: now, updated: now }
    const id = `notes:${beacon.id}`
    const saved = await persist(["notes", "placements"], () => addNoteAt(beacon, { id, ...point }))
    beaconWrite.current = false
    if (saved) {
      setPlacing(undefined)
      setBeaconEditor({ id: beacon.id, text: "" })
      setSelectedPiece(id)
      setNotice("Beacon placed.")
    }
    return saved
  }

  async function createNode(kind: NodeKind, point: Point) {
    if (!ready) return
    setAddMenu(undefined)
    setPlacing(undefined)
    if (kind === "note") { await newNote(point); return }
    if (kind === "beacon") { await placeBeacon(point); return }
    const capture = textCapture("")
    if (await saveCaptures([capture], point)) configure({ type: "clips", value: capture.clip })
  }

  async function moveTaskChain(point: Point) {
    if (point.x === sequence.origin.x && point.y === sequence.origin.y) return
    const placement = { id: taskChainPlacementId, ...point }
    setData((current) => ({ ...current, placements: [...current.placements.filter((item) => item.id !== taskChainPlacementId), placement] }))
    if (!await persist(["placements"], () => savePositions([placement]))) {
      await refresh("placements").catch(() => {})
    }
  }

  async function movePieces(moved: (Point & { id: string })[]) {
    const active = moved.filter((item) => itemIndex.has(item.id) && !taskKeys.has(item.id))
    if (!active.length) return
    const keys = new Set(active.map((item) => item.id))
    setData((current) => ({ ...current, placements: [...current.placements.filter((record) => !keys.has(record.id)), ...active] }))
    setPlacing(undefined)
    if (await persist(["placements"], () => savePositions(active))) {
      setNotice(active.length === 1 ? "Piece moved." : `${active.length} pieces moved.`)
    } else await refresh("placements").catch(() => {})
  }

  function chooseResult(item: Item, action: "default" | "reuse" | "locate" = "default") {
    setSearchOpen(false)
    setCursor(-1)
    if (action === "locate") locate(item)
    else if (action === "reuse" || item.type === "notes") void reuse(item)
    else if (item.value.kind === "audio") configure(item)
    else void copyToClipboard(item.value)
  }

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && searchOpen) { event.stopPropagation(); setSearchOpen(false); setCursor(-1); return }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!results.length) return
      event.preventDefault()
      setSearchOpen(true)
      setCursor((index) => event.key === "ArrowDown" ? (index + 1) % results.length : (index <= 0 ? results.length - 1 : index - 1))
    }
    if (event.key === "Enter" && searchOpen && results.length) {
      event.preventDefault()
      chooseResult(results[searchIndex])
    }
  }

  const inspectedItem = editingClip ? itemIndex.get(editingClip) : undefined
  const clipDetail = inspectedItem?.type === "clips" && !inspectedItem.value.discarded ? inspectedItem : undefined

  return <div className="notebook" style={atlasUiStyle(atlas, appearance.scheme)} data-theme={appearance.id} data-color-scheme={appearance.scheme} onPaste={capturePaste} onKeyDown={(event) => {
    if (event.key === "Escape" && addMenu) { setAddMenu(undefined); return }
    if (event.key === "Escape" && placing) { setPlacing(undefined); setNotice(""); return }
    if (event.key === "Escape" && beaconEditor) {
      if (!event.nativeEvent.isComposing) setBeaconEditor(undefined)
      return
    }
    if (event.key === "Escape" && !event.nativeEvent.isComposing) {
      const editor = clipDetail && clipboardOpen ? ".item-menu"
        : editingTask && tasksDrawerOpen ? ".task-edit"
        : selectedItem?.type === "notes" && notesOpen && note?.id === selectedItem.value.id ? ".notes-drawer" : undefined
      const target = event.target
      const clipMapFocus = target instanceof HTMLElement && !target.closest(".map-surface.selecting") &&
        (target.closest("[data-clip-node]") || (clipDetail && target.matches(".map-surface")))
      if (clipMapFocus || (editor && target instanceof HTMLElement && target.closest(editor))) {
        event.preventDefault()
        if (editor === ".item-menu") {
          setEditingClip(undefined)
          clipboardToggle.current?.focus()
        } else if (editor === ".task-edit") {
          setEditingTask(undefined)
          tasksToggle.current?.focus()
        }
        else if (clipMapFocus) searchInput.current?.focus()
        if (editor === ".notes-drawer") setNotesOpen(false)
        setSelectedPiece(undefined)
        return
      }
      if (target instanceof Element) {
        const drawer = target.closest(".drawer")
        if (drawer) {
          if (drawer.classList.contains("clipboard-drawer")) {
            setClipboardOpen(false)
            setClipOrigin(undefined)
            setComposing(false)
          } else if (drawer.classList.contains("notes-drawer")) setNotesOpen(false)
          else setTasksDrawerOpen(false)
          event.preventDefault()
          return
        }
      }
    }
    if (event.key === "Escape" && selectedPiece && !event.nativeEvent.isComposing) {
      setSelectedPiece(undefined)
      return
    }
    if (event.key === "/" && event.target instanceof Element && !event.target.closest("input, textarea, select, [contenteditable=true]")) {
      event.preventDefault()
      searchInput.current?.focus()
    }
  }}>
    <header className="notebook-toolbar">
      <div className="toolbar-left toolbar-zone" role="group" aria-label="Clipboard actions">
        <span className="wordmark"><Radio size={17} aria-hidden="true" /><span>Brrrt</span></span>
        <button type="button" className="button primary" disabled={!ready || capturing} onClick={() => void pasteClip()} aria-label="Quick paste" title="Quick paste"><ClipboardPaste size={17} /> <span>Quick paste</span></button>
        <button type="button" className="button" aria-pressed={clipboardOpen && (!compact || activeDrawer === "clipboard")} aria-label="Clipboard" title="Clipboard" ref={clipboardToggle} onClick={() => toggleDrawer("clipboard", clipboardOpen, setClipboardOpen)}><Clipboard size={16} /> <span>Clipboard</span></button>
      </div>
      <div className="search-area" onBlur={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false)
      }}>
        <div className="search-console">
          <Search size={20} aria-hidden="true" />
          <input ref={searchInput} className="global-search" role="combobox" aria-label="Search atlas" aria-expanded={searchOpen && terms.length > 0}
            aria-controls="search-results" aria-haspopup="grid" aria-autocomplete="list" aria-activedescendant={searchOpen && results[searchIndex] ? `search-result-${searchIndex}` : undefined}
            placeholder="Search notes, clips and to-dos" value={query} onFocus={() => setSearchOpen(true)} onClick={() => setSearchOpen(true)} onKeyDown={handleSearchKey}
            onChange={(event) => { setQuery(event.target.value); setSearchOpen(true); setCursor(-1) }} />
          {query ? <button className="icon-btn" type="button" aria-label="Clear search" onClick={() => { setQuery(""); setCursor(-1); searchInput.current?.focus() }}><X size={16} /></button> : <kbd>/</kbd>}
        </div>
        <div className="search-results" hidden={!searchOpen || !terms.length}>
          <div className="results-caption"><span>{matches.length} {matches.length === 1 ? "match" : "matches"}</span>{results.length > 0 && <span>↑ ↓ Select · Enter to {searchVerb}</span>}</div>
          <div id="search-results" role="grid" aria-label="Search results">
            {results.map((item, index) => <div key={itemKey(item)} id={`search-result-${index}`} role="row" aria-selected={searchIndex === index} className="result">
              <div role="gridcell" className="search-result-main" onMouseDown={(event) => event.preventDefault()} onClick={() => chooseResult(item)}>
                <ItemBadge item={item} /><span className="result-text"><strong>{itemTitle(item)}</strong><small>{[contextOf(item), item.type === "clips" && captureDate.format(timestamp(item))].filter(Boolean).join(" · ")}</small></span>
              </div>
              {item.type === "clips" && item.value.kind !== "audio" && <div role="gridcell"><button className="item-action" type="button" aria-label={`${actionLabel(item)} ${itemTitle(item)}`} onClick={() => { searchInput.current?.focus(); chooseResult(item, "reuse") }}>{actionLabel(item)}</button></div>}
              <div role="gridcell"><button className="item-action" type="button" aria-label={`Locate ${itemTitle(item)} on map`} onClick={() => { searchInput.current?.focus(); chooseResult(item, "locate") }}>Locate</button></div>
            </div>)}
          </div>
          {!results.length && <p className="results-empty">No notebook items match your search.</p>}
        </div>
      </div>
      <div className="toolbar-right toolbar-zone" role="group" aria-label="Notebook panels">
        <button type="button" className="button" aria-pressed={notesOpen && (!compact || activeDrawer === "notes")} ref={notesToggle} onClick={() => toggleDrawer("notes", notesOpen, setNotesOpen)}><FileText size={17} /> Notes</button>
        <button type="button" className="button" aria-pressed={tasksDrawerOpen && (!compact || activeDrawer === "tasks")}
          ref={tasksToggle} onClick={() => toggleDrawer("tasks", tasksDrawerOpen, setTasksDrawerOpen)}><ListTodo size={17} /> To-dos</button>
      </div>
    </header>
    {addMenu && <div className="add-menu" role="group" aria-label="Add to map"
      style={{ left: `min(${addMenu.screen.x}px, calc(100vw - 166px))`, top: `min(${addMenu.screen.y}px, calc(100vh - 163px))` }}>
      <button type="button" className="button" onClick={() => { void newNote(addMenu.point); setAddMenu(undefined) }}><FileText size={16} /> New note</button>
      <button type="button" className="button" disabled={capturing} onClick={() => { void pasteClip(addMenu.point); setAddMenu(undefined) }}><ClipboardPaste size={16} /> Paste clip</button>
      <button type="button" className="button" onClick={() => {
        setClipOrigin(addMenu.point)
        setSelectedPiece(undefined)
        setClipboardOpen(true)
        setComposing(true)
        setAddMenu(undefined)
      }}><FileText size={16} /> Text clip</button>
      <button type="button" className="button" onClick={() => { setAddMenu(undefined); void placeBeacon(addMenu.point) }}><RadioTower size={16} /> Beacon</button>
    </div>}
    <div className={notesOpen && notesExpanded ? "workspace-drawers notes-expanded" : "workspace-drawers"} data-active-drawer={activeDrawer}>
      {clipboardOpen && <aside className={`drawer clipboard-drawer ${clipDetail ? "editing-clip" : ""}`} aria-label="Clipboard drawer">
        <header className="drawer-heading"><h2><Clipboard size={17} /> Clipboard</h2><button type="button" className="icon-btn" aria-label="Close clipboard" onClick={() => { setClipboardOpen(false); setClipOrigin(undefined); setComposing(false) }}><X size={16} /></button></header>
        {clipDetail ? <ClipDetails key={itemKey(clipDetail)} item={clipDetail}
          onUpdate={(changes) => persist(["clips"], () => updateItem("clips", clipDetail.value.id, changes))}
          onLocate={() => locate(clipDetail)} onAction={() => void reuse(clipDetail)}
          onDownload={(clip) => { void downloadClip(clip).catch(() => setNotice("Could not download this file.")) }}
          onDiscard={() => void discard(clipDetail)} onClose={() => setEditingClip(undefined)} /> : <>
          <div className={`drawer-capture ${dragging ? "drag-active" : ""}`} onDragOver={(event) => { if (!event.dataTransfer.types.some((type) => type === pieceTransfer || type === nodeTransfer)) { event.preventDefault(); setDragging(true) } }}
            onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={dropFiles}>
            <button type="button" className="button" disabled={!ready} onClick={() => fileInput.current?.click()}><Upload size={15} /> Import media</button>
            <button type="button" className="button" disabled={!ready} aria-expanded={composing} onClick={() => { setClipOrigin(undefined); setComposing(!composing) }}><FileText size={15} /> Add text</button>
            <input type="file" ref={fileInput} accept="image/*,audio/*" multiple hidden onChange={(event) => {
              if (event.target.files?.length) void importFiles(Array.from(event.target.files))
              event.target.value = ""
            }} />
          </div>
          {composing && <form className="clip-compose" onKeyDown={submitOnShortcut} onSubmit={(event) => {
            event.preventDefault()
            if (!clipText.trim() || capturing) return
            setCapturing(true)
            void saveCaptures([textCapture(clipText)], clipOrigin).then((saved) => {
              if (saved) { setClipText(""); setComposing(false); setClipOrigin(undefined) }
            }).finally(() => setCapturing(false))
          }}>
            <textarea autoFocus aria-label="Clip text" value={clipText} placeholder="Enter text or a link" onChange={(event) => setClipText(event.target.value)} />
            <button type="submit" className="button primary" disabled={!clipText.trim() || capturing}>Save text</button>
          </form>}
          <div className="feed-tabs" aria-label="Activity view">
            {(Object.keys(groupNames) as Feed[]).map((group) => {
              const Icon = feedIcons[group]
              return <button key={group} type="button" aria-pressed={feed === group} title={groupNames[group]} aria-label={groupNames[group]}
                onClick={() => { setFeed(group); setFeedLimit(12) }}><Icon size={16} /><span>{groupNames[group]}</span></button>
            })}
          </div>
          {feedItems.length === 0 && <p className="drawer-empty">{feed === "discarded" ? "No discarded items." : "Nothing here yet."}</p>}
          {feedItems.length > 0 && <ul className={`feed-list ${feed === "timeline" ? "timeline" : ""}`} onKeyDown={(event) => moveListFocus(event, ".feed-item")}>
            {sortedFeedItems.slice(0, feedLimit).map((item, index) => {
              const time = timestamp(item)
              const day = date.format(time)
              return <li key={itemKey(item)}>
                {feed === "timeline" && (index === 0 || day !== date.format(timestamp(sortedFeedItems[index - 1]))) && <div className="day-label">{day}</div>}
                <div className="feed-row">
                  {feed === "timeline" && <time dateTime={new Date(time).toISOString()}>{clock.format(time)}</time>}
                  <button className="feed-item" type="button" draggable={feed !== "discarded"} onDragStart={(event) => { event.dataTransfer.setData(pieceTransfer, itemKey(item)); event.dataTransfer.effectAllowed = "move" }}
                    onKeyDown={(event) => {
                      if (event.key === "F2" && feed !== "discarded") { event.preventDefault(); configure(item) }
                    }}
                    onClick={() => feed === "discarded" ? void discard(item, false) : (configure(item), locate(item))}>
                    <ItemBadge item={item} />
                    <span className="result-text"><strong>{itemTitle(item)}</strong><small>{[contextOf(item), item.type === "clips" && captureDate.format(timestamp(item))].filter(Boolean).join(" · ")}</small></span>
                    {feed === "discarded" && <span className="item-action">Restore</span>}
                  </button>
                  {feed !== "discarded" && <button type="button" className="icon-btn clip-action" aria-label={`${actionLabel(item)} ${itemTitle(item)}`}
                    title={actionLabel(item)} onClick={() => void reuse(item)}>{actionLabel(item) === "Open link" ? <ExternalLink size={15} /> : item.type === "clips" && item.value.kind === "audio" ? <ItemIcon item={item} size={15} /> : <Copy size={15} />}</button>}
                  {feed !== "discarded" && <button className="icon-btn feed-place" type="button" aria-label={`Locate ${itemTitle(item)} on map`} title="Locate on map" onClick={() => locate(item)}><MapPin size={15} /></button>}
                </div>
              </li>
            })}
          </ul>}
          {feedItems.length > feedLimit && <button className="button feed-more" type="button" onClick={() => setFeedLimit((limit) => limit + 12)}><ArrowDown size={14} /> Show more</button>}
        </>}
      </aside>}
      <div className="notebook-drawers">
        {notesOpen && <NotesDrawer ready={ready} notes={byZoomDistance([...notes].reverse(), (item) => `notes:${item.id}`)} note={note} focus={editorFocus}
          expanded={notesExpanded} onToggleExpanded={() => setNotesExpanded(!notesExpanded)}
          onSelect={(id) => { setEditorFocus(0); setSelectedId(id); setSelectedPiece(`notes:${id}`) }} onNew={() => void newNote()}
          onEdit={editNote}
          onRename={(id, title) => persist(["notes"], () => updateItem("notes", id, { title }), "Could not save your note title.")}
          onDiscard={(value) => void discard({ type: "notes", value })} onLocate={(value) => locate({ type: "notes", value })}
          onClose={() => setNotesOpen(false)} />}
        <TasksDrawer ready={ready} open={tasksDrawerOpen} focus={taskFocus}
          tasks={tasksDrawerOpen ? byZoomDistance(tasks, (item) => `notes:${item.id}`) : tasks}
          taskNumber={(item) => taskOrder.get(`notes:${item.id}`)}
          activeTask={editingTask}
          onClose={() => setTasksDrawerOpen(false)}
          onSelect={(id) => {
            setSelectedPiece(`notes:${id}`)
            setEditingTask(id)
            setPreviewTask(id)
          }}
          highlightedTask={previewTask ?? (locating?.key.startsWith("notes:") ? locating.key.slice(6) : undefined)}
          onPreview={setPreviewTask}
          onLocate={(task) => locate({ type: "notes", value: task }, false)}
          onCancelEdit={() => setEditingTask(undefined)}
          onTask={addTask}
          onTaskEdit={(task, text) => persist(["notes"], () => updateItem("notes", task.id, task.title ? { title: text } : { body: text }))}
          onToggle={(task) => { void persist(["notes"], () => updateItem("notes", task.id, { done: !task.done })) }}
          onDiscard={(task) => void discard({ type: "notes", value: task })} />
      </div>
    </div>
    <AtlasMap atlas={atlas} dark={dark} ready={ready} viewCenter={viewCenter} onZoomFocus={updateZoomFocus} beaconMembers={beaconMembers} contextFor={contextOf} subtitleFor={mapSubtitle} onAddAt={(point, screen) => { if (ready) setAddMenu({ point, screen }) }} items={[...activeMapItems, ...mapTasks]} positions={positions} taskOrder={taskOrder} taskLinks={sequence.links} taskOrigin={sequence.origin} onMoveTaskChain={(point) => void moveTaskChain(point)} zones={data.zones} selected={selectedPiece} locate={locating} onTaskPreview={setPreviewTask} previewTask={previewTask} placing={placing}
      onSelect={(item) => setSelectedPiece(itemKey(item))}
      onActivate={activateNode} onClipAction={(item) => void reuse(item)} onConfigure={configure}
      beaconEditor={beaconEditor} onBeaconText={(text) => setBeaconEditor((current) => current && { ...current, text })}
      onSaveBeacon={() => {
        if (!beaconEditor || beaconWrite.current) return
        const { id, text } = beaconEditor
        beaconWrite.current = true
        void persist(["notes"], () => updateItem("notes", id, { title: text.trim() })).then((saved) => {
          beaconWrite.current = false
          if (saved) setBeaconEditor((current) => current?.id === id && current.text === text ? undefined : current)
        })
      }} onChooseTool={setPlacing} appearanceControls={<>
        {atlases.length > 1 && <div className="atlas-controls" role="group" aria-label="Switch atlas" onKeyDown={(event) => {
          if (!(event.target instanceof HTMLButtonElement) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
          event.preventDefault()
          stepAtlas(event.key === "ArrowLeft" ? -1 : 1)
        }}>
          <button type="button" aria-label="Previous atlas" title="Previous atlas" aria-keyshortcuts="ArrowLeft"
            onClick={() => stepAtlas(-1)}><ChevronLeft size={17} aria-hidden="true" /></button>
          <select className="atlas-switch" aria-label="Atlas" title={atlas.title} value={atlas.id}
            onChange={(event) => chooseAtlas(getAtlas(event.currentTarget.value))}>
            {atlases.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
          </select>
          <button type="button" aria-label="Next atlas" title="Next atlas" aria-keyshortcuts="ArrowRight"
            onClick={() => stepAtlas(1)}><ChevronRight size={17} aria-hidden="true" /></button>
        </div>}
        <button type="button" aria-label={themeLabel} title={themeLabel} onClick={cycleTheme}>
          <ThemeIcon size={17} aria-hidden="true" />
        </button>
      </>} onCreate={(kind, point) => void createNode(kind, point)}
      onAddTask={() => {
        setPlacing(undefined)
        setTasksDrawerOpen(true)
        setSelectedPiece(undefined)
        setTaskFocus((value) => value + 1)
      }}
      onMove={(key, point) => void movePieces([{ id: key, ...point }])} onMoveGroup={(points) => void movePieces(points)} onDiscardSelection={discard} onNodeStyle={saveNodeStyle}
      onDismiss={() => {
        setAddMenu(undefined)
        setSelectedPiece(undefined)
      }} />
    {(notice || lastDiscard.length > 0) && <div className="feedback map-feedback"><span role="status">{notice === "Copied to clipboard." && <Check size={16} aria-hidden="true" />}{notice}</span>{lastDiscard.length > 0 && <button className="button" type="button" onClick={() => void discard(lastDiscard, false)}><Undo2 size={15} /> Undo discard</button>}</div>}
  </div>
}
