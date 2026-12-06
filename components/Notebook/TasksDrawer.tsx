import { useLayoutEffect, useRef, useState } from "react"
import { Check, Crosshair, ListTodo, Plus, Trash2, X } from "lucide-react"
import type { Note } from "@/db/notebook"
import { noteTitle } from "./items"
import { moveListFocus } from "./keyboard"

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

export function TasksDrawer({ ready, open, focus, tasks, taskNumber, activeTask, highlightedTask, onPreview, onClose, onSelect, onLocate, onCancelEdit, onTask, onTaskEdit, onToggle, onDiscard }: {
  ready: boolean
  open: boolean
  focus: number
  tasks: Note[]
  taskNumber: (task: Note) => number | undefined
  activeTask?: string
  highlightedTask?: string
  onPreview: (id?: string) => void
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
  return <section className="drawer tasks-drawer" aria-label="To-dos drawer">
    <header className="drawer-heading">
      <h2><ListTodo size={16} aria-hidden="true" /> To-dos <small>{remaining} open</small></h2>
      <button type="button" className="icon-btn" aria-label="Close to-dos" onClick={onClose}><X size={15} /></button>
    </header>
    <div className="tasks-drawer-body">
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
      <ol className="task-list" ref={list} onKeyDown={(event) => moveListFocus(event, ".task-title")}>{tasks.map((item) => <li key={item.id} className={`${item.done ? "done" : ""} ${activeTask === item.id ? "task-active" : ""} ${highlightedTask === item.id ? "task-highlighted" : ""}`}
        onPointerEnter={() => onPreview(item.id)} onPointerLeave={() => onPreview()}
        onFocus={() => onPreview(item.id)} onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onPreview()
        }}>
        <span className="task-list-number" aria-hidden="true">{taskNumber(item)}</span>
        <button type="button" className="task-check" aria-pressed={!!item.done} aria-label={`Mark ${noteTitle(item)} ${item.done ? "open" : "done"}`} onClick={() => onToggle(item)}>{item.done && <Check size={14} />}</button>
        {activeTask === item.id ? <TaskTitle key={item.id} task={item} onSave={onTaskEdit} onClose={() => {
          onCancelEdit()
          requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(`[data-task-id="${CSS.escape(item.id)}"]`)?.focus())
        }} /> : <>
          <button type="button" className="task-title" data-task-id={item.id} title="Edit to-do"
            onClick={() => onSelect(item.id)} onKeyDown={(event) => {
              if (event.key === "F2") { event.preventDefault(); onSelect(item.id) }
            }}>{item.title || item.body}</button>
          <button type="button" className="icon-btn task-locate" aria-label={`Locate ${noteTitle(item)} on map`}
            title="Locate on map" onClick={() => onLocate(item)}><Crosshair size={15} /></button>
          <button type="button" className="icon-btn" aria-label={`Discard ${noteTitle(item)}`} title="Discard to-do" onClick={() => onDiscard(item)}><Trash2 size={14} /></button>
        </>}
      </li>)}</ol>
    </div>
  </section>
}
