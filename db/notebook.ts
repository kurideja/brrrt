export type NodeHighlight = 1 | 2 | 3
export type NodeSprite = "standard" | "alternate" | "compact"
export type BeaconSize = "small" | "medium" | "large"

export type Note = {
  id: string
  title: string
  body: string
  html?: string
  building?: "cottage" | "tower" | "hangar"
  highlight?: NodeHighlight
  updated: number
  created?: number
  beacon?: boolean
  beaconSize?: BeaconSize
  task?: boolean
  done?: boolean
  pinned?: boolean
  discarded?: boolean
}

export type Clip = {
  id: string
  title: string
  kind: "text" | "image" | "audio"
  content?: string
  created: number
  action?: "copy" | "open"
  sprite?: NodeSprite
  highlight?: NodeHighlight
  context?: string
  masked?: boolean
  pinned?: boolean
  discarded?: boolean
}

export type Zone = { id: string; title: string; aliases: string; color: string; sector: number }
export type Placement = { id: string; zoneId?: string; cell?: number; x?: number; y?: number }
export type Media = { id: string; original: Blob; thumbnail?: Blob }
export type Stores = { notes: Note; clips: Clip; zones: Zone; placements: Placement; media: Media }
export type StoreName = keyof Stores

function legacyItems<T>(
  collection: string,
  prefix: string
): Array<[string, T]> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(collection) ?? "[]")
    if (!Array.isArray(ids)) return []
    return ids.flatMap((id) => {
      if (typeof id !== "string") return []
      try {
        const item = JSON.parse(localStorage.getItem(prefix + id) ?? "null")
        return item && typeof item === "object"
          ? [[id, item] as [string, T]]
          : []
      } catch {
        return []
      }
    })
  } catch {
    return []
  }
}

function plainText(html: string) {
  const template = document.createElement("template")
  template.innerHTML = html
  template.content
    .querySelectorAll("script, style")
    .forEach((node) => node.remove())
  template.content
    .querySelectorAll("br, p, div, li, pre, blockquote, h1, h2, h3, h4, h5, h6")
    .forEach((node) => node.after("\n"))
  return (template.content.textContent ?? "").trimEnd()
}

type LegacyStyle = "cool" | "warm" | "earth"
const legacyHighlights: Record<LegacyStyle, NodeHighlight> = { cool: 1, warm: 2, earth: 3 }

function upgradeHighlight(value: NodeHighlight | LegacyStyle | undefined) {
  return typeof value === "string" ? legacyHighlights[value] : value
}

function upgradeRecords<T>(store: IDBObjectStore, convert: (value: T) => object) {
  const request = store.openCursor()
  request.onsuccess = () => {
    const entry = request.result
    if (!entry) return
    entry.update(convert(entry.value))
    entry.continue()
  }
}

let connection: Promise<IDBDatabase> | undefined

function openNotebook() {
  if (connection) return connection
  connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("brrrt-notebook", 3)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error("Close older Brrrt tabs to finish the upgrade."))
    request.onupgradeneeded = (event) => {
      const db = request.result
      const tx = request.transaction!
      if (event.oldVersion < 2) {
        db.createObjectStore("media", { keyPath: "id" })
        db.createObjectStore("zones", { keyPath: "id" })
        db.createObjectStore("placements", { keyPath: "id" }).createIndex("zoneId", "zoneId")
      }
      if (event.oldVersion > 0) {
        type OldNote = Omit<Note, "highlight"> & { highlight?: NodeHighlight | LegacyStyle }
        type OldClip = Omit<Clip, "content" | "highlight"> & { content?: string | Blob; highlight?: NodeHighlight | LegacyStyle; marker?: string }
        upgradeRecords<OldNote>(tx.objectStore("notes"), ({ highlight, ...note }) => ({
          ...note,
          created: note.created ?? note.updated,
          highlight: upgradeHighlight(highlight),
        }))
        const media = tx.objectStore("media")
        upgradeRecords<OldClip>(tx.objectStore("clips"), ({ marker, content, highlight, ...clip }) => {
          const sprite = clip.sprite ?? (marker === "card" || marker === "pilot" ? "alternate"
            : marker === "key" || marker === "robot" ? "compact" : undefined)
          const appearance = { sprite, highlight: upgradeHighlight(highlight) }
          if (content instanceof Blob) {
            media.add({ id: clip.id, original: content } satisfies Media)
            return { ...clip, ...appearance }
          }
          return { ...clip, ...appearance, content }
        })

        const placements = tx.objectStore("placements")
        const legacyTrack = placements.get("task-track")
        legacyTrack.onsuccess = () => {
          if (!legacyTrack.result) return
          const atlasTrack = placements.get("task-track:airfield")
          atlasTrack.onsuccess = () => {
            if (!atlasTrack.result) placements.put({ ...legacyTrack.result, id: "task-track:airfield" })
            placements.delete("task-track")
          }
        }
        return
      }
      const notes = request.result.createObjectStore("notes", { keyPath: "id" })
      const clips = request.result.createObjectStore("clips", { keyPath: "id" })
      const now = Date.now()

      legacyItems<{ title?: string; html?: string }>("notes", "note-").forEach(
        ([id, note], index) => {
          const title = typeof note.title === "string" ? note.title : ""
          const body = typeof note.html === "string" ? plainText(note.html) : ""
          if (title || body)
            notes.put({ id, title, body, updated: now + index, created: now + index } satisfies Note)
        }
      )
      legacyItems<{ title?: string; value?: string; asLink?: boolean }>("clips", "clip-").forEach(
        ([id, clip], index) => {
          if (typeof clip.value !== "string") return
          const title = typeof clip.title === "string" ? clip.title : ""
          clips.put({
            id,
            title,
            kind: "text",
            content: clip.value,
            action: clip.asLink ? "open" : "copy",
            created: now + index
          } satisfies Clip)
        }
      )
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
  }).catch((error) => {
    connection = undefined
    throw error
  })
  return connection
}

export async function readItems<K extends StoreName>(
  store: K
): Promise<Stores[K][]> {
  const db = await openNotebook()
  const tx = db.transaction(store)
  const items = tx.objectStore(store).getAll()
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(items.result as Stores[K][])
    tx.onabort = () => reject(tx.error)
  })
}

async function transact(stores: StoreName[], operation: (tx: IDBTransaction) => void) {
  const db = await openNotebook()
  const tx = db.transaction(stores, "readwrite")
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    try { operation(tx) } catch (error) { tx.abort(); reject(error) }
  })
}

export function addItems<K extends StoreName>(store: K, items: Stores[K][]) {
  return transact([store], (tx) => items.forEach((item) => tx.objectStore(store).add(item)))
}

export function updateItem<K extends StoreName>(
  store: K,
  id: string,
  changes: Partial<Omit<Stores[K], "id">>
) {
  return transact([store], (tx) => {
    const target = tx.objectStore(store)
    const request = target.get(id)
    request.onsuccess = () => {
      if (request.result) target.put({ ...request.result, ...changes })
    }
  })
}

export function setItemsDiscarded(items: { type: "notes" | "clips"; id: string }[], discarded: boolean) {
  return transact([...new Set(items.map(({ type }) => type))], (tx) => {
    for (const { type, id } of items) {
      const store = tx.objectStore(type)
      const request = store.get(id)
      request.onsuccess = () => {
        if (request.result) store.put({ ...request.result, discarded })
      }
    }
  })
}

export async function readMedia(id: string): Promise<Media | undefined> {
  const db = await openNotebook()
  const request = db.transaction("media").objectStore("media").get(id)
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function addClips(items: { clip: Clip; media?: Media; position: Placement }[]) {
  return transact(["clips", "media", "placements"], (tx) => {
    for (const { clip, media, position } of items) {
      tx.objectStore("clips").add(clip)
      if (media) tx.objectStore("media").add(media)
      tx.objectStore("placements").add(position)
    }
  })
}

export function savePositions(positions: Placement[]) {
  return transact(["placements"], (tx) => {
    const store = tx.objectStore("placements")
    for (const position of positions) store.put(position)
  })
}

type NoteContent = Pick<Note, "id" | "body" | "html" | "updated">
export const noteDraftPrefix = "brrrt-note-draft:"

export function stageNoteContent(note: NoteContent) {
  try {
    localStorage.setItem(noteDraftPrefix + note.id, JSON.stringify(note))
  } catch { /* IndexedDB is still available when local storage is full or disabled. */ }
}

function clearNoteDraft(note: NoteContent) {
  try {
    const key = noteDraftPrefix + note.id
    if (localStorage.getItem(key) === JSON.stringify(note)) localStorage.removeItem(key)
  } catch { /* A committed draft can safely be recovered again. */ }
}

export async function recoverNoteDrafts() {
  const drafts: NoteContent[] = []
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(noteDraftPrefix)) continue
      const draft = JSON.parse(localStorage.getItem(key) ?? "null")
      if (draft && noteDraftPrefix + draft.id === key && typeof draft.body === "string" &&
        typeof draft.html === "string" && Number.isFinite(draft.updated)) drafts.push(draft as NoteContent)
    }
  } catch { /* Recover any valid drafts that were read before storage failed. */ }
  if (!drafts.length) return
  await transact(["notes"], (tx) => {
    const store = tx.objectStore("notes")
    for (const draft of drafts) {
      const request = store.get(draft.id)
      request.onsuccess = () => {
        const current = request.result as Note | undefined
        if (current && !current.discarded && draft.updated > current.updated) store.put({ ...current, ...draft })
      }
    }
  })
  for (const draft of drafts) clearNoteDraft(draft)
}

export async function saveNoteContent(note: Note, media: Media[] = []) {
  const content = { id: note.id, body: note.body, html: note.html, updated: note.updated }
  await transact(["notes", "media"], (tx) => {
    const store = tx.objectStore("notes")
    const request = store.get(note.id)
    request.onsuccess = () => {
      const current = request.result as Note | undefined
      if (!current) store.put(note)
      else if (note.updated >= current.updated) store.put({ ...current, ...content })
      for (const asset of media) tx.objectStore("media").put(asset)
    }
  })
  clearNoteDraft(content)
}

export function ensurePositions(items: Placement[]) {
  return transact(["placements"], (tx) => {
    const store = tx.objectStore("placements")
    for (const item of items) {
      const request = store.get(item.id)
      request.onsuccess = () => { if (!request.result) store.add(item) }
    }
  })
}

export function addNoteAt(note: Note, position: Placement) {
  return transact(["notes", "placements"], (tx) => {
    tx.objectStore("notes").add(note)
    tx.objectStore("placements").add(position)
  })
}
