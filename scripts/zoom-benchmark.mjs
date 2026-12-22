// Run after pnpm build:web. Seed only a disposable browser context.
import { chromium } from "playwright"
import { resolve, sep } from "node:path"
import assert from "node:assert/strict"

const root = resolve("build/web")
const count = Number(process.env.ITEMS || 500)
const delta = Number(process.env.DELTA || 6)
const spread = Number(process.env.SPREAD || 1)
const uncapped = process.env.UNCAPPED === "1"
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: uncapped ? ["--disable-frame-rate-limit","--disable-gpu-vsync"] : []
})
try {
  const page = await browser.newPage()
  page.on("pageerror", console.error)
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype
    const draw = proto.drawArraysInstanced
    window.samples = []
    proto.drawArraysInstanced = function(mode, first, vertices, count) {
      window.samples.push(count)
      return draw.call(this, mode, first, vertices, count)
    }
  })
  await page.route("**/*", async route => {
    const url = new URL(route.request().url())
    const path = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname))
    if (url.hostname !== "localhost" || !path.startsWith(root + sep)) return route.abort()
    await route.fulfill({ path }).catch(() => route.abort())
  })
  await page.goto("http://localhost/")
  await page.waitForSelector(".map-surface")
  await page.evaluate(async ({count,spread}) => {
    localStorage.setItem("brrrt-map-labels","true")
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("brrrt-notebook")
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const tx = db.transaction(["notes", "clips", "placements"], "readwrite")
    for (let i = 0; i < count; i++) {
      const id = "bench" + i
      const clip = i % 2 === 1
      if (clip) tx.objectStore("clips").put({ id, title: "Clip " + i, content: "Text " + i, kind: "text", created: i })
      else tx.objectStore("notes").put({ id, title: "Note " + i, body: "", updated: i })
      const columns = Math.ceil(Math.sqrt(count*1.25))
      const rows = Math.ceil(count/columns)
      tx.objectStore("placements").put({ id: (clip ? "clips:" : "notes:") + id,
        x: (i % columns - Math.floor(columns/2)) * Math.min(40*spread,9000/columns),
        y: (Math.floor(i/columns) - Math.floor(rows/2)) * Math.min(35*spread,3500/rows) })
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onabort = reject
    })
    db.close()
  }, {count,spread})
  await page.reload()
  await page.waitForFunction(n => window.samples.includes(n), count, { timeout: 5000 })
  await page.waitForTimeout(500)
  const session = await page.context().newCDPSession(page)
  await session.send("Performance.enable")
  const metrics = async () => Object.fromEntries((await session.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]))
  const before = await metrics()
  const {frames, renderer, peak} = await page.evaluate(async delta => {
    const map = document.querySelector(".map-surface")
    const world = document.querySelector(".world-pieces")
    let peak = 0
    const times = []
    for (let i = 0; i <= 60; i++) {
      times.push(await new Promise(requestAnimationFrame))
      if (i === 30) peak = new DOMMatrix(world.style.transform).a
      if (i < 60) map.dispatchEvent(new WheelEvent("wheel", {
        clientX: 640 + i, clientY: 360, deltaY: i < 30 ? -delta : delta, cancelable: true, bubbles: true
      }))
    }
    return {frames:times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b),
      peak, renderer:map.dataset.gpu ? "WebGL2" : "DOM"}
  }, delta)
  await page.waitForTimeout(300)
  const after = await metrics()
  await page.evaluate(() => {
    window.samples.length = 0
    // Inspect the last label draw outside the timed interval. Each negative
    // texture coordinate identifies a caption background in the quad stream.
    const gl = document.querySelector(".map-canvas").getContext("webgl2")
    const upload = gl.bufferData.bind(gl)
    gl.bufferData = (...args) => {
      const [,data,,,length] = args
      if (data[4] === -1) {
        window.labels = []
        for(let i=0;i<length;i+=12) {
          if (data[i+4] === -1) window.labels.push(Array.from(data.slice(i,i+4)))
        }
      }
      return upload(...args)
    }
    const map = document.querySelector(".map-surface")
    for(let i=0;i<5;i++) map.dispatchEvent(new WheelEvent("wheel", {
      clientX:640,clientY:360,deltaY:-100,cancelable:true,bubbles:true
    }))
  })
  await page.waitForTimeout(400)
  if (process.env.SNAPSHOT) await page.screenshot({path:process.env.SNAPSHOT})
  const result = await page.evaluate(() => ({
    mountedControls: document.querySelectorAll(".map-piece").length,
    closeZoomDraws: window.samples.slice(-2),
    labelCount: window.labels.length,
    overlap: window.labels.some(([x,y,w,h],i) => window.labels.some(([a,b,c,d],j) =>
      j<i && x<a+c && a<x+w && y<b+d && b<y+h)),
    glError: document.querySelector(".map-canvas").getContext("webgl2").getError()
  }))
  console.log(result)
  assert.equal(result.overlap,false)
  assert.equal(result.mountedControls,0)
  assert.equal(result.glError,0)
  assert.ok(result.labelCount>0)
  console.log({ count, delta, renderer, peak, uncapped, medianMs: frames[29], p95Ms: frames[56], worstMs: frames[59], ...Object.fromEntries(
    ["LayoutCount", "RecalcStyleDuration", "ScriptDuration", "TaskDuration"].map(k => [k, after[k] - before[k]])
  ) })
} finally {
  await browser.close()
}
