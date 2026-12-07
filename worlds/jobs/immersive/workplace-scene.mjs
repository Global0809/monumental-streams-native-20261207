
import * as T from '../rail/vendor/three@0.160.0/build/three.module.js'

const COLORS = {
  frame: 0x39536b, brass: 0xc69359, gold: 0xffd298,
  ice: 0x6bdfff, dark: 0x1c334a, rose: 0xcd8777,
}
const SURFACES = {
  wall: 0x0c1420, floor: 0x090e15, metal: 0x101c28,
  glass: 0x101d2b, seat: 0x26202a, warm: 0x19171e,
}
const V = (v) => new T.Vector3(...v)
const POINTS = {
  suite: {
    entry: { eye: [1, 2.8, 12.8], look: [-0.8, 2.0, -3.4] },
    edit: { eye: [2.0, 2.6, 2.2], look: [-0.7, 2.3, -5.0], anchor: [1.5, 3.15, -4.6] },
    sound: { eye: [5.9, 2.15, 3.5], look: [2.9, 1.4, -0.4], anchor: [3.7, 1.5, 0.4] },
    delivery: { eye: [-0.3, 2.35, 1.8], look: [-4.9, 2.55, -4.0], anchor: [-5.7, 2.95, -3.3] },
  },
  venue: {
    entry: { eye: [0, 3.5, 13.8], look: [-1.4, 2.5, -5.8] },
    cues: { eye: [4.7, 2.5, 5.6], look: [1.6, 2.1, 0.7], anchor: [3.2, 2.25, 2.15] },
    rig: { eye: [0.9, 2.75, 5.5], look: [0.7, 4.7, -2.8], anchor: [3.65, 5.05, -4.4] },
    stage: { eye: [0.3, 2.7, 1.2], look: [-0.4, 1.8, -9], anchor: [-1.7, 1.8, -4.1] },
  },
}

function architecture(scene) {
  const batches = new Map(Object.keys(COLORS).map(key => [key, []]))
  const solids = new Map()
  const labels = []
  const boxGeometry = new T.BoxGeometry(1, 1, 1)
  const scratch = new T.Object3D()

  function line(a, b, key = 'frame') { batches.get(key).push(...a, ...b) }
  function loop(points, key) { points.forEach((a, i) => line(a, points[(i + 1) % points.length], key)) }
  function face(x, y, z, w, h, d, key, ry, rx) {
    if (!solids.has(key)) solids.set(key, [])
    scratch.position.set(x, y, z)
    scratch.scale.set(w, h, d)
    scratch.rotation.set(rx, ry, 0, 'YXZ')
    scratch.updateMatrix()
    solids.get(key).push(scratch.matrix.clone())
  }
  function box(x, y, z, w, h, d, lineKey = 'frame', fill, ry = 0, rx = 0) {
    const rot = new T.Euler(rx, ry, 0, 'YXZ')
    const q = [-1, 1]
    const v = q.flatMap(k => q.flatMap(j => q.map(i => new T.Vector3(i*w/2, j*h/2, k*d/2).applyEuler(rot).add(V([x,y,z])).toArray())))
    if (lineKey) {
      for (const [a,b] of [[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]]) line(v[a],v[b],lineKey)
    }
    if (fill) face(x,y,z,w,h,d,fill,ry,rx)
  }
  function circle(x, y, z, r, key, steps = 36, flat = false) {
    loop(Array.from({length: steps}, (_,i) => {
      const angle = i * Math.PI * 2 / steps
      return [x + Math.cos(angle)*r, y + (flat ? 0 : Math.sin(angle)*r), z + (flat ? Math.sin(angle)*r : 0)]
    }), key)
  }
  function texturedLabel(title, sub, x, y, z, width, height, color = '#aad9ed', angle = 0) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 112
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#09121c'
    ctx.fillRect(0, 0, 512, 112)
    ctx.strokeStyle = '#4a637c'
    ctx.strokeRect(3,3,506,106)
    ctx.fillStyle = color
    ctx.fillRect(22, 20, 10, 63)
    ctx.font = '500 40px monospace'
    ctx.fillText(title, 53, 58)
    ctx.fillStyle = '#98adbf'
    ctx.font = '19px monospace'
    ctx.fillText(sub, 55, 85)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }))
    mesh.position.set(x,y,z)
    mesh.rotation.y = angle
    labels.push(mesh)
    scene.add(mesh)
  }
  function finish() {
    for (const [key, matrices] of solids) {
      const mat = new T.MeshStandardMaterial({color: SURFACES[key], roughness: .76, metalness: .33})
      const mesh = new T.InstancedMesh(boxGeometry, mat, matrices.length)
      matrices.forEach((m,i) => mesh.setMatrixAt(i,m))
      scene.add(mesh)
    }
    const lines = {}
    for (const [key, v] of batches) {
      const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3))
      const material = new T.LineBasicMaterial({color: COLORS[key], transparent: true, opacity: key === 'gold' || key === 'ice' ? .87 : .7, depthWrite: false})
      const mesh = new T.LineSegments(g,material)
      scene.add(mesh)
      lines[key] = mesh
    }
    return lines
  }
  return { line, loop, face, box, circle, text: texturedLabel, finish }
}

function corridor(a, width, depth, height, end) {
  const { box, line } = a
  box(0,-.1,(depth-11)/2,width,.19,depth+11,null,'floor')
  for (let x = -width/2; x <= width/2; x += 1) line([x,.015,-11], [x,.015,depth], 'dark')
  for (let z = -11; z <= depth; z++) line([-width/2,.015,z], [width/2,.015,z], 'dark')
  for (const x of [-width/2, width/2]) {
    box(x,height/2,.7,.25,height,22,'frame','wall')
    for (let z = -10; z <= depth; z += 1.7) {
      box(x,.95,z,.19,1.86,.09,'dark','metal')
      box(x,height-.85,z,.20,1.7,.11,'frame','metal')
      line([x,.13,z],[x,.13,z+1.45], 'brass')
    }
  }
  for (let z = -10; z <= depth; z += 3.1) {
    box(0,height,z,width,.28,.23,'frame','metal')
    for (let x = -3.6; x <= 3.6; x += 1.8) {
      box(x,height-.19,z,1.37,.11,.26,'brass','metal')
      line([x-.59,height-.25,z], [x+.59,height-.25,z], x === 0 ? 'gold' : 'ice')
    }
  }
  if (end) box(0,height/2,-11,width,height,.21,'frame','wall')
}
function screen(a, x, y, z, w, h, kind, salt) {
  a.box(x, y, z, w, h, .22, 'brass', 'metal')
  a.box(x, y, z+.122, w-.15, h-.155, .04, 'frame', 'glass')
  const draw = (u,v,p,q,key) => a.line([x+(u-.5)*w,y+(v-.5)*h,z+.15],[x+(p-.5)*w,y+(q-.5)*h,z+.15],key)
  for (let row = 0; row < 8; row++) {
    const yy = .12+row*.098
    draw(.06,yy,.94,yy,'dark')
  }
  for (let col = 0; col < 12; col++) {
    const xx=.06+col*.073
    draw(xx,.10,xx,.88,'dark')
  }
  if (kind === 'timelines') {
    for (let track = 0; track < 6; track++) {
      let xx = .081
      const yy = .21+track*.103
      for (let i = 0; i < 6; i++) {
        const len = .061 + Math.abs(Math.sin(i * 13 + track * .85 + salt)) * .076
        draw(xx,yy,xx+len,yy,track % 3 === 0 ? 'gold' : 'ice')
        draw(xx,yy+.026,xx+len,yy+.026,'frame')
        draw(xx,yy,xx,yy+.026,'frame')
        xx += len+.016
      }
    }
  } else {
    let last = .51
    for (let i=1;i<76;i++) {
      const cur = .48 + Math.sin(i*.2+salt)*Math.sin(i*1.67+salt)*.24 + Math.cos(i*.42)*.104
      draw(.06+(i-1)*.0116, last, .06+i*.0116, cur, kind === 'audio' ? 'ice' : 'gold')
      last = cur
    }
    draw(.06,.82,.25,.82,'ice')
    draw(.08,.76,.31,.76,'brass')
  }
}
function desk(a, x, z, w, d) {
  a.box(x,1.04,z,w,.16,d,'brass','metal')
  for (const side of [-1,1]) for (const end of [-1,1]) {
    a.box(x+side*(w/2-.1),.50,z+end*(d/2-.12),.12,1,.14,'frame','metal')
  }
  a.box(x,.85,z,w-.36,.10,d-.15,'dark','wall')
}
function rack(a,x,z,h) {
  a.box(x,h/2,z,.78,h,.72,'brass','metal')
  for(let y=.18;y<h-.09;y+=.21) {
    a.box(x,y,z+.38,.66,.14,.062,'frame','wall')
    a.line([x-.24,y,z+.414],[x+.13,y,z+.414],'dark')
    a.line([x+.21,y,z+.414],[x+.27,y,z+.414], Math.round(y*10)%3 ? 'ice' : 'gold')
  }
}
function suite(scene) {
  const a = architecture(scene)
  corridor(a,16,14,5.8,true)
  for (let x=-7.5;x<8;x+=.46) {
    const b = .32 + .17*Math.sin(x*3.1)
    a.box(x,3.1,-10.80,.19,4.65,b,'frame','warm')
  }
  for (const x of [-6.6,6.6]) {
    a.box(x,2.8,-10.1,1.40,3.7,.36,'brass','metal')
    for (let y=1.4;y<4.48;y+=.56) a.circle(x,y,-9.9,.194,'frame',20)
  }
  a.text('A / POST','MO JOBS   /   EDIT SUITE',-.2,4.63,-10.44,4.7,1.04)
  a.text('DELIVERY','QC / EXPORTS / ARCHIVE',-5.65,3.28,-4.4,2.82,.62,'#ffd59b')
  desk(a,-.1,-5.28,6.9,2.17)
  for(let i=0;i<3;i++){
    const x=-2.34+i*2.27
    a.box(x,1.46,-5.86,.14,.65,.22,'frame','metal')
    screen(a,x,2.26,-5.82,2.18,1.28,i===1?'timelines':'scope',i+2)
    a.box(x,1.16,-4.62,1.02,.04,.38,'brass','wall')
    for(let q=0;q<12;q++) a.line([x-.47+q*.083,1.19,-4.78],[x-.47+q*.083,1.19,-4.47],'frame')
    for(let q=0;q<5;q++) a.line([x-.47,1.19,-4.78+q*.077],[x+.45,1.19,-4.78+q*.077],'frame')
  }
  a.box(.04,.83,-3.05,1.14,.24,.95,'brass','seat')
  a.box(.04,1.41,-2.68,1.07,.98,.15,'frame','seat')
  a.box(.04,.47,-3.08,.16,.69,.18,'frame','metal')
  for(const z of [-2.56,-3.52]) a.box(.04,.10,z,1.08,.09,.12,'frame','metal')
  desk(a,3.47,-.78,3.05,1.35)
  a.box(3.47,1.21,-.63,2.74,.15,1.06,'brass','metal',0,.15)
  for(let i=0;i<17;i++) {
    const x=2.19+i*.16
    a.line([x,1.30,-.97],[x,1.23,-.30],'ice')
    a.box(x,1.33,-.57+Math.sin(i*.87)*.22,.10,.056,.12,'gold','wall')
    a.box(x,1.38,-1.02,.07,.045,.09,i%4===0?'gold':'ice','metal')
  }
  screen(a,3.54,1.78,-1.42,1.66,.78,'audio',8)
  a.text('MIX','DIALOGUE / MUSIC / FX',3.53,2.83,-1.59,1.94,.43)
  for(let i=0;i<3;i++) rack(a,-6.61+i*.82,-4.85,2.87-.23*i)
  desk(a,-5.66,-3.55,2.62,1.03)
  screen(a,-5.58,1.88,-3.80,2.1,1.14,'timelines',5)
  for(const z of [-7.8,-5.8,-3.8,-1.8,.2,2.2]) {
    a.line([6.3,.04,z],[7.0,.04,z],'gold')
    a.line([-7.0,.04,z],[-6.3,.04,z],'gold')
  }
  return a.finish()
}
function truss(a,z,w,y) {
  a.box(0,y,z,w,.52,.62,'frame','metal')
  for(let x=-w/2;x<w/2-.1;x+=.76) {
    a.line([x,y-.265,z+.32],[x+.38,y+.265,z+.32],'brass')
    a.line([x+.38,y+.265,z+.32],[x+.76,y-.265,z+.32],'brass')
  }
}
function venue(scene) {
  const a = architecture(scene)
  corridor(a,19,15,6.9,true)
  for(const z of [-8.4,-4.4,-.4,3.6,7.6]) {
    truss(a,z,18,6.22)
    for(const x of [-8.78,8.78]) {
      a.box(x,2.98,z,.42,5.98,.44,'frame','metal')
      for(let y=.4;y<5.5;y+=.56) a.line([x-.2,y,z+.23],[x+.21,y+.56,z+.23],'brass')
    }
  }
  for(let x=-5.5;x<=5.7;x+=2.22) {
    a.box(x,5.4,-4.36,.49,.59,.58,'brass','metal',0,-.21)
    a.circle(x,5.24,-4.02,.19,'ice',24)
    a.line([x-.1,5.17,-3.97],[x-1.5,1.16,-7.6],'frame')
    a.line([x+.1,5.17,-3.97],[x+1.5,1.16,-7.6],'dark')
  }
  a.box(0,.78,-6.94,13.15,1.54,7.5,'brass','warm')
  for(let i=0;i<7;i++){
    const z=-2.87+i*.46
    const y=.12+i*.109
    a.box(0,y,z,3.06,2*y,.46,'brass','metal')
    a.line([-1.39,2*y+.014,z+.222],[1.39,2*y+.014,z+.222],'gold')
  }
  for(let x=-6.3;x<=6.35;x+=.47) {
    a.line([x,1.56,-10.58],[x,1.56,-3.22],'dark')
    a.line([x,1.55,-3.19],[x+.16,1.55,-3.19],'ice')
  }
  a.text('STAGE','STANDBY   /   GO',0,4.76,-10.8,4.64,1.01,'#ffd697')
  for(const x of [-6.87,6.87]) {
    for(let i=0;i<8;i++) {
      const sx=x+(i%2===0?.2:-.2)
      a.box(sx,2.94,-9.1+i*.66,.51,5.80,.15,i%2?'dark':'brass','seat')
    }
    a.box(x*1.11,2.69,-5.90,.74,5.37,.55,'frame','metal')
  }
  desk(a,3.8,1.49,2.65,1.36)
  screen(a,3.81,1.79,1.17,2.0,.92,'timelines',1)
  a.text('SHOW CALL','COMMS  /  CUE CONTROL',3.8,3.15,1.11,2.38,.57)
  for(let i=0;i<13;i++){
    a.box(2.81+i*.165,1.17,1.78,.104,.073,.27,i%4===0?'ice':'gold','metal')
  }
  for(let i=0;i<8;i++) {
    const x=-7.4+(i%3)*1.25, z=1.6+Math.floor(i/3)*1.11
    a.box(x,.49,z,1.07,.94,.86,'brass','metal')
    a.box(x,.52,z+.46,.37,.2,.07,'frame','wall')
    a.line([x-.46,.90,z+.44],[x+.46,.90,z+.44], 'ice')
  }
  for(let x=-7.8;x<8;x+=1.07) {
    a.box(x,.42,8.6,.73,.82,.62,'frame','seat')
    a.box(x,.98,8.29,.73,.64,.16,'frame','seat')
  }
  for(const x of [-6.96,6.96]) {
    for(let z=-10;z<13;z+=.64) a.line([x,.032,z],[x,.032,z+.37],'gold')
  }
  return a.finish()
}

function atmosphere(scene, isVenue) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const fade = ctx.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#ffffff')
  fade.addColorStop(.13,'#ffffffd0')
  fade.addColorStop(.41,'#ffffff2c')
  fade.addColorStop(1,'#ffffff00')
  ctx.fillStyle = fade
  ctx.fillRect(0,0,64,64)
  const map = new T.CanvasTexture(canvas)
  const particles = []
  for (let i = 0; i < 145; i++) {
    particles.push(Math.sin(i*41.71)*8.2, .18+(Math.sin(i*23.8)*.5+.5)*5.8, Math.cos(i*18.33)*11)
  }
  const geometry = new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(particles,3))
  const dust = new T.Points(geometry,new T.PointsMaterial({color:0xe6b478, size:.075, transparent:true, map, blending:T.AdditiveBlending, depthWrite:false, opacity:.53}))
  scene.add(dust)
  const lamps = (isVenue ? [[-3.3,5.2,-4.03],[1.1,5.2,-4.03],[3.34,5.2,-4.03],[5.55,5.2,-4.03],[-7,1.11,2.39]] : [[-2.35,2.92,-5.68],[2.18,2.92,-5.68],[3.55,2.18,-1.25],[0,5.56,-3.8],[-5.45,2.44,-3.67]])
  const flares = lamps.map((p,i)=>{
    const sprite = new T.Sprite(new T.SpriteMaterial({map, color: i%3 === 0 ? 0xf1ad68 : 0x63bcff, transparent:true, blending:T.AdditiveBlending, depthWrite:false, opacity:.23}))
    sprite.position.set(...p)
    sprite.scale.set(.9,.65,1)
    scene.add(sprite)
    return sprite
  })
  return { dust, flares }
}

function workControls(scene, isVenue) {
  if (isVenue) {
    const haze = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { power:{value:.23}, tint:{value:new T.Color(0x83c9f5)} },
      vertexShader: `varying vec3 point; varying vec3 normalOut; varying vec2 axis;
        void main() {
          vec4 v=modelViewMatrix*vec4(position,1.0);
          point=v.xyz; normalOut=normalMatrix*normal; axis=uv;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader: `uniform float power; uniform vec3 tint;
        varying vec3 point; varying vec3 normalOut; varying vec2 axis;
        void main() {
          float facing=pow(abs(dot(normalize(-point),normalize(normalOut))),2.1);
          float fade=smoothstep(0.0,0.33,axis.y)*(0.48+axis.y*0.52);
          gl_FragColor=vec4(tint,power*facing*fade);
          #include <colorspace_fragment>
        }`,
    })
    const ceiling = new T.Vector3()
    const floor = new T.Vector3()
    const axis = new T.Vector3(0,1,0)
    const spill = new T.SpotLight(0x91d1ff,25,19,.72,.69,1.5)
    spill.position.set(2.9,5.24,-4.1)
    spill.target.position.set(1.1,1.6,-8.5)
    scene.add(spill,spill.target)
    for (let i=0;i<5;i++) {
      const x=-5.5+i*2.22
      ceiling.set(x,5.25,-4.06)
      floor.set(x*.83,1.62,-7.0-(i%2)*1.24)
      const direction = ceiling.clone().sub(floor)
      const beam = new T.Mesh(new T.ConeGeometry(.92+(i%2)*.30,direction.length(),28,1,true),haze)
      beam.position.copy(ceiling).lerp(floor,.5)
      beam.quaternion.setFromUnitVectors(axis,direction.normalize())
      scene.add(beam)
    }
    return (_id,value)=>{
      haze.uniforms.power.value=.07+value*.42
      spill.intensity=5+value*75
    }
  }
  const material = new T.MeshBasicMaterial({color:0xffd29a})
  const playhead = new T.Mesh(new T.PlaneGeometry(.017,.91),material)
  playhead.position.set(-.07,2.24,-5.655)
  scene.add(playhead)
  const meter = new T.Mesh(new T.PlaneGeometry(.026,.54),new T.MeshBasicMaterial({color:0x64edfa}))
  meter.position.set(4.26,1.76,-1.26)
  scene.add(meter)
  return (id,value)=>{
    if(id==='edit')playhead.position.x=-1.03+value*1.91
    if(id==='sound'){
      const scale=.08+value*.92
      meter.scale.y=scale
      meter.position.y=1.49+scale*.27
    }
  }
}

export function mountWorkplace({canvas, stage, type, onActive, onProjection}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
  renderer.setClearColor(0x080d14)
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x0b1421,.039)
  const camera = new T.PerspectiveCamera(53,1,.1,61)
  const plans = POINTS[type]
  const isVenue = type === 'venue'
  const lines = isVenue ? venue(scene) : suite(scene)
  const {dust, flares} = atmosphere(scene,isVenue)
  const practise = workControls(scene,isVenue)
  const pale = new T.DirectionalLight(0xb4e8ff,1.43)
  pale.position.set(-2.4,6,8)
  const orange = new T.PointLight(0xff9b5b,24,22,1.85)
  orange.position.set(5.0,4.0,3)
  scene.add(new T.HemisphereLight(0x7a9ac0,0x2e2428,2.05),pale,orange)
  const eye = V(plans.entry.eye), look = V(plans.entry.look)
  const q = new T.Vector3()
  const aim = new T.Vector3()
  const target = new T.Vector2()
  const offset = new T.Vector2()
  let selected = 'entry', pointer = null, raf = 0, last = 0, range = {width:1,height:1}, onscreen = true
  let primed = false

  function draw(ms) {
    raf = 0
    if (!onscreen || document.hidden || renderer.getContext().isContextLost()) return
    const dt = Math.min((ms-last)/1000,.07) || .016
    last = ms
    const snap = reduced.matches ? 1 : 1-Math.exp(-4.5*dt)
    const time = reduced.matches ? 0 : ms/1000
    const {eye:e,look:l} = plans[selected]
    const portrait = range.width < 650
    eye.lerp(q.set(e[0]+(portrait?.12:0),e[1]+(portrait?.24:0),e[2]+(portrait?1.18:0)),snap)
    look.lerp(q.set(l[0],l[1]+(portrait?.82:0),l[2]),snap)
    offset.lerp(target,snap)
    camera.position.copy(eye)
    if (primed && selected === 'entry' && !reduced.matches) camera.position.y += Math.sin(time*.55)*.075
    camera.lookAt(aim.set(look.x+offset.x,look.y+offset.y,look.z))
    camera.updateMatrixWorld()
    if(camera.aspect > .94) camera.setViewOffset(range.width,range.height, -Math.round(range.width*.13),0,range.width,range.height)
    else camera.clearViewOffset()
    if (!reduced.matches) {
      lines.ice.material.opacity = .82+Math.sin(time*2.1)*.09
      lines.gold.material.opacity = .78+Math.sin(time*2.7)*.095
      dust.position.y = Math.sin(time*.32)*.20
      dust.rotation.y = Math.sin(time*.17)*.13
      flares.forEach((s,i)=>{s.material.opacity=.22+Math.sin(time*1.8+i*1.5)*.05})
    }
    renderer.render(scene,camera)
    for (const [id,p] of Object.entries(plans)) {
      if (!p.anchor) continue
      q.set(...p.anchor).project(camera)
      onProjection(id,(q.x*.5+.5)*range.width,(-q.y*.5+.5)*range.height,q.z<1 && q.x>-.94 && q.x<.94 && q.y>-.84 && q.y<.78)
    }
    if(!primed){ primed=true; onActive(true) }
    if(!reduced.matches) request()
  }
  function request() { if (!raf) raf=requestAnimationFrame(draw) }
  function size() {
    range = {width:Math.max(1,canvas.clientWidth),height:Math.max(1,canvas.clientHeight)}
    camera.aspect = range.width/range.height
    camera.fov = range.width < 650 ? 65 : 53
    camera.updateProjectionMatrix()
    renderer.setSize(range.width,range.height,false)
    request()
  }
  function clearPointer(e) { if (pointer && (pointer.id === e.pointerId || e.type === 'lostpointercapture')) pointer=null }
  canvas.addEventListener('pointerdown',e=>{
    if (reduced.matches || e.button !== 0) return
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!pointer || pointer.id!==e.pointerId) return
    target.x=T.MathUtils.clamp(target.x-(e.clientX-pointer.x)*.023,-3.5,3.5)
    target.y=T.MathUtils.clamp(target.y+(e.clientY-pointer.y)*.013,-1.65,1.55)
    pointer.x=e.clientX
    pointer.y=e.clientY
    request()
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,clearPointer)
  canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); onActive(false); primed=false })
  canvas.addEventListener('webglcontextrestored',request)
  new ResizeObserver(size).observe(canvas)
  new IntersectionObserver(([entry])=>{onscreen=entry.isIntersecting; if(onscreen)request()}).observe(stage)
  document.addEventListener('visibilitychange',request)
  reduced.addEventListener('change',()=>{ if(reduced.matches)target.set(0,0); request() })
  size()
  return {
    practice(id,value) { practise(id,value); request() },
    select(id) {
      if (!plans[id]) return
      selected=id
      target.set(0,0)
      request()
    },
  }
}
