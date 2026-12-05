import { useLayoutEffect, useRef, useState, type ClipboardEvent } from "react"
import { Bold, Check, ChevronLeft, ChevronRight, Crosshair, Home, Italic, List, ListOrdered, ListTodo, Maximize2, Minimize2, Plus, Redo2, Undo2, X } from "lucide-react"
import { readMedia, type Media, type Note } from "@/db/notebook"
import { webLink } from "./media"
import { itemTitle } from "./items"
import type { Atlas } from "./atlases"
import { noteBuilding, Piece, spriteChoices, spriteStyle } from "./Pieces"
import { pieceTransfer } from "./AtlasMap"
import { moveListFocus } from "./keyboard"

const titleOf = (value: Note) => itemTitle({ type: "notes", value })
const allowed = new Set(["P", "DIV", "BR", "B", "STRONG", "I", "EM", "U", "S", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "A", "IMG"])

const maxImageWidth = 4096
const urlPattern = /https?:\/\/[^\s<>"']+/gi

function splitUrl(text: string) {
  let link = text.replace(/[.,!?;:]+$/, "")
  while (link.endsWith(")") && link.split(")").length > link.split("(").length) link = link.slice(0, -1)
  return [link, text.slice(link.length)] as const
}

function createLink(text: string) {
  const url = webLink(text)
  if (!url) return
  const link = document.createElement("a")
  link.href = url.href
  link.target = "_blank"
  link.rel = "noopener noreferrer"
  link.textContent = text
  return link
}

function linkifyPaste(html: string, text: string) {
  const template = document.createElement("template")
  if (html) template.innerHTML = html
  else template.content.textContent = text
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  let changed = false
  for (const node of nodes) {
    if (node.parentElement?.closest("a, pre, code")) continue
    const replacement = document.createDocumentFragment()
    let offset = 0
    for (const match of node.data.matchAll(urlPattern)) {
      const [address, suffix] = splitUrl(match[0])
      const link = createLink(address)
      if (!link) continue
      replacement.append(node.data.slice(offset, match.index), link, suffix)
      offset = match.index! + match[0].length
    }
    if (offset) {
      replacement.append(node.data.slice(offset))
      node.replaceWith(replacement)
      changed = true
    }
  }
  return changed ? template.innerHTML : html
}

function cleanHtml(html: string, localAssets: boolean) {
  const template = document.createElement("template")
  template.innerHTML = html
  for (const node of Array.from(template.content.querySelectorAll("*"))) {
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "SVG", "MATH"].includes(node.tagName)) {
      node.remove()
      continue
    }
    if (!allowed.has(node.tagName)) {
      node.replaceWith(...node.childNodes)
      continue
    }
    const asset = node.getAttribute("data-asset")
    const href = node.getAttribute("href")
    const alt = node.getAttribute("alt")
    const width = Number(node.getAttribute("width"))
    for (const attribute of Array.from(node.attributes)) node.removeAttribute(attribute.name)
    if (node.tagName === "IMG") {
      if (!localAssets || !asset) node.remove()
      else {
        node.setAttribute("data-asset", asset)
        node.setAttribute("alt", alt || "Pasted image")
        if (Number.isInteger(width) && width > 0 && width <= maxImageWidth) node.setAttribute("width", String(width))
      }
    }
    if (node.tagName === "A") {
      const url = href && webLink(href)
      if (url) { node.setAttribute("href", url.href); node.setAttribute("target", "_blank"); node.setAttribute("rel", "noopener noreferrer") }
    }
  }
  return template.innerHTML
}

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

function RichNote({ note, focus, onEdit }: {
  note: Note
  focus: number
  onEdit: (id: string, body: string, html: string, media?: Media[]) => void
}) {
  const editor = useRef<HTMLDivElement>(null)
  const resizeHandle = useRef<HTMLButtonElement>(null)
  const imageDrag = useRef<{ pointerId: number; x: number; width: number; original: string | null }>()
  const urls = useRef(new Map<string, string>())
  const rendered = useRef<Pick<Note, "body" | "html">>()
  const inserting = useRef(false)
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement>()

  useLayoutEffect(() => {
    const field = editor.current
    const handle = resizeHandle.current
    if (!selectedImage || !field || !handle) return

    function positionHandle() {
      if (!field || !handle || !selectedImage) return
      const viewport = field.getBoundingClientRect()
      const image = selectedImage.getBoundingClientRect()
      const right = Math.min(image.right - viewport.left, field.clientWidth - 8)
      const bottom = Math.min(image.bottom - viewport.top, field.clientHeight - 8)
      handle.style.left = `${Math.max(8, right)}px`
      handle.style.top = `${Math.max(8, bottom)}px`
      handle.style.visibility = image.bottom > viewport.top && image.top < viewport.bottom ? "visible" : "hidden"
    }

    selectedImage.setAttribute("data-resize-selected", "")
    const observer = new ResizeObserver(positionHandle)
    observer.observe(selectedImage)
    observer.observe(field)
    field.addEventListener("scroll", positionHandle, { passive: true })
    positionHandle()
    return () => {
      selectedImage.removeAttribute("data-resize-selected")
      observer.disconnect()
      field.removeEventListener("scroll", positionHandle)
    }
  }, [selectedImage])

  useLayoutEffect(() => {
    const node = editor.current
    if (!node || (rendered.current?.body === note.body && rendered.current.html === note.html)) return
    rendered.current = { body: note.body, html: note.html }
    setSelectedImage(undefined)
    if (note.html !== undefined) node.innerHTML = cleanHtml(note.html, true)
    else node.textContent = note.body

    for (const img of node.querySelectorAll<HTMLImageElement>("img[data-asset]")) {
      const id = img.dataset.asset!
      const existing = urls.current.get(id)
      if (existing) img.src = existing
      else void readMedia(id).then((media) => {
        if (!media || !node.contains(img) || !node.isConnected) return
        const url = urls.current.get(id) ?? URL.createObjectURL(media.original)
        urls.current.set(id, url)
        img.src = url
      }).catch(() => {})
    }
  }, [note.body, note.html])

  useLayoutEffect(() => {
    const assets = urls.current
    return () => {
      for (const url of assets.values()) URL.revokeObjectURL(url)
      assets.clear()
    }
  }, [])

  useLayoutEffect(() => {
    if (focus) editor.current?.focus()
  }, [focus])

  function save(media?: Media[]) {
    const node = editor.current
    if (!node) return
    const html = cleanHtml(node.innerHTML, true)
    const body = node.innerText
    if (html === rendered.current?.html && body === rendered.current.body && !media?.length) return
    rendered.current = { body, html }
    onEdit(note.id, body, html, media)
  }

  function resizeImage(width: number) {
    const field = editor.current
    if (!selectedImage || !field?.contains(selectedImage)) return
    const padding = getComputedStyle(field)
    const available = field.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight)
    const maximum = Math.max(1, Math.min(maxImageWidth, Math.floor(available)))
    selectedImage.width = Math.min(maximum, Math.max(16, Math.round(width)))
  }

  function linkBeforeCaret(separator = "") {
    const selection = window.getSelection()
    const node = selection?.anchorNode
    if (!selection?.isCollapsed || !(node instanceof Text) ||
      !editor.current?.contains(node) || node.parentElement?.closest("a, pre, code")) return
    const end = selection.anchorOffset
    const prefix = node.data.slice(0, end - separator.length)
    const match = /(?:^|\s)(https?:\/\/[^\s<>"']+)$/i.exec(prefix)
    if (!match) return
    const [address, suffix] = splitUrl(match[1])
    const link = createLink(address)
    if (!link) return
    const range = document.createRange()
    range.setStart(node, prefix.length - match[1].length)
    range.setEnd(node, end)
    selection.removeAllRanges()
    selection.addRange(range)
    const fragment = document.createElement("div")
    fragment.append(link, suffix, separator ? "\u00a0" : "")
    inserting.current = true
    try { document.execCommand("insertHTML", false, fragment.innerHTML) }
    finally { inserting.current = false }
  }

  function paste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"))
    if (files.length) {
      const assets = files.map((original): Media => ({ id: crypto.randomUUID(), original }))
      const container = document.createElement("div")
      for (const asset of assets) {
        const image = document.createElement("img")
        const url = URL.createObjectURL(asset.original)
        urls.current.set(asset.id, url)
        image.src = url
        image.dataset.asset = asset.id
        image.alt = "Pasted image"
        container.append(image)
      }
      // insertHTML keeps the insertion in Chromium's native undo history.
      inserting.current = true
      try { document.execCommand("insertHTML", false, container.innerHTML) }
      finally { inserting.current = false }
      save(assets)
      return
    }
    const html = event.clipboardData.getData("text/html")
    const text = event.clipboardData.getData("text/plain")
    const safeHtml = linkifyPaste(html && cleanHtml(html, false), text)
    if (safeHtml.trim()) document.execCommand("insertHTML", false, safeHtml)
    else document.execCommand("insertText", false, text)
    save()
  }

  return <>
    <div className="format-tools" aria-label="Note formatting">
      {([[Bold, "Bold", "bold"], [Italic, "Italic", "italic"], [List, "Bulleted list", "insertUnorderedList"], [ListOrdered, "Numbered list", "insertOrderedList"], [Undo2, "Undo", "undo"], [Redo2, "Redo", "redo"]] as const).map(([Icon, name, command]) =>
        <button key={command} type="button" className="icon-btn" title={name} aria-label={name} onMouseDown={(event) => event.preventDefault()} onClick={() => {
          editor.current?.focus()
          document.execCommand(command)
          save()
        }}><Icon size={16} /></button>
      )}
    </div>
    <div className="rich-note-frame">
      <div ref={editor} className="rich-note" contentEditable role="textbox" aria-multiline="true" aria-label="Field note"
        data-placeholder="Write something down…" onPaste={paste}
        onClick={(event) => {
          const target = event.target
          setSelectedImage(target instanceof HTMLImageElement && target.hasAttribute("data-asset") ? target : undefined)
          const link = target instanceof Element ? target.closest("a[href]") : undefined
          const url = link && webLink(link.getAttribute("href") ?? "")
          if (url) {
            event.preventDefault()
            window.open(url.href, "_blank", "noopener,noreferrer")
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey) linkBeforeCaret()
        }}
        onInput={(event) => {
          if (inserting.current) return
          if (selectedImage && !event.currentTarget.contains(selectedImage)) setSelectedImage(undefined)
          const input = event.nativeEvent as InputEvent
          if (!input.isComposing && input.inputType === "insertText" && input.data === " ") linkBeforeCaret(input.data)
          save()
        }}
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => event.preventDefault()} />
      {selectedImage && <button ref={resizeHandle} type="button" className="image-resize-handle"
        aria-label="Resize image" title="Drag to resize image"
        onPointerDown={(event) => {
          if (event.button !== 0 || imageDrag.current) return
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          imageDrag.current = {
            pointerId: event.pointerId, x: event.clientX,
            width: selectedImage.getBoundingClientRect().width, original: selectedImage.getAttribute("width"),
          }
        }}
        onPointerMove={(event) => {
          const drag = imageDrag.current
          if (drag?.pointerId === event.pointerId && event.clientX !== drag.x) resizeImage(drag.width + event.clientX - drag.x)
        }}
        onPointerUp={(event) => {
          if (imageDrag.current?.pointerId !== event.pointerId) return
          const { original, x, width } = imageDrag.current
          imageDrag.current = undefined
          if (event.clientX === x) {
            if (original === null) selectedImage.removeAttribute("width")
            else selectedImage.setAttribute("width", original)
          } else resizeImage(width + event.clientX - x)
          save()
        }}
        onLostPointerCapture={(event) => {
          const drag = imageDrag.current
          if (drag?.pointerId !== event.pointerId) return
          imageDrag.current = undefined
          if (drag.original === null) selectedImage.removeAttribute("width")
          else selectedImage.setAttribute("width", drag.original)
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
          event.preventDefault()
          const step = event.key === "ArrowRight" ? 16 : -16
          resizeImage(selectedImage.getBoundingClientRect().width + (event.shiftKey ? step * 4 : step))
          save()
        }} />}
    </div>
  </>
}

function TaskTitle({ task, onSave, onClose }: {
  onClose: () => void
  task: Note
  onSave: (task: Note, text: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<string>()
  const text = draft ?? (task.title || task.body)
  const [saving, setSaving] = useState(false)
  const title = text.trim()
  const changed = title !== (task.title || task.body)
  return <form className="task-edit" onSubmit={(event) => {
    event.preventDefault()
    if (!title || !changed || saving) return
    setSaving(true)
    void onSave(task, title).then((saved) => {
      if (saved) onClose()
      else setSaving(false)
    })
  }}>
    <textarea autoFocus aria-label="To-do title" placeholder="Remember to…" value={text} rows={2}
      onFocus={(event) => event.currentTarget.setSelectionRange(text.length, text.length)}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
        event.preventDefault()
        event.currentTarget.form?.requestSubmit()
      }} />
    <div className="editor-actions">
      <button type="button" className="button" onClick={onClose}>Cancel</button>
      <button type="submit" className="button primary" disabled={!title || !changed || saving}
        aria-label="Save to-do">Save</button>
    </div>
  </form>
}

export function Dock({ atlas, ready, notes, note, focus, onSelect, onNew, onEdit, onRename, onDiscard, onLocate, onStyle, onClose, expanded, onToggleExpanded }: {
  atlas: Atlas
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
  onStyle: (note: Note, building: Note["building"]) => void
  expanded: boolean
  onToggleExpanded: () => void
  onClose: () => void
}) {
  const [styleOpen, setStyleOpen] = useState(false)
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
        <button type="button" className="icon-btn notes-expand" aria-label="Expand notes" aria-pressed={expanded}
          title={expanded ? "Restore notes width" : "Expand notes"} onClick={onToggleExpanded}>
          {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
        </button>
        <button type="button" className="icon-btn" aria-label="Close notes" onClick={onClose}><X size={16} /></button>
      </div>
    </header>
      <div className="note-tab-bar">
        <div className="note-tab-group" ref={tabGroup}>
          {overflow && <button type="button" className="note-scroll" aria-label="Scroll note tabs left" onClick={() => scrollTabs(-1)}><ChevronLeft size={14} /></button>}
          <div className="note-tabs" ref={tabs} aria-label="Open notes" onKeyDown={(event) =>
            moveListFocus(event, ".note-tab button:first-child", true)?.click()}>
            <div className="note-tab-row" ref={tabRow}>
              {[...notes].reverse().map((item) => <div key={item.id} className={`note-tab ${item.id === note?.id ? "active" : ""}`}
                onAuxClick={(event) => { if (event.button === 1) { event.preventDefault(); onDiscard(item) } }}
                onMouseDown={(event) => { if (event.button === 1) event.preventDefault() }}>
                <button type="button" aria-pressed={item.id === note?.id} onClick={() => onSelect(item.id)}>{titleOf(item)}</button>
                <button type="button" aria-label={`Discard ${titleOf(item)}`} onClick={() => onDiscard(item)}><X size={13} /></button>
              </div>)}
            </div>
          </div>
          {overflow && <button type="button" className="note-scroll" aria-label="Scroll note tabs right" onClick={() => scrollTabs(1)}><ChevronRight size={14} /></button>}
        </div>
        <button type="button" className="icon-btn" aria-label="New note" disabled={!ready} onClick={onNew}><Plus size={18} /></button>
      </div>
      {note ? <>
        <div className="note-editor">
          <NoteTitle key={`title:${note.id}`} note={note} onRename={onRename} />
          <RichNote key={note.id} note={note} focus={focus} onEdit={onEdit} />
        </div>
        {styleOpen && <div className="house-picker" aria-label="Building style">
          {spriteChoices.map((style) => {
            const building = noteBuilding(style)
            const { title } = atlas.sprites.note[style]
            return <button key={style} type="button" title={title} aria-label={`Use ${title}`}
              aria-pressed={spriteStyle({ type: "notes", value: note }) === style}
              onClick={() => { onStyle(note, building); setStyleOpen(false) }} draggable onDragStart={(event) => {
                event.dataTransfer.setData(pieceTransfer, `notes:${note.id}`)
                event.dataTransfer.effectAllowed = "move"
                onStyle(note, building)
              }}><Piece atlas={atlas} item={{ type: "notes", value: { ...note, building } }} /></button>
          })}
        </div>}
        <footer className="note-tools">
          <button type="button" className="button" aria-expanded={styleOpen} onClick={() => setStyleOpen(!styleOpen)}><Home size={15} /> Building style</button>
          <button type="button" className="icon-btn" aria-label="Locate note on map" title="Locate note on map" onClick={() => onLocate(note)}><Crosshair size={16} /></button>
        </footer>
      </> : <p className="drawer-empty">Add a note to build its first house.</p>}
  </section>
}

export function TaskLane({ ready, open, focus, tasks, activeTask, onClose, onSelect, onLocate, onCancelEdit, onTask, onTaskEdit, onToggle, onDiscard }: {
  ready: boolean
  open: boolean
  focus: number
  tasks: Note[]
  activeTask?: string
  onClose: () => void
  onSelect: (id: string) => void
  onLocate: (task: Note) => void
  onCancelEdit: () => void
  onTask: (text: string) => Promise<boolean>
  onTaskEdit: (task: Note, text: string) => Promise<boolean>
  onToggle: (task: Note) => void
  onDiscard: (task: Note) => void
}) {
  const [task, setTask] = useState("")
  const [adding, setAdding] = useState(false)
  const compose = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    if (open && focus) compose.current?.focus()
  }, [focus])

  const remaining = tasks.filter((item) => !item.done).length
  if (!open) return null
  return <section className="drawer task-lane" aria-label="To-do lane">
    <header className="drawer-heading">
      <h2><ListTodo size={16} aria-hidden="true" /> To-dos <small>{remaining} open</small></h2>
      <button type="button" className="icon-btn" aria-label="Close to-dos" onClick={onClose}><X size={15} /></button>
    </header>
    <div className="task-lane-body">
      <form className="task-compose" onSubmit={(event) => {
        event.preventDefault()
        if (!task.trim() || adding) return
        setAdding(true)
        void onTask(task.trim()).then((saved) => {
          if (saved) setTask("")
          setAdding(false)
        })
      }}>
        <input ref={compose} aria-label="New task" placeholder="Remember to…" value={task} disabled={!ready} onChange={(event) => setTask(event.target.value)} />
        <button type="submit" className="icon-btn" aria-label="Add task" disabled={!ready || !task.trim() || adding}><Plus size={18} /></button>
      </form>
      <ol className="task-list" ref={list} onKeyDown={(event) => moveListFocus(event, ".task-title")}>{tasks.map((item, index) => <li key={item.id} className={`${item.done ? "done" : ""} ${activeTask === item.id ? "task-active" : ""}`}>
        <span className="task-lane-number" aria-hidden="true">{index + 1}</span>
        <button type="button" className="task-check" aria-pressed={!!item.done} aria-label={`Mark ${titleOf(item)} ${item.done ? "open" : "done"}`} onClick={() => onToggle(item)}>{item.done && <Check size={14} />}</button>
        {activeTask === item.id ? <TaskTitle key={item.id} task={item} onSave={onTaskEdit} onClose={() => {
          onCancelEdit()
          requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(`[data-task-id="${CSS.escape(item.id)}"]`)?.focus())
        }} /> : <>
          <button type="button" className="task-title" data-task-id={item.id} title="Edit to-do"
            onClick={() => onSelect(item.id)} onKeyDown={(event) => {
              if (event.key === "F2") { event.preventDefault(); onSelect(item.id) }
            }}>{item.title || item.body}</button>
          <button type="button" className="icon-btn task-locate" aria-label={`Locate ${titleOf(item)} on map`}
            title="Locate on map" onClick={() => onLocate(item)}><Crosshair size={15} /></button>
          <button type="button" className="icon-btn" aria-label={`Discard ${titleOf(item)}`} onClick={() => onDiscard(item)}><X size={14} /></button>
        </>}
      </li>)}</ol>
    </div>
  </section>
}
