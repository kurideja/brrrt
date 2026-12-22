// Run after pnpm build. Chromium uses a temporary, empty profile.
import { chromium } from "playwright"
import { resolve } from "node:path"
import assert from "node:assert/strict"

const extension = resolve("build/chrome-mv3-prod")
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  colorScheme: "dark",
})
try {
  const page = await context.newPage()
  page.on("pageerror", console.error)
  page.setDefaultTimeout(6000)
  await page.goto("chrome://newtab/")
  await page.waitForSelector(".map-surface[data-gpu]")
  await page.evaluate(async () => {
    const db = await new Promise((resolve,reject) => {
      const request = indexedDB.open("brrrt-notebook")
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const tx = db.transaction(["notes", "placements"], "readwrite")
    tx.objectStore("notes").put({id:"test", title:"Trail", body:"Follow the stream", updated:1})
    tx.objectStore("placements").put({id:"notes:test", x:0, y:0})
    tx.objectStore("notes").put({id:"next", title:"Bridge", body:"Cross here", updated:2})
    tx.objectStore("placements").put({id:"notes:next", x:140, y:0})
    for (const [id,x] of [["North Ridge",-250],["Base Camp",250]]) {
      tx.objectStore("notes").put({id,title:id,body:"",beacon:true,updated:3})
      tx.objectStore("placements").put({id:"notes:"+id,x,y:-1150})
    }
    await new Promise((resolve,reject) => {
      tx.oncomplete = resolve
      tx.onabort = reject
    })
    db.close()
  })
  await page.reload()
  await page.waitForSelector(".map-surface[data-gpu]")
  await page.mouse.move(20,300)
  assert.equal(await page.locator(".map-piece").count(),0)
  await page.locator(".map-surface").focus()
  await page.keyboard.press("Tab")
  await page.waitForSelector(".piece-primary:focus")
  const first = await page.locator(".piece-primary:focus").getAttribute("aria-label")
  await page.keyboard.press("Tab")
  await page.waitForFunction(label => document.activeElement.matches(".piece-primary") &&
    document.activeElement.getAttribute("aria-label") !== label, first)
  await page.keyboard.press("Shift+Tab")
  await page.waitForFunction(label => document.activeElement.getAttribute("aria-label") === label, first)
  await page.keyboard.press("Shift+Tab")
  assert.equal(await page.locator(".map-shell").getAttribute("data-atlas"), "rigging-bench")
  // Both centers lie inside both hit boxes, including after selection.
  for (const [id,x] of [["test",640],["next",651],["test",640]]) {
    await page.mouse.move(x,351)
    await page.mouse.click(x,351)
    await page.waitForSelector(`.map-piece.selected[data-key="notes:${id}"]`)
  }
  await page.mouse.click(450,300)
  await page.getByRole("button", {name:"Clipboard", exact:true}).click()
  await page.getByRole("button", {name:"To-dos", exact:true}).click()
  await page.mouse.move(640, 360)
  const imageRequests = []
  const checkImages = request => {
    if (request.resourceType() === "image") imageRequests.push(request.url())
  }
  page.on("request",checkImages)
  await page.evaluate(() => {
    const gl = document.querySelector(".map-canvas").getContext("webgl2")
    gl.activeTexture(gl.TEXTURE2)
    if (gl.getTexParameter(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER) !== gl.LINEAR_MIPMAP_LINEAR)
      throw new Error("Missing trilinear sprite filtering")
    gl.activeTexture(gl.TEXTURE0)
  })
  for (const delta of [-85,-85,-85,-85,-85]) {
    await page.mouse.wheel(0,delta)
    await page.waitForTimeout(140)
  }
  // Crossing nearby markers must never pop cards in and out.
  await page.waitForFunction(() => new DOMMatrix(document.querySelector(".world-pieces").style.transform).a > .83)
  page.off("request",checkImages)
  assert.deepEqual(imageRequests,[])
  await page.mouse.move(430, 310)
  await page.waitForSelector(".map-piece", {state:"detached"})
  await page.evaluate(() => {
    window.addedPieces = 0
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.matches?.(".map-piece")) window.addedPieces++
      }
    }).observe(document.querySelector(".world-pieces"),{childList:true})
  })
  for (const x of [640,700,640,700,430]) await page.mouse.move(x,350,{steps:5})
  const toggle = page.getByRole("button",{name:"Labels",exact:true})
  assert.equal(await toggle.getAttribute("aria-pressed"),"true")
  await toggle.click()
  assert.equal(await toggle.getAttribute("aria-pressed"),"false")
  await toggle.click()
  await page.mouse.move(640,350,{steps:10})
  assert.equal(await page.evaluate(() => window.addedPieces),0)
  await page.mouse.click(640,350)
  await page.waitForSelector(".selected .piece-preview")
  const card = page.locator(".selected .piece-caption")
  const closeSize = await card.boundingBox()
  await page.mouse.move(700,350)
  assert.equal(await page.locator(".map-piece").count(),1)
  await page.mouse.wheel(0,80)
  await page.waitForTimeout(200)
  const mediumSize = await card.boundingBox()
  assert.ok(Math.abs(closeSize.width-mediumSize.width)<1 && Math.abs(closeSize.height-mediumSize.height)<1)
  await page.keyboard.press("Escape")
  await page.waitForSelector(".map-piece",{state:"detached"})
  assert.notEqual(await page.locator(".zoom-level").innerText(), "100%")
  await page.getByRole("button", {name:"Fit map"}).click()
  await page.waitForFunction(() => document.querySelector(".zoom-level").textContent === "100%")
  await page.mouse.move(640,354)
  await page.mouse.click(640,354)
  const marker = page.locator(".map-piece")
  const start = await marker.boundingBox()
  await page.mouse.move(start.x+10,start.y+10)
  await page.mouse.down()
  await page.mouse.move(start.x+110,start.y+40,{steps:10})
  await page.mouse.up()
  await page.waitForFunction(x => Math.abs(document.querySelector(".map-piece").getBoundingClientRect().x-x)<1,start.x+100)
  await toggle.click()
  await page.reload()
  await page.waitForSelector(".map-surface[data-gpu]")
  assert.equal(await toggle.getAttribute("aria-pressed"),"false")
  // Capture the beacon backgrounds in the WebGL label batch with Labels off.
  await page.evaluate(() => {
    const gl = document.querySelector(".map-canvas").getContext("webgl2")
    const upload = gl.bufferData.bind(gl)
    gl.bufferData = (...args) => {
      const [,data,,,length] = args
      if (data[4] === -1) {
        window.beaconBoxes = []
        for (let i=0;i<length;i+=12) {
          if (data[i+4] === -1 && data[i+8] === 1) window.beaconBoxes.push(Array.from(data.slice(i,i+4)))
        }
      }
      return upload(...args)
    }
  })
  await page.getByRole("button",{name:"Zoom in",exact:true}).click()
  await page.waitForFunction(() => document.querySelector(".zoom-level").textContent === "122%")
  await page.waitForFunction(() => window.beaconBoxes?.length === 2)
  const [a,b] = await page.evaluate(() => window.beaconBoxes)
  assert.ok(a[1]+a[3] <= b[1] || b[1]+b[3] <= a[1])
  await page.mouse.click(a[0]+a[2]/2,a[1]+a[3]/2)
  await page.waitForSelector(".beacon-piece.selected")
  assert.deepEqual(await page.evaluate(() => window.beaconBoxes), [a,b])
  assert.equal(await page.locator(".beacon-piece.selected .piece-caption").evaluate(el => getComputedStyle(el).opacity),"0")
  await page.mouse.click(450,300)
  await page.waitForSelector(".beacon-piece.selected",{state:"detached"})
  assert.deepEqual(await page.evaluate(() => window.beaconBoxes), [a,b])
  await page.evaluate(() => {
    const gl = document.querySelector(".map-canvas").getContext("webgl2")
    if (gl.getError()) throw new Error("WebGL error")
    gl.getExtension("WEBGL_lose_context").loseContext()
  })
  await page.waitForSelector(".map-surface:not([data-gpu]) .atlas-terrain")
  await page.waitForFunction(() => document.querySelectorAll(".map-piece").length === 4)
  console.log("New tab, WebGL zoom, pointer sweep, labels, selection, Fit map, drag and context loss passed")
} finally {
  await context.close()
}
