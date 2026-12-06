import { useLayoutEffect, useRef } from "react"
import { Editor, ResizableNodeView, type JSONContent } from "@tiptap/core"
import { Image } from "@tiptap/extension-image"
import { closeHistory } from "@tiptap/pm/history"
import { StarterKit } from "@tiptap/starter-kit"
import { Bold, ImagePlus, Italic, List, ListOrdered, Redo2, Undo2 } from "lucide-react"
import { readMedia, type Media, type Note } from "@/db/notebook"
import { webLink } from "./media"

const noteTags = new Set("P DIV BR B STRONG I EM U S STRIKE DEL UL OL LI BLOCKQUOTE PRE CODE A IMG H1 H2 H3 H4 H5 H6 HR".split(" "))
const blockedTags = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH"])
const maxImageWidth = 4096
const localAssetId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

function cleanHtml(html: string, allowAsset: (id: string) => boolean, allowUnmarkedImages = false) {
  const template = document.createElement("template")
  template.innerHTML = html
  for (const element of template.content.querySelectorAll("*")) {
    if (blockedTags.has(element.tagName)) {
      element.remove()
      continue
    }
    if (!noteTags.has(element.tagName)) {
      element.replaceWith(...element.childNodes)
      continue
    }
    const asset = element.getAttribute("data-asset")
    const source = element.getAttribute("src")
    const noteImage = element.hasAttribute("data-note-image")
    const alt = element.getAttribute("alt")
    const width = Number(element.getAttribute("width"))
    const start = Number(element.getAttribute("start"))
    const href = element.getAttribute("href")
    for (const attribute of Array.from(element.attributes)) element.removeAttribute(attribute.name)
    if (element.tagName === "IMG") {
      const url = source && (noteImage || allowUnmarkedImages) ? webLink(source) : undefined
      if (asset && allowAsset(asset)) element.setAttribute("data-asset", asset)
      else if (url) {
        element.setAttribute("src", url.href)
        element.setAttribute("data-note-image", "")
      }
      else {
        element.remove()
        continue
      }
      element.setAttribute("alt", alt || "Note image")
      if (Number.isInteger(width) && width > 0 && width <= maxImageWidth) element.setAttribute("width", String(width))
    }
    if (element.tagName === "OL" && Number.isSafeInteger(start) && start > 1) element.setAttribute("start", String(start))
    if (element.tagName === "A" && href) {
      const url = webLink(href)
      if (url) element.setAttribute("href", url.href)
    }
  }
  return template.innerHTML
}

function noteContent(note: Note): string | JSONContent {
  if (note.html !== undefined) return cleanHtml(note.html, () => true, true)
  return {
    type: "doc",
    content: note.body.split(/\r\n?|\n/).map((text) => ({
      type: "paragraph",
      content: text ? [{ type: "text", text }] : [],
    })),
  }
}

function noteImage(loadImage: (id: string) => Promise<string | undefined>) {
  return Image.extend({
    addAttributes() {
      return {
        alt: { default: "Note image" },
        src: {
          default: null,
          renderHTML: ({ src }) => src ? { src, "data-note-image": "" } : {},
        },
        asset: {
          default: null,
          parseHTML: (element) => element.getAttribute("data-asset"),
          renderHTML: ({ asset }) => ({ "data-asset": asset }),
        },
        width: {
          default: null,
          parseHTML: (element) => Number(element.getAttribute("width")) || null,
        },
      }
    },
    parseHTML() { return [{ tag: "img[data-asset]" }, { tag: "img[src]" }] },
    addInputRules() { return [] },
    addNodeView() {
      return ({ node, editor, getPos }) => {
        const image = document.createElement("img")
        const { asset, src, alt, width } = node.attrs
        image.alt = alt
        image.className = "note-image"
        if (asset) {
          image.dataset.asset = asset
          void loadImage(asset).then((url) => { if (url) image.src = url })
        } else {
          const url = typeof src === "string" && webLink(src)
          if (url) { image.referrerPolicy = "no-referrer"; image.src = url.href }
        }

        function applyWidth(width: number | null) {
          image.style.width = width ? `${width}px` : ""
          image.style.height = ""
          image.toggleAttribute("data-sized", width !== null)
        }

        function commitWidth(width: number) {
          const pos = getPos()
          if (pos === undefined) return
          const nextWidth = Math.min(maxImageWidth, Math.max(16, Math.round(width)))
          if (editor.state.doc.nodeAt(pos)?.attrs.width === nextWidth) return
          editor.chain().command(({ tr }) => { closeHistory(tr); return true })
            .setNodeSelection(pos).updateAttributes("image", { width: nextWidth }).run()
        }

        const view = new ResizableNodeView({
          element: image, editor, node, getPos,
          onResize: (width) => applyWidth(width),
          onCommit: commitWidth,
          onUpdate: (updated) => {
            if (updated.attrs.asset !== asset || updated.attrs.src !== src || updated.attrs.alt !== alt) return false
            applyWidth(updated.attrs.width)
            return true
          },
          options: {
            directions: ["bottom-right"],
            min: { width: 16 },
            preserveAspectRatio: true,
            createCustomHandle: (direction) => {
              const handle = document.createElement("button")
              handle.type = "button"
              handle.className = "image-resize-handle"
              handle.dataset.resizeHandle = direction
              handle.setAttribute("aria-label", "Resize image")
              handle.title = "Drag to resize image or use the arrow keys"
              handle.addEventListener("keydown", (event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
                event.preventDefault()
                event.stopPropagation()
                const step = (event.key === "ArrowRight" ? 1 : -1) * (event.shiftKey ? 64 : 16)
                commitWidth(image.offsetWidth + step)
              })
              return handle
            },
          },
        })
        applyWidth(width)
        return view
      }
    },
  }).configure({ inline: true })
}

export function RichNote({ note, focus, onEdit }: {
  note: Note
  focus: number
  onEdit: (id: string, body: string, html: string, media?: Media[]) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const editor = useRef<Editor>()
  const insertImages = useRef<(files: File[], position?: number) => boolean>()
  const current = useRef({ note, onEdit })
  const rendered = useRef<Pick<Note, "body" | "html">>(note)

  useLayoutEffect(() => { current.current = { note, onEdit } })
  useLayoutEffect(() => {
    const images = new Map<string, Promise<string | undefined>>()
    let disposed = false
    let pendingMedia: Media[] | undefined

    function loadImage(id: string) {
      const cached = images.get(id)
      if (cached) return cached
      const loading = readMedia(id).then((media) => {
        if (media && !disposed) return URL.createObjectURL(media.original)
      }).catch(() => undefined)
      images.set(id, loading)
      return loading
    }

    function addImages(files: File[], position?: number): boolean {
      const media = files.filter((file) => file.type.startsWith("image/"))
        .map((original) => ({ id: crypto.randomUUID(), original }))
      if (!media.length) return false
      for (const { id, original } of media) images.set(id, Promise.resolve(URL.createObjectURL(original)))
      const content = media.map(({ id }) => ({ type: "image", attrs: { asset: id, alt: "Note image" } }))
      const { from, to } = instance.state.selection
      pendingMedia = media
      try {
        return instance.chain().focus().command(({ tr }) => { closeHistory(tr); return true })
          .insertContentAt(position ?? { from, to }, content).run()
      } finally {
        pendingMedia = undefined
      }
    }

    const instance: Editor = new Editor({
      element: host.current!,
      content: noteContent(current.current.note),
      extensions: [
        StarterKit.configure({
          link: { openOnClick: true, isAllowedUri: (url) => !!webLink(url) },
        }),
        noteImage(loadImage),
      ],
      editorProps: {
        attributes: { class: "rich-note", role: "textbox", "aria-multiline": "true", "aria-label": "Field note",
          "data-placeholder": "Write something down…" },
        // Copied note images carry either an IndexedDB ID or a marked remote source.
        transformPastedHTML: (html) => cleanHtml(html, (id) => localAssetId.test(id)),
        handleDOMEvents: { paste: (_view, event) => { event.stopPropagation(); return false } },
        handlePaste: (_view, event) => addImages(Array.from(event.clipboardData?.files ?? [])),
        handleDrop: (view, event, _slice, moved) => {
          if (moved) return false
          const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
          const files = Array.from(event.dataTransfer?.files ?? [])
          if (!files.length) return false
          addImages(files, position)
          return true
        },
      },
      onUpdate: ({ editor }) => {
        editor.view.dom.dataset.empty = String(editor.isEmpty)
        const body = editor.getText({ blockSeparator: "\n" })
        const html = editor.getHTML()
        rendered.current = { body, html }
        current.current.onEdit(current.current.note.id, body, html, pendingMedia)
      },
    })
    instance.view.dom.dataset.empty = String(instance.isEmpty)
    editor.current = instance
    insertImages.current = addImages
    return () => {
      disposed = true
      instance.destroy()
      for (const image of images.values()) void image.then((url) => { if (url) URL.revokeObjectURL(url) })
      editor.current = undefined
      insertImages.current = undefined
    }
  }, [])

  useLayoutEffect(() => {
    if (rendered.current.body === note.body && rendered.current.html === note.html) return
    rendered.current = note
    const instance = editor.current
    if (!instance) return
    instance.commands.setContent(noteContent(note), { emitUpdate: false })
    instance.view.dom.dataset.empty = String(instance.isEmpty)
  }, [note])
  useLayoutEffect(() => {
    if (focus) editor.current?.commands.focus("end")
  }, [focus])

  return <>
    <div className="format-tools" aria-label="Note formatting">
      {([[Bold, "Bold", "toggleBold"], [Italic, "Italic", "toggleItalic"],
        [List, "Bulleted list", "toggleBulletList"], [ListOrdered, "Numbered list", "toggleOrderedList"],
        [Undo2, "Undo", "undo"], [Redo2, "Redo", "redo"]] as const).map(([Icon, name, command]) =>
        <button key={command} type="button" className="icon-btn" title={name} aria-label={name}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.current?.chain().focus()[command]().run()}><Icon size={16} /></button>
      )}
      <button type="button" className="icon-btn" aria-label="Add image" title="Add image"
        onMouseDown={(event) => event.preventDefault()} onClick={() => picker.current?.click()}><ImagePlus size={16} /></button>
      <input ref={picker} type="file" accept="image/*" multiple hidden onChange={(event) => {
        insertImages.current?.(Array.from(event.currentTarget.files ?? []))
        event.currentTarget.value = ""
      }} />
    </div>
    <div className="rich-note-frame" ref={host} />
  </>
}
