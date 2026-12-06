import { useLayoutEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Crosshair, Home, Maximize2, Minimize2, Plus, X } from "lucide-react"
import { type Media, type Note } from "@/db/notebook"
import { RichNote } from "./RichNote"
import { noteTitle } from "./items"
import { moveListFocus } from "./keyboard"

function NoteTitle({ note, onRename }: {
  note: Note
  onRename: (id: string, title: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<string>()
  const value = draft ?? note.title

  return <input className="note-title-input" aria-label="Note title" placeholder="Note title" value={value}
    onChange={(event) => setDraft(event.currentTarget.value)}
    onKeyDown={(event) => {
      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
        event.preventDefault()
        event.currentTarget.blur()
      }
    }}
    onBlur={() => {
      const title = value.trim()
      if (title === note.title) { setDraft(undefined); return }
      void onRename(note.id, title).then((saved) => {
        if (saved) setDraft((current) => current === value ? undefined : current)
      })
    }} />
}

export function NotesDrawer({ ready, notes, note, focus, onSelect, onNew, onEdit, onRename, onDiscard, onLocate, onClose, expanded, onToggleExpanded }: {
  ready: boolean
  notes: Note[]
  note?: Note
  focus: number
  onSelect: (id: string) => void
  onNew: () => void
  onRename: (id: string, title: string) => Promise<boolean>
  onEdit: (id: string, body: string, html: string, media?: Media[]) => void
  onDiscard: (note: Note) => void
  onLocate: (note: Note) => void
  expanded: boolean
  onToggleExpanded: () => void
  onClose: () => void
}) {
  const tabs = useRef<HTMLDivElement>(null)
  const tabGroup = useRef<HTMLDivElement>(null)
  const tabRow = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  useLayoutEffect(() => {
    const group = tabGroup.current
    const row = tabRow.current
    if (!group || !row) return
    const measure = () => setOverflow(row.offsetWidth > group.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(group)
    observer.observe(row)
    return () => observer.disconnect()
  }, [])

  function scrollTabs(direction: number) {
    const rail = tabs.current
    if (rail) rail.scrollBy({ left: direction * rail.clientWidth })
  }
  useLayoutEffect(() => {
    const rail = tabs.current
    const active = rail?.querySelector<HTMLElement>(".note-tab.active")
    if (!rail || !active) return
    const frame = rail.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.left < frame.left) rail.scrollLeft -= frame.left - item.left
    if (item.right > frame.right) rail.scrollLeft += item.right - frame.right
  }, [note?.id, note?.title, overflow])
  return <section className="drawer notes-drawer" aria-label="Notes drawer">
    <header className="drawer-heading">
      <h2><Home size={16} /> Notes</h2>
      <div className="notes-heading-actions">
        {note && <button type="button" className="icon-btn" aria-label="Locate note on map" title="Locate note on map" onClick={() => onLocate(note)}>
          <Crosshair size={16} aria-hidden="true" />
        </button>}
        <button type="button" className="icon-btn notes-expand" aria-label="Expand notes" aria-pressed={expanded}
          title={expanded ? "Restore notes width" : "Expand notes"} onClick={onToggleExpanded}>
          {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
        </button>
        <button type="button" className="icon-btn" aria-label="Close notes" onClick={onClose}><X size={16} /></button>
      </div>
    </header>
      <div className="note-tab-bar" onDoubleClick={(event) => {
        if (ready && event.target === event.currentTarget) onNew()
      }}>
        <div className="note-tab-group" ref={tabGroup}>
          {overflow && <button type="button" className="note-scroll" aria-label="Scroll note tabs left" onClick={() => scrollTabs(-1)}><ChevronLeft size={14} /></button>}
          <div className="note-tabs" ref={tabs} aria-label="Open notes" onKeyDown={(event) =>
            moveListFocus(event, ".note-tab button:first-child", true)?.click()}>
            <div className="note-tab-row" ref={tabRow}>
              {notes.map((item) => <div key={item.id} className={`note-tab ${item.id === note?.id ? "active" : ""}`}
                onAuxClick={(event) => { if (event.button === 1) { event.preventDefault(); onDiscard(item) } }}
                onMouseDown={(event) => { if (event.button === 1) event.preventDefault() }}>
                <button type="button" aria-pressed={item.id === note?.id} onClick={() => onSelect(item.id)}>{noteTitle(item)}</button>
                <button type="button" aria-label={`Discard ${noteTitle(item)}`} onClick={() => onDiscard(item)}><X size={13} /></button>
              </div>)}
            </div>
          </div>
          {overflow && <button type="button" className="note-scroll" aria-label="Scroll note tabs right" onClick={() => scrollTabs(1)}><ChevronRight size={14} /></button>}
        </div>
        <button type="button" className="icon-btn" aria-label="New note" title="New note" disabled={!ready} onClick={onNew}><Plus size={18} /></button>
      </div>
      {note ?
        <div className="note-editor">
          <NoteTitle key={`title:${note.id}`} note={note} onRename={onRename} />
          <RichNote key={note.id} note={note} focus={focus} onEdit={onEdit} />
        </div> : <p className="drawer-empty">Add a note to start writing.</p>}
  </section>
}
