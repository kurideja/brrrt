import { useState } from "react"
import { ArrowLeft, Copy, Crosshair, Download, ExternalLink, Trash2 } from "lucide-react"
import type { Clip } from "@/db/notebook"
import { isSensitiveText } from "./media"
import { actionLabel, MediaView, type Item } from "./items"
import { submitOnShortcut } from "./keyboard"

export function ClipDetails({ item, onUpdate, onAction, onLocate, onDownload, onDiscard, onClose }: {
  item: Extract<Item, { type: "clips" }>
  onUpdate: (changes: Partial<Clip>) => Promise<boolean>
  onAction: () => void
  onLocate: () => void
  onDownload: (clip: Clip) => void
  onDiscard: () => void
  onClose: () => void
}) {
  const clip = item.value
  const [labelDraft, setLabelDraft] = useState<string>()
  const [contentDraft, setContentDraft] = useState<string>()
  const label = labelDraft ?? clip.title
  const content = contentDraft ?? clip.content ?? ""
  const [saving, setSaving] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const editableText = clip.kind === "text" && (!clip.masked || revealed)
  const contentChanged = editableText && content !== (clip.content ?? "")
  const dirty = contentChanged || label.trim() !== clip.title
  const action = actionLabel(item)
  const ActionIcon = action === "Open link" ? ExternalLink : Copy

  return <section className="map-menu item-menu" aria-label="Edit clipboard item">
    <header className="clip-editor-header">
      <button className="icon-btn" type="button" aria-label="Close item details" title="Back to clips (Esc)" onClick={onClose}><ArrowLeft size={17} /></button>
      <h3>Edit clip</h3>
    </header>
    <form className="inline-edit clip-detail-edit" onKeyDown={submitOnShortcut} onSubmit={(event) => {
      event.preventDefault()
      if (saving || !dirty) return
      setSaving(true)
      const changes: Partial<Clip> = { title: label.trim() }
      if (contentChanged) {
        changes.content = content
        if (isSensitiveText(content)) changes.masked = true
      }
      void onUpdate(changes).then((saved) => {
        setSaving(false)
        if (saved) {
          setLabelDraft((current) => current === labelDraft ? undefined : current)
          setContentDraft((current) => current === contentDraft ? undefined : current)
        }
      })
    }}>
      <label className="clip-field">Label
        <input autoFocus={!editableText} aria-label="Optional clip label" placeholder="Optional label" maxLength={100}
          value={label} onChange={(event) => setLabelDraft(event.currentTarget.value)} />
      </label>
      {editableText && <label className="clip-field clip-content">Content
        <textarea autoFocus aria-label="Clip text" placeholder="Enter text or a link" spellCheck={false}
          value={content} onChange={(event) => setContentDraft(event.currentTarget.value)} />
      </label>}
      {clip.masked && !revealed
        ? <button type="button" className="button" onClick={() => setRevealed(true)}>Show preview</button>
        : clip.kind !== "text" && <div className="map-clip-preview"><MediaView clip={clip} /></div>}
      <div className="editor-actions">
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button type="submit" className="button primary" aria-keyshortcuts="Control+Enter Meta+Enter"
          title="Save changes (Ctrl/⌘ + Enter)" disabled={saving || !dirty}>{saving ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
    <footer className="menu-links">
      {clip.kind !== "audio" && <button type="button" className="button" disabled={clip.kind === "text" && !clip.content} onClick={onAction}><ActionIcon size={15} /> {action}</button>}
      {clip.kind !== "text" && <button type="button" className="button" onClick={() => onDownload(clip)}><Download size={15} /> Download</button>}
      <button type="button" className="icon-btn" aria-label="Locate on map" title="Locate on map" onClick={onLocate}><Crosshair size={15} /></button>
      <button type="button" className="icon-btn" aria-label="Discard item" title="Discard item" onClick={onDiscard}><Trash2 size={15} /></button>
    </footer>
  </section>
}
