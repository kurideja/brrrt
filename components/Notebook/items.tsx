import { useEffect, useRef, useState } from "react"
import { Clipboard, ExternalLink, FileText, Image, ListTodo, RadioTower, Waves } from "lucide-react"
import { readMedia, type Clip, type Note } from "@/db/notebook"
import { thumbnail, webLink } from "./media"

export type Item = { type: "notes"; value: Note } | { type: "clips"; value: Clip }

export const itemKey = (item: Item) => `${item.type}:${item.value.id}`

export function noteTitle(note: Note) {
  if (note.title.trim()) return note.title.trim()
  if (note.beacon) return "Untitled beacon"
  return note.body.split("\n").find((line) => line.trim())?.trim().slice(0, 90) || "Untitled note"
}

export function itemTitle(item: Item) {
  if (item.type === "notes") return noteTitle(item.value)
  const clip = item.value
  if (clip.title.trim()) return clip.title.trim()
  if (clip.kind === "text") {
    if (clip.masked) return "Hidden text clip"
    return webLink(clip.content ?? "")?.hostname || clip.content?.trim().split("\n")[0]?.slice(0, 65) || "Text clip"
  }
  return clip.kind === "image" ? "Image clip" : "Audio clip"
}

export function actionLabel(item: Item) {
  if (item.type === "notes") return item.value.beacon ? "Highlight items near" : item.value.task ? "View task" : "Open note"
  const clip = item.value
  if (clip.kind === "audio") return "Open audio"
  if (clip.action === "open" && webLink(clip.content ?? "")) return "Open link"
  return clip.kind === "image" ? "Copy image" : "Copy"
}

export function ItemIcon({ item, size = 17 }: { item: Item; size?: number }) {
  const clip = item.type === "clips" ? item.value : undefined
  const Icon = !clip ? ("beacon" in item.value && item.value.beacon ? RadioTower : "task" in item.value && item.value.task ? ListTodo : FileText)
    : clip.kind === "image" ? Image : clip.kind === "audio" ? Waves : actionLabel(item) === "Open link" ? ExternalLink : Clipboard
  return <Icon size={size} aria-hidden="true" />
}

// Wait for a visible preview before reading the original blob from IndexedDB.
const previews = new WeakMap<Element, () => void>()
const previewObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) previews.get(entry.target)?.()
  }
})

export function MediaView({ clip, preview }: { clip: Clip; preview?: boolean }) {
  const placeholder = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(!preview)
  useEffect(() => {
    const node = placeholder.current
    if (visible || !node) return
    previews.set(node, () => setVisible(true))
    previewObserver.observe(node)
    return () => {
      previewObserver.unobserve(node)
      previews.delete(node)
    }
  }, [visible])
  const [url, setUrl] = useState("")
  useEffect(() => {
    if (!visible) return
    let active = true
    let objectUrl = ""
    void (async () => {
      const media = await readMedia(clip.id)
      if (!media || !active) return
      const blob = preview ? media.thumbnail ?? await thumbnail(media.original) : media.original
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setUrl(objectUrl)
    })().catch(() => {})
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [clip.id, preview, visible])
  if (!visible) return <span ref={placeholder}><Image size={16} aria-hidden="true" /></span>
  if (!url) return preview ? <Image size={16} aria-hidden="true" /> : <p className="muted">Loading media…</p>
  return clip.kind === "audio"
    ? <audio controls preload="metadata" src={url} />
    : <img src={url} alt={preview ? "" : clip.title || "Saved image"} loading={preview ? "lazy" : undefined} draggable={preview ? false : undefined} />
}
