import { beaconSize, beaconSizes } from "./beacons"
import type { Atlas } from "./atlases"
import { itemKey, itemTitle, type Item } from "./items"
import { createLabels, beaconLabelHeight, type Label } from "./MapLabels"
import { spriteStyle } from "./Pieces"
import { dioramaSize, type Camera, type Point } from "./Terrain"

// One quad for the board and one instanced draw for depth-sorted markers.
// Marker coordinates stay in world space. Text is laid out in screen pixels.
const vertex = `#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in vec4 sprite;
layout(location=2) in vec4 tint;
layout(location=3) in vec2 corner;
uniform vec3 camera;
uniform vec2 viewport;
uniform bool board;
uniform bool labels;
out vec2 uv;
flat out vec4 style;
flat out vec4 color;
void main() {
  if (labels) {
    gl_Position = vec4(((rect.xy+corner*rect.zw)/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
    uv = corner;
    style = sprite;
    color = tint;
    return;
  }
  vec2 anchor = board ? vec2(.5) : vec2(.5, sprite.w);
  vec2 p = (rect.xy + (corner-anchor)*rect.zw)*camera.z + camera.xy;
  gl_Position = vec4((p/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
  uv = corner;
  style = sprite;
  color = tint;
}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D artwork;
uniform highp sampler2DArray sprites;
uniform bool halos;
uniform sampler2D detail;
uniform sampler2D stone;
uniform bool hasDetail;
uniform vec3 camera;
uniform bool labels;
uniform bool board;
in vec2 uv;
flat in vec4 style;
flat in vec4 color;
out vec4 pixel;
void main() {
  if (labels) {
    float closeUp = smoothstep(.10,.32,camera.z);
    if (style.x < 0.) {
      vec2 edge = min(uv,1.-uv)*style.zw;
      float inset = 5.-length(max(vec2(5.)-edge,0.));
      if (color.x > .5) {
        float a = smoothstep(0.,1.,inset);
        vec3 panel = mix(vec3(.94,.68,.31),vec3(.13,.095,.063),smoothstep(.85,1.8,inset));
        pixel = vec4(panel*a,a);
        return;
      }
      float a = smoothstep(0.,2.,inset)*mix(.53,.70,closeUp);
      pixel = vec4(vec3(.063,.059,.047)*a,a);
    } else {
      float dist = texture(artwork,style.xy+uv*style.zw).r;
      float aa = max(.035,.55*fwidth(dist));
      if (color.x > .5) {
        float a = smoothstep(.45-aa,.45+aa,dist);
        pixel = vec4(vec3(1.,.88,.61)*a,a);
        return;
      }
      float a = smoothstep(.5-aa,.5+aa,dist)*mix(.65,.94,closeUp);
      pixel = vec4(vec3(.94,.90,.81)*a,a);
    }
    return;
  }
  if (board) {
    pixel = texture(artwork,uv);
    float amount = smoothstep(.105,.4,camera.z);
    if (hasDetail && amount > 0.) {
      // Use the board for lighting and landmarks. Subtract the broad colour
      // of the repeating material to retain only its fine surface structure.
      vec2 coord = uv*vec2(8.7,7.9);
      vec3 fibre = texture(detail,coord).rgb - textureLod(detail,coord,5.).rgb;
      float grit = texture(stone,coord).g-textureLod(stone,coord,5.).g;
      float meadow = smoothstep(.0,.13,(pixel.g-pixel.b)/max(.14,pixel.g))
        * (1.-smoothstep(.03,.15,pixel.r-pixel.g))
        * smoothstep(.34,.44,uv.y)*(1.-smoothstep(.69,.78,uv.y))
        * (1.-smoothstep(.28,.40,abs(uv.x-.5)));
      vec4 edge = pixel-textureLod(artwork,uv,1.35);
      vec3 structure = mix(vec3(grit*1.65),fibre*1.07,meadow);
      pixel.rgb += amount*(clamp(edge.rgb,-.085,.085)*.82 + pixel.rgb*structure);
      pixel.rgb = clamp(pixel.rgb,vec3(0.),vec3(pixel.a));
    }
    return;
  }
  vec2 d = abs(uv-.5);
  if (halos) {
    float glow = color.a*(1.-smoothstep(.12,.5,length(d)));
    pixel = vec4(color.rgb*glow,glow);
    return;
  }
  vec4 ink = texture(sprites,vec3(uv,style.x),-.2)*style.y;
  float shadow = .57*(1.-smoothstep(.0,.46,length((uv-vec2(.5,.91))*vec2(1.,4.))));
  pixel = ink + vec4(0.,0.,0.,shadow)*(1.-ink.a);
}`

export function createMapRenderer(canvas: HTMLCanvasElement, atlas: Atlas, board: string) {
  const context = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false })
  if (!context) return
  const gl = context
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const camera = uniform("camera"), viewport = uniform("viewport")
  const terrain = uniform("board")
  const labelPass = uniform("labels")
  const haloPass = uniform("halos")
  const labels = createLabels(gl)
  gl.useProgram(program)
  const relief = gl.createTexture()
  const stone = gl.createTexture()
  gl.uniform1i(uniform("detail"),1)
  gl.uniform1i(uniform("stone"),3)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const textures = [gl.createTexture(), gl.createTexture()]
  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  gl.vertexAttribPointer(3,2,gl.FLOAT,false,0,0)
  gl.enableVertexAttribArray(3)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (let i = 0; i < 3; i++) {
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16)
    gl.vertexAttribDivisor(i, 1)
  }
  const { note, clip, beacon, task } = atlas.sprites
  const sources = [...Object.values(note), ...Object.values(clip)].map(s => s.image).concat(beacon, task)
  let disposed = false
  const materials = atlas.surfaceDetail && atlas.rockDetail ? [atlas.surfaceDetail,atlas.rockDetail] : []
  const ready = Promise.all([board, ...sources, ...materials].map(async src => {
    const image = new Image()
    image.src = src
    await image.decode()
    return image
  })).then(([image, ...sprites]) => {
    if (disposed) return false
    gl.uniform1i(uniform("hasDetail"),materials.length ? 1 : 0)
    sprites.splice(sources.length).forEach((detail,index) => {
      gl.activeTexture(index ? gl.TEXTURE3 : gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,index ? stone : relief)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,detail)
      gl.generateMipmap(gl.TEXTURE_2D)
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, textures[0])
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)

    // Independent layers preserve every source pixel and prevent neighbouring
    // icons bleeding into the smaller mip levels. Upload once before first draw.
    const side = Math.max(...sprites.map(s => Math.max(s.naturalWidth,s.naturalHeight)))
    gl.uniform1i(uniform("sprites"),2)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,textures[1])
    const target = gl.TEXTURE_2D_ARRAY
    gl.texStorage3D(target,1+Math.floor(Math.log2(side)),gl.RGBA8,side,side,sprites.length)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    sprites.forEach((sprite,i) => {
      const w = sprite.naturalWidth, h = sprite.naturalHeight
      gl.texSubImage3D(target,0,Math.floor((side-w)/2),side-h,i,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,sprite)
    })
    gl.generateMipmap(target)
    gl.activeTexture(gl.TEXTURE0)
    return gl.getError() === gl.NO_ERROR
  }).catch(() => false)

  let data = new Float32Array(0)
  let visible = new Float32Array(0)
  let halos = new Float32Array(0)
  type Marker = { id: string; item: Item; label: Label; number?: Label;
    x: number; y: number; half: number; retained: boolean;
    top: number; bottom: number; left: number; labelY: number; shown: boolean; beacon: boolean }
  const markers: Marker[] = []
  const hits: Marker[] = []
  const indices = new Map<string, number>()
  function update(items: Item[], positions: Map<string, Point>, selected?: string, members?: Set<string>) {
    let taskNumber = 0
    const rows = items.flatMap(item => {
      const id = itemKey(item), point = positions.get(id)
      if (!point) return []
      const isBeacon = item.type === "notes" && item.value.beacon
      // Changing beacon order also changes which side gets the label.
      const depth = point.y + (isBeacon ? 20000 : id === selected ? 40000 : 0)
      const number = item.type === "notes" && item.value.task ? labels.prepare(String(++taskNumber)) : undefined
      return [{ item, id, point, depth, number }]
    }).sort((a,b) => a.depth-b.depth)
    data = new Float32Array(rows.length*12)
    visible = new Float32Array(data.length)
    halos = new Float32Array(data.length)
    const shown = new Set(markers.filter(m => m.shown).map(m => m.id))
    markers.length = 0
    indices.clear()
    rows.forEach(({item, id, point, number}, i) => {
      const noteItem = item.type === "notes" ? item.value : undefined
      const scale = noteItem?.beacon ? beaconSizes[beaconSize(noteItem)].scale : 1
      const src = noteItem?.beacon ? beacon : noteItem?.task ? task
        : (noteItem ? note : clip)[spriteStyle(item)].image
      const highlight = item.value.highlight
      const covered = members?.has(id)
      const title = itemTitle(item)
      const extent = 330 * scale
      const rgb = highlight ? parseInt(atlas.highlights[highlight].slice(1),16)
        : covered ? 0x70eddb : 0xffc777
      indices.set(id,i*12)
      markers.push({id, item, number, label: labels.prepare(title, !!noteItem?.beacon), retained:false, beacon: !!noteItem?.beacon,
        x:0, y:0, half:0, top:0, bottom:0, left:0, labelY:0, shown:shown.has(id)})
      data.set([point.x,point.y,extent,extent,sources.indexOf(src),noteItem?.done ? .58 : 1,
        0,1-.1425/scale,(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255,
        highlight || covered || noteItem?.beacon ? .58 : 0],i*12)
    })
  }
  function move(id: string, point: Point) {
    const index = indices.get(id)
    if (index === undefined) return
    data[index] = point.x
    data[index+1] = point.y
  }
  function hit(x: number, y: number) {
    for (let i=hits.length-1;i>=0;i--) {
      const m = hits[i]
      if (m.shown && x>=m.left && x<=m.left+m.label.width && y>=m.labelY && y<=m.labelY+m.label.height) return m.item
    }
    // Let each overlapping sprite own its center. Draw order breaks ties.
    let closest: Item | undefined
    let best = Infinity
    for (let i=hits.length-1;i>=0;i--) {
      const m = hits[i]
      const dx = x-m.x
      if (Math.abs(dx)>m.half || y<m.top || y>m.bottom) continue
      const dy = y-(m.top+m.bottom)/2
      const distance = dx*dx + dy*dy
      if (distance < best) {
        closest = m.item
        best = distance
      }
    }
    return closest
  }
  function draw(view: Camera, width: number, height: number, controls: Set<string>, showLabels: boolean, editingKey?: string) {
    if (!width || !height || gl.isContextLost()) return
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4000000/(width*height)))
    const w = Math.round(width*ratio), h = Math.round(height*ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0,0,w,h)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(viewport,width,height)
    gl.uniform3f(camera,view.x,view.y,view.zoom)
    gl.uniform1i(labelPass,0)
    gl.uniform1i(terrain,1)
    gl.bindTexture(gl.TEXTURE_2D,textures[0])
    for (let i=0;i<3;i++) gl.disableVertexAttribArray(i)
    gl.vertexAttrib4f(0,0,0,dioramaSize.width,dioramaSize.height)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    hits.length = 0
    if (!data.length) return
    labels.reset(width,height,view.x,view.y)
    let haloCount = 0
    const zoom = view.zoom
    for (let i=0;i<markers.length;i++) {
      const offset = i*12
      const x = view.x + data[offset]*zoom, y = view.y + data[offset+1]*zoom
      const m = markers[i]
      const active = controls.has(m.id)
      const extent = data[offset+2] * zoom
      const half = Math.max(90,extent*.6)
      if (x < -half || x > width+half || y < -extent*.5-30 || y > height+extent) continue
      m.x = x
      m.y = y
      m.half = Math.max(8, extent*.56)
      m.top = y - extent*data[offset+7]
      m.bottom = y + 60*zoom
      m.retained = m.shown
      m.shown = false
      m.left = Math.round(x-m.label.width/2)
      m.labelY = Math.round(y+60*zoom)
      if (active && (!m.beacon || m.id === editingKey)) labels.reserve(x-145,m.labelY,290,98,true)
      const dest = hits.length*12
      for (let j=0;j<12;j++) visible[dest+j] = data[offset+j]
      if (active || data[offset+11]) {
        const start = haloCount++ * 12
        for (let j=0;j<12;j++) halos[start+j] = data[offset+j]
        // Expand around the sprite center while keeping its map anchor fixed.
        const extra = data[offset+2] * (active ? .45 : .2)
        halos[start+2] += extra
        halos[start+3] += extra
        halos[start+1] += extra*(data[offset+7]-.5)
        if (active) halos[start+11] = .74
      }
      hits.push(m)
    }
    if (!hits.length) return
    // Reserve landmark names before task badges and ordinary captions. Stack
    // nearby names in alternate rows instead of dropping a beacon on collision.
    for (const m of hits) {
      if (!m.beacon || m.id === editingKey || m.x+m.half<0 || m.x-m.half>width ||
        m.bottom<0 || m.top>height) continue
      m.left = Math.max(4,Math.min(width-m.label.width-4,m.left))
      const step = beaconLabelHeight+8
      const below = m.labelY
      const above = Math.round(m.top)-beaconLabelHeight-4
      const last = height-beaconLabelHeight-4
      for (let k=0;k*step<height && !m.shown;k++) {
        for (const y of [below+k*step,above-k*step]) {
          if (y<4 || y>last || !labels.place(m.label,m.left,y)) continue
          m.labelY = y
          m.shown = true
          break
        }
      }
      if (!m.shown) {
        m.labelY = Math.max(4, Math.min(last,below))
        m.shown = labels.place(m.label,m.left,m.labelY,true)
      }
    }
    for (const m of hits) {
      if (m.number && !controls.has(m.id)) {
        labels.place(m.number, Math.round(m.x + 95*zoom - 10), Math.round(m.top))
      }
    }
    // Keep landmarks first, then retain existing labels before filling gaps.
    for (let pass=1; showLabels && pass<=2; pass++) {
      if (pass === 1) {
        // Give the visible body of each object priority over ordinary text.
        for (const m of hits) {
          const height = m.bottom-m.top
          const top = m.top + height*.35
          const bottom = Math.min(m.labelY-8, m.top + height*.66)
          if (bottom > top) labels.reserve(m.x-m.half*.4,top,m.half*.8,bottom-top,true)
        }
      }
      for (let i=hits.length-1;i>=0;i--) {
        const m = hits[i]
        if ((m.beacon ? 0 : m.retained ? 1 : 2) !== pass || controls.has(m.id)) continue
        m.shown = labels.place(m.label,m.left,m.labelY)
      }
    }
    gl.uniform1i(terrain,0)
    for (let i=0;i<3;i++) gl.enableVertexAttribArray(i)
    if (haloCount) {
      gl.uniform1i(haloPass,1)
      gl.bufferData(gl.ARRAY_BUFFER,halos,gl.STREAM_DRAW,0,haloCount*12)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,haloCount)
      gl.uniform1i(haloPass,0)
    }
    gl.bufferData(gl.ARRAY_BUFFER,visible,gl.STREAM_DRAW,0,hits.length*12)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,hits.length)
    gl.uniform1i(labelPass,1)
    labels.flush()
  }
  return { ready, update, move, draw, hit, dispose() {
    disposed = true
    labels.dispose()
    gl.deleteTexture(relief)
    gl.deleteTexture(stone)
    gl.deleteBuffer(buffer)
    gl.deleteBuffer(corners)
    textures.forEach(texture => gl.deleteTexture(texture))
    gl.deleteProgram(program)
  } }
}
