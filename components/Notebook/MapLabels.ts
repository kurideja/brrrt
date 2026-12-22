import TinySDF from "@mapbox/tiny-sdf"

const atlasSize = 2048
const cell = 64
const padding = 5
const scale = .5
const textWidth = 76
const maxSymbols = 12
export const beaconLabelHeight = 24
type Glyph = { x: number; y: number; w: number; h: number; u: number; v: number; advance: number }
export type Label = { glyphs: Glyph[]; width: number; height: number; beacon: boolean }

// Generate each distance field once. The zoom loop only positions quads.
export function createLabels(gl: WebGL2RenderingContext) {
  const sdf = new TinySDF({ fontFamily: "system-ui", fontWeight: "500", fontSize: 22,
    radius: 6, buffer: padding, cutoff: .5 })
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, atlasSize, atlasSize)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  const cache = new Map<string, Glyph>()
  function glyph(char: string): Glyph {
    const saved = cache.get(char)
    if (saved) return saved
    const tile = cache.size
    const columns = atlasSize / cell
    if (tile >= columns * columns) return cache.get("…")!
    const u = tile % columns * cell, v = Math.floor(tile / columns) * cell
    const g = sdf.draw(char)
    const w = Math.min(cell, g.width), h = Math.min(cell, g.height)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, g.width)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, u, v, w, h, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(g.data.buffer))
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0)
    const result = { x: (g.glyphLeft-padding)*scale, y: -(g.glyphTop+padding)*scale,
      w, h, u, v, advance: g.glyphAdvance*scale }
    cache.set(char, result)
    return result
  }
  const ellipsis = glyph("…")
  function prepare(title: string, beacon = false): Label {
    const limit = beacon ? 148 : textWidth
    const glyphs: Glyph[] = []
    let width = 0
    const text = title.replace(/\s+/g," ").trim().normalize()
    for (const char of text) {
      const next = glyph(char)
      if (width + next.advance > limit || glyphs.length >= (beacon ? 32 : maxSymbols)) {
        // Keep the distinguishing end of similar commands, filenames and links.
        const tail = Array.from(text).slice(-3).map(glyph)
        const extra = tail.reduce((sum,g) => sum + g.advance,ellipsis.advance)
        while (glyphs.length && (width + extra > limit || (!beacon && glyphs.length + tail.length + 1 > maxSymbols))) {
          width -= glyphs.pop()!.advance
        }
        glyphs.push(ellipsis,...tail)
        width += extra
        break
      }
      glyphs.push(next)
      width += next.advance
    }
    return {glyphs, beacon, width: beacon ? Math.ceil(width*1.18)+20 : Math.ceil(width)+12,
      height: beacon ? beaconLabelHeight : 17}
  }

  // Screen-space collision grid. Reuse its storage and the quad stream across frames.
  let grid = new Uint8Array(0), stride = 0, rows = 0
  let stream = new Float32Array(8192)
  let used = 0
  let originX = 0, originY = 0
  function reset(width: number, height: number, x: number, y: number) {
    // Move the grid with the map so panning across cell boundaries cannot
    // repeatedly remove and reinsert two neighbouring labels.
    originX = Math.round(x) % 8
    originY = Math.round(y) % 8
    stride = Math.ceil(width/8)+2
    rows = Math.ceil(height/8)+2
    if (grid.length < stride*rows) grid = new Uint8Array(stride*rows)
    else grid.fill(0)
    used = 0
  }
  function reserve(x: number, y: number, w: number, h: number, priority = false) {
    x += 8-originX
    y += 8-originY
    const left = Math.max(0, Math.floor(x/8)), right = Math.min(stride, Math.ceil((x+w)/8))
    const top = Math.max(0, Math.floor(y/8)), bottom = Math.min(rows, Math.ceil((y+h)/8))
    if (left >= right || top >= bottom) return false
    if (!priority) {
      for (let j = top; j < bottom; j++) {
        for (let i = left; i < right; i++) if (grid[j*stride+i]) return false
      }
    }
    for (let j = top; j < bottom; j++) grid.fill(1, j*stride+left, j*stride+right)
    return true
  }
  function quad(x: number, y: number, w: number, h: number, beacon: boolean, g?: Glyph) {
    if (used+12 > stream.length) {
      const larger = new Float32Array(stream.length*2)
      larger.set(stream)
      stream = larger
    }
    stream[used] = x
    stream[used+1] = y
    stream[used+2] = w
    stream[used+3] = h
    stream[used+4] = g ? g.u / atlasSize : -1
    stream[used+5] = g ? g.v / atlasSize : 0
    stream[used+6] = g ? g.w / atlasSize : w
    stream[used+7] = g ? g.h / atlasSize : h
    stream[used+8] = beacon ? 1 : 0
    used += 12
  }
  function line(label: Label, left: number, top: number) {
    const factor = label.beacon ? 1.18 : 1
    const baseline = top + (label.beacon ? 16 : 12)
    let x = left + (label.beacon ? 10 : 6)
    for (const g of label.glyphs) {
      quad(x+g.x*factor, baseline+g.y*factor, g.w*scale*factor, g.h*scale*factor, label.beacon, g)
      x += g.advance*factor
    }
  }
  function place(label: Label, left: number, top: number, priority = false) {
    if (!reserve(left-4, top, label.width+8, label.height, priority)) return false
    quad(left, top, label.width, label.height, label.beacon)
    line(label,left,top)
    return true
  }
  function flush() {
    if (!used) return
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.bufferData(gl.ARRAY_BUFFER, stream, gl.STREAM_DRAW, 0, used)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used/12)
  }
  return { prepare, reset, reserve, place, flush, dispose: () => gl.deleteTexture(texture) }
}
