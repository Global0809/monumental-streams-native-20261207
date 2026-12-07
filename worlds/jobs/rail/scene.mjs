// Adapted from the author-supplied Eightythree homepage snapshot.
import { installCareerEnvironments, updateCareerEnvironments } from './career-environments.mjs';
const clamp=(v, a=0, b=1)=> Math.min(b, Math.max(a, v));
const ramp=(s, a, b)=> clamp((s - a) / (b - a));
const lerp=(a, b, t)=> a + (b - a) * t;
const pw=(K, t)=> { for (let i=1; i < K.length; i++) if(t <=K[i][0]){ const [a, va]=K[i - 1], [b, vb]=K[i]; return lerp(va, vb, clamp((t - a) / (b - a))); } return K[K.length - 1][1]; };
const sm=(K, t)=> { for (let i=1; i < K.length; i++) if(t <=K[i][0]){ const [a, va]=K[i - 1], [b, vb]=K[i], u=clamp((t - a) / (b - a)); return lerp(va, vb, u * u * (3 - 2 * u)); } return K[K.length - 1][1]; };
const UMAX=2560;
const UW=[[0, 0], [905, 905], [965, 1060], [1265, 1360], [1325, 1540], [2345, 2560]];
const STOPS=[460, 820, 1155, 1465, 1895], DWELL=95, SC=.78;
const DW=(()=> { const k=[[0, 0]]; let off=0; STOPS.forEach(r=> { k.push([(r - 3) * SC + off, r - 3]); off +=DWELL; k.push([(r + 3) * SC + off, r + 3]); });k.push([2345 * SC + off, 2345]); return k; })();
const STOPU=STOPS.map(r=> pw(UW, r));
const SNAP=STOPS.map((r, i)=> r * SC + i * DWELL + DWELL / 2);
const XK=[[0, -258], [26, -258], [62, -246], [104, -205], [239, 10], [322, 225], [374, 292], [447, 302], [520, 312], [560, 330], [610, 520], [650, 620], [700, 860], [740, 960], [800, 1050], [860, 1140], [900, 1300], [940, 1560], [990, 1820], [1040, 2120], [1090, 2420], [1140, 2680], [1190, 2880], [1240, 2990], [1290, 3090], [1325, 3260], [1360, 3380], [1400, 3540], [1450, 3820], [1500, 4150], [1550, 4480], [1600, 4760], [1650, 4960], [1700, 5120], [1740, 5380], [1780, 5650], [1820, 5820], [1870, 6150], [1920, 6500], [1970, 6820], [2020, 7080], [2070, 7260], [2120, 7420], [2160, 7600], [2200, 7800], [2240, 7990], [2290, 8260], [2340, 8500], [2390, 8680], [2440, 8790], [2490, 8840], [2560, 8850]];
const TK=[[0, 0], [2380, 0], [2450, 1], [2560, 1]];
const HB=[9120, -40];
const RK=[[0, 0], [2030, 0], [2100, 1], [2190, 1], [2228, 0], [2560, 0]];
const RT=[7780, -253];
const SK=[[0, 0], [1600, 0], [1670, 1], [1698, 1], [1745, 0], [1780, 0]];
const PAL=[5300, 250];
const CK=[[0, 0], [1170, 0], [1240, 1], [1268, 1], [1318, 0], [1360, 0]];
const DK=[[0, .42], [60, .42], [100, .2], [130, 1], [192, 1], [244, 0], [322, 0], [390, .88], [540, .88], [600, 0], [940, 0]];
const AK=[[0, 0], [745, 0], [812, 1], [838, 1], [890, 0], [940, 0]];
const KMK=[[-258, 0], [312, .6], [530, .9], [1050, 2.1], [1560, 4.2], [3380, 13.4], [5650, 25.6], [7800, 36.8], [8850, 40]];
const PRK=[[-258, 0], [304, 16.666], [1080, 33.333], [3010, 50], [5056, 66.666], [7388, 83.333], [8850, 100]];
const ARENA=[1050, 140];
const ENGR=['MO 05 · NEXT STOP', 'LONDON · CAREERS', 'FIND · BUILD', 'MO JOBS · EXPLORE', 'ON THE LINE', 'NEXT · MOVE'];
const THREE_URL='./vendor/three@0.160.0/build/three.module.js';
export class RailScene {
state={ sound: false };
constructor(root, { onFailure, onStop } = {}) {
  this.rootRef = { current: root };
  this.canvasRef = { current: root.querySelector("#rail-canvas") };
  this.props = {};
  this.onFailure = onFailure;
  this.onStop = onStop;
}
forceUpdate() {
  const glow = this.rootRef.current.querySelector("[data-rail-glow]");
  if (glow) glow.style.opacity = this.comp ? "0" : ".32";
}
setState(update) {
  Object.assign(this.state, update);
  this.rootRef.current.querySelectorAll("[data-rail-sound]").forEach(button => {
    button.textContent = this.state.sound ? "SOUND: ON" : "SOUND: OFF";
    button.setAttribute("aria-pressed", String(this.state.sound));
  });
}
clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
londonTime(date, format = "short") {
  const time = this.clock.format(date);
  return format === "long" ? time : time.slice(0, 5);
}
setupFlaps(){
const r=this.rootRef.current; if(!r) return;
const d=new Date(), dep=new Date(d.getTime() + 60000);
const clks=r.querySelectorAll('[data-clock]'); if(clks.length){ const upd=()=> { const n=new Date(); clks.forEach(c=> { c.textContent=this.londonTime(n); });}; upd(); this.clkI=setInterval(upd, 10000); }
this.flaps=[]; this.lateFlaps=[];
r.querySelectorAll('[data-flap]').forEach((el, idx)=> {
const ret=new Date(d.getTime() + 83 * 60000); let txt=el.dataset.flap==='dep' ? this.londonTime(dep):el.dataset.flap==='arr' ? this.londonTime(d):el.dataset.flap==='ret' ? this.londonTime(ret):el.textContent.trim();
el.textContent=''; el.style.cssText='display:flex;flex-wrap:wrap;gap:4px 2px';
let grp=null; const mk=()=> { grp=document.createElement('span'); grp.style.cssText='display:inline-flex;gap:2px;white-space:nowrap'; el.appendChild(grp); };
mk();
el._cells=[...txt].map(ch=> { const c=document.createElement('span'); c.style.cssText="display:inline-block;min-width:.74em;padding:4px 1px 3px;text-align:center;background:linear-gradient(180deg,#1b2029 0 49%,#06070a 49% 53%,#151920 53%);color:#f3e3c2;font:500 " + (el.dataset.size==='lg' ? 'clamp(15px,1.9vw,22px)':'clamp(10px,1.2vw,13px)') + "/1 'IBM Plex Mono',monospace;letter-spacing:0;transform-origin:50% 50%"; c.textContent='\u00a0'; grp.appendChild(c); if(ch===' ') mk(); return c; });
if(el.dataset.flap==='status') (this.flapStatusL=this.flapStatusL||[]).push(el);
if(el.dataset.late) this.lateFlaps.push([el, txt]); else setTimeout(()=> this.flapTo(el, txt), 300 + idx * 180);
});
const CH='ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789:+ ';
this.flapI=setInterval(()=> {
let clicks=0;
this.flaps=this.flaps.filter(f=> { if(f.n-- > 0){ f.c.textContent=CH[(Math.random() * CH.length) | 0]; if(f.c.animate) f.c.animate([{ transform: 'perspective(80px) rotateX(0deg)' }, { transform: 'perspective(80px) rotateX(-75deg)' }, { transform: 'perspective(80px) rotateX(0deg)' }], { duration: 52 });clicks++; return true; } f.c.textContent=f.ch; return false; });
if(clicks&&this.ac&&this.state.sound) this.tick3(Math.min(1, clicks / 6));
}, 55);
}
flapTo(el, txt){ el._t=txt; el._cells.forEach((c, i)=> { const ch=txt[i]||' '; if(c.textContent===ch) return; this.flaps.push({ c, ch: ch===' ' ? '\u00a0':ch, n: 3 + ((Math.random() * 12) | 0) + i % 4 });});}
componentDidMount(){
this.setupFlaps();
{ const up=()=> { const n=new Date(); (this.rootRef.current ? this.rootRef.current.querySelectorAll('[data-clocks]'):[]).forEach(c=> { c.textContent=this.londonTime(n, "long"); });}; up(); this.secI=setInterval(up, 1000); if(!matchMedia('(prefers-reduced-motion: reduce)').matches) this.rootRef.current.querySelectorAll('[data-ticker]').forEach(tk=> tk.animate&&tk.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 32000, iterations: Infinity })); }
this.ldP=0; this.ldSet=p => { this.ldP=Math.max(this.ldP, p); const b=this.q('[data-ld-bar]'), t=this.q('[data-ld-train]'), pc=this.q('[data-ld-pct]'); if(b) b.style.transform='scaleX(' + this.ldP + ')'; if(t) t.style.left=(this.ldP * 100) + '%'; if(pc) pc.textContent=String(Math.round(this.ldP * 100)).padStart(2, '0') + ' %'; };
this.ldI=setInterval(()=> this.ldSet(this.ldP + (.86 - this.ldP) * .08), 120); this.ldT0=performance.now();
import(THREE_URL).then(three => {
  this.ldSet(.6);
  this.init(three);
}).catch(error => {
  this.componentWillUnmount();
  this.onFailure?.(error);
});
}
componentWillUnmount(){
  clearInterval(this.ldI); clearInterval(this.secI); clearInterval(this.flapI); clearInterval(this.clkI);
  clearTimeout(this.snapT); cancelAnimationFrame(this.raf);
  this.ac?.close().catch(() => {});
  removeEventListener("resize", this.onResize); removeEventListener("scroll", this.onScroll);
  this.rootRef.current.removeEventListener("click", this.onSum, true);
  this.rootRef.current.removeEventListener("click", this.onGo);
  this.comp?.dispose(); this.bloom?.dispose();
  this.scene?.traverse(object => {
    for (const material of [object.material].flat()) {
      material?.map?.dispose(); material?.dispose();
    }
    object.geometry?.dispose();
  });
  this.renderer?.dispose();
}
q(s){ return this.rootRef.current&&this.rootRef.current.querySelector(s); }
accent(){ return this.props.accent||'#f0c48a'; }
init(T){
this.T=T;
const cv=this.canvasRef.current;

this.low=matchMedia('(max-width: 820px)').matches||(navigator.hardwareConcurrency||8) <=4||(navigator.deviceMemory||8) <=4; const R=this.renderer=new T.WebGLRenderer({ canvas: cv, antialias: !this.low, alpha: true, powerPreference: 'high-performance' });R.setPixelRatio(this.low ? 1:Math.min(1.75, devicePixelRatio||1));
const scene=this.scene=new T.Scene(); scene.fog=new T.Fog(0x07080b, 280, 1900);
const cam=this.cam=new T.PerspectiveCamera(56, 1, .5, 4000);
this.build(T, scene);
this.onResize=()=> { R.setSize(innerWidth, innerHeight, false); cam.aspect=innerWidth / innerHeight; cam.fov=innerWidth < innerHeight ? 72:56; cam.updateProjectionMatrix(); };
addEventListener('resize', this.onResize); this.onResize();
if((this.props.leuchten ?? true)&&!this.low) Promise.all([import('./vendor/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js'), import('./vendor/three@0.160.0/examples/jsm/postprocessing/RenderPass.js'), import('./vendor/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js'), import('./vendor/three@0.160.0/examples/jsm/postprocessing/OutputPass.js')]).then(([E, RP, UB, OP])=> {
const c=new E.EffectComposer(R); c.addPass(new RP.RenderPass(scene, cam)); const b=new UB.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .16, .25, .62); c.addPass(b); c.addPass(new OP.OutputPass());
c.setPixelRatio(R.getPixelRatio()); c.setSize(innerWidth, innerHeight); this.comp=c; this.bloom=b; const r0=this.onResize; removeEventListener('resize', r0); this.onResize=()=> { r0(); c.setSize(innerWidth, innerHeight); }; addEventListener('resize', this.onResize); this.forceUpdate();
}).catch(()=> {});
this.onScroll=()=> { clearTimeout(this.snapT); this.snapT=setTimeout(()=> { const vh=innerHeight / 100, r=scrollY / vh; let best=null; SNAP.forEach(p=> { if(Math.abs(p - r) < 38&&(best===null||Math.abs(p - r) < Math.abs(best - r))) best=p; });if(best!==null&&Math.abs(best - r) * vh > 3) scrollTo({ top: best * vh, behavior: 'smooth' });}, 110); };
addEventListener('scroll', this.onScroll, { passive: true });
{ const root=this.rootRef.current, go=i => { const vh=innerHeight / 100, n=+i; const y=n===0 ? 0:n >=6 ? document.documentElement.scrollHeight:SNAP[n - 1] * vh; scrollTo({ top: y, behavior: 'auto' });};
this.onSum=ev=> { const sm=ev.target.closest&&ev.target.closest('[data-direct] summary'); if(!sm){ this.rootRef.current&&this.rootRef.current.querySelectorAll('[data-direct] details[open]').forEach(d=> { if(!d.contains(ev.target)) d.open=false; });return; } ev.preventDefault(); ev.stopPropagation(); const d=sm.parentNode; d.open = !d.open; }; this.rootRef.current.addEventListener('click', this.onSum, true);
this.onGo = event => {
  const button = event.target.closest("[data-go],[data-skip],[data-rail-return],[data-rail-sound]");
  if (!button) return;
  event.preventDefault();
  if (button.hasAttribute("data-rail-sound")) { this.toggleSound(); return; }
  if (button.hasAttribute("data-rail-return")) { scrollTo({ top: 0, behavior: "smooth" }); return; }
  const stop = button.hasAttribute("data-skip") ? 6 : Number(button.dataset.go);
  go(stop);
  this.keyboardStop = event.detail === 0 ? {stop, button} : null;
};
root.addEventListener("click", this.onGo);
const address = new URL(location.href);
const stop = Number(address.searchParams.get("stop"));
if (Number.isInteger(stop) && stop >= 1 && stop <= 7) go(stop - 1);
}
{ clearInterval(this.ldI); this.ldSet(1); const l=this.q('[data-loading]'), w=this.q('[data-ld-word]'), wait=Math.max(0, 900 - (performance.now() - this.ldT0)); setTimeout(()=> { if(w){ w.textContent='Departing.'; w.style.color='#f0c48a'; } setTimeout(()=> { if(l){ l.style.opacity=0; l.style.visibility='hidden'; }}, 650); }, wait); }
this.el={ board2: this.q('[data-board2]'), rt: this.q('[data-lbl="rt"]'), rtTime: this.q('[data-rt-time]'), gehry: this.q('[data-lbl="gehry"]'), benrath: this.q('[data-lbl="benrath"]'), bayer: this.q('[data-lbl="bayer"]'), p: [0, 1, 2, 3, 4, 5, 6, 7].map(i=> this.q(`[data-panel="${i}"]`)), arena: this.q('[data-lbl="arena"]'), km: this.q('[data-km]'), kmh: this.q('[data-kmh]'), prog: this.q('[data-prog]'), train: this.q('[data-train]'), dom: this.q('[data-lbl="dom"]'), lock: this.q('[data-lbl="lock"]'), engr: this.q('[data-engr]'), board: this.q('[data-board]') };
this.cx=XK[0][1]; this.lx=this.cx; this.v=0; this.lt=performance.now(); this.look=new T.Vector3(); this.lookInit=false; this.lockI=0; this.lockT=0; this.flashT=0;
let fr=0, lastY=-1, still=0; const loop=()=> { this.raf=requestAnimationFrame(loop); if(document.hidden) return; const y=scrollY; if(y!==lastY){ lastY=y; still=0; } else still++; fr++; const every=still > 90 ? (this.low ? 6:3):(this.low ? 2:1); if(fr % every) return; this.tick(); }; loop();
}
path(s){
if(s <=680) return { x: s, z: 6, hx: 1, hz: 0 };
if(s >=860) return { x: s, z: -40, hx: 1, hz: 0 };
const q=(s - 680) / 180, z=6 - 46 * q * q * (3 - 2 * q), d=-46 * 6 * q * (1 - q) / 180, l=Math.hypot(1, d);
return { x: s, z, hx: 1 / l, hz: d / l };}
squeal(time){ const ac=this.ac, o=ac.createOscillator(), lfo=ac.createOscillator(), lg=ac.createGain(), g=ac.createGain(); o.frequency.value=2650; lfo.frequency.value=6; lg.gain.value=40; lfo.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(.005, time + .4); g.gain.setValueAtTime(.005, time + 1.6); g.gain.exponentialRampToValueAtTime(.0003, time + 2.6); o.connect(g).connect(this.fx); o.start(time); lfo.start(time); o.stop(time + 2.7); lfo.stop(time + 2.7); }
horn(time){ const ac=this.ac, lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=520; const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(.05, time + .25); g.gain.setValueAtTime(.05, time + 1.8); g.gain.exponentialRampToValueAtTime(.0005, time + 2.8); lp.connect(g).connect(this.fx); [98, 147, 196.5].forEach((f, i)=> { const o=ac.createOscillator(); o.type='sawtooth'; o.frequency.value=f; const og=ac.createGain(); og.gain.value=[1, .6, .25][i]; o.connect(og).connect(lp); o.start(time); o.stop(time + 2.9); });}
chirp(time, a){ const ac=this.ac, f=4300 + Math.random() * 500; for (let k=0; k < 3; k++){ const t0=time + k * .045, o=ac.createOscillator(); o.frequency.value=f; const g=ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.0035 * a, t0 + .008); g.gain.exponentialRampToValueAtTime(.0002, t0 + .035); o.connect(g).connect(this.fx); o.start(t0); o.stop(t0 + .04); }}
whoosh(time, a){ const ac=this.ac, s=ac.createBufferSource(); s.buffer=this.white; const bp=ac.createBiquadFilter(); bp.type='bandpass'; bp.Q.value=.9; bp.frequency.setValueAtTime(2200, time); bp.frequency.exponentialRampToValueAtTime(700, time + .22); const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(a, time + .03); g.gain.exponentialRampToValueAtTime(.0005, time + .24); s.connect(bp).connect(g).connect(this.master); s.start(time, Math.random()); s.stop(time + .26); }
beep(time, a){ const ac=this.ac; [0, .32].forEach(d=> { const o=ac.createOscillator(); o.type='square'; o.frequency.value=988; const lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1800; const g=ac.createGain(); g.gain.setValueAtTime(0, time + d); g.gain.linearRampToValueAtTime(.018 * a, time + d + .01); g.gain.setValueAtTime(.018 * a, time + d + .16); g.gain.exponentialRampToValueAtTime(.0003, time + d + .2); o.connect(lp).connect(g).connect(this.fx); o.start(time + d); o.stop(time + d + .22); });}
kick(time, a){ const ac=this.ac, o=ac.createOscillator(), g=ac.createGain(), lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=180; o.frequency.setValueAtTime(110, time); o.frequency.exponentialRampToValueAtTime(42, time + .14); g.gain.setValueAtTime(a, time); g.gain.exponentialRampToValueAtTime(.0005, time + .32); o.connect(lp).connect(g).connect(this.master); o.start(time); o.stop(time + .35); }
build(T, scene){
const A={ hall: [], city: [], water: [], rail: [] };
const P={ lamps: [], win: [], locks: [], spark: [], stars: [] };
let seed=83; const rnd=()=> { seed=(seed * 16807) % 2147483647; return seed / 2147483647; };
const seg=(a, p, q)=> a.push(p[0], p[1], p[2], q[0], q[1], q[2]);
const poly=(a, pts, c)=> { for (let i=0; i < pts.length - 1; i++) seg(a, pts[i], pts[i + 1]); if(c) seg(a, pts[pts.length - 1], pts[0]); };
const box=(a, x0, y0, z0, x1, y1, z1)=> { const c=[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; for (let i=0; i < 4; i++){ const p=c[i], q=c[(i + 1) % 4]; seg(a, [p[0], y0, p[1]], [q[0], y0, q[1]]); seg(a, [p[0], y1, p[1]], [q[0], y1, q[1]]); seg(a, [p[0], y0, p[1]], [p[0], y1, p[1]]); }};
const H=A.hall;
for (let x=-300; x <=-40; x +=12){ const p=[]; for (let i=0; i <=18; i++){ const z=-40 + i / 18 * 80; p.push([x, 6 + 19 * Math.sqrt(Math.max(0, 1 - (z / 40) ** 2)), z]); } poly(H, p); seg(H, [x, 0, -40], [x, 6, -40]); seg(H, [x, 0, 40], [x, 6, 40]); }
for (let i=0; i <=18; i +=2){ const z=-40 + i / 18 * 80; seg(H, [-300, 6 + 19 * Math.sqrt(Math.max(0, 1 - (z / 40) ** 2)), z], [-40, 6 + 19 * Math.sqrt(Math.max(0, 1 - (z / 40) ** 2)), z]); }
[0, 12, -24, 24, -12].forEach(zc=> { box(H, -300, 0, zc - 3.4, -60, .9, zc + 3.4); for (let x=-290; x < -60; x +=14){ seg(H, [x, .9, zc], [x, 4.6, zc]); P.lamps.push(x, 4.8, zc); }});
for (let c=0; c < 8; c++){ const x0=-292 + c * 25.5, x1=x0 + 24.5; box(H, x0, .6, -7.6, x1, 4.4, -4.4); seg(H, [x0, 2.4, -4.4], [x1, 2.4, -4.4]); seg(H, [x0, 3.7, -4.4], [x1, 3.7, -4.4]); for (let x=x0 + 2; x < x1; x +=2.6){ seg(H, [x, 2.4, -4.4], [x, 3.7, -4.4]); if(rnd() < .7) P.win.push(x + 1.3, 3.05, -4.3); }}
const Rl=A.rail;
[-30, -18, -6, 6, 18, 30].forEach(z=> { const x1=z===6 ? 680:(z===-6||z===18) ? 690:-20; seg(Rl, [-300, .15, z - .72], [x1, .15, z - .72]); seg(Rl, [-300, .15, z + .72], [x1, .15, z + .72]); });
seg(Rl, [-300, 6.2, 6], [680, 6.2, 6]);
for (let x=-30; x < 680; x +=45){ seg(Rl, [x, 0, 10.6], [x, 7.6, 10.6]); seg(Rl, [x, 7, 10.6], [x, 7, 5.2]); seg(Rl, [x, 7, 6], [x, 6.2, 6]); }
{ const pp=(s, o)=> { const q=this.path(s); return [q.x - q.hz * o, q.z + q.hx * o]; }, line=(o, y)=> { const a=[]; for (let s=680; s <=9400; s +=5){ const [x, z]=pp(s, o); a.push([x, y, z]); } poly(Rl, a); };
line(-.72, .15); line(.72, .15); line(0, 6.2);
for (let s=700; s <=8380; s +=45){ const [ax, az]=pp(s, 4.6), [bx, bz]=pp(s, -.8), [cx2, cz2]=pp(s, 0); seg(Rl, [ax, 0, az], [ax, 7.6, az]); seg(Rl, [ax, 7, az], [bx, 7, bz]); seg(Rl, [cx2, 7, cz2], [cx2, 6.2, cz2]); }}
for (let x=175; x < 527; x += 2.2) P.locks.push(x, .86 + rnd() * .35, 17.65);
const W=A.water, WV=[];
for (let x=178; x < 525; x +=11) for (let z=-700; z < 700; z +=10) WV.push(x, -14, z, x, -14, z + 10);
for (let z=-600; z <=600; z +=26) for (let x=174; x < 526; x +=8) WV.push(x, -14, z, x + 8, -14, z);
this.waterBase=WV.slice();
[172, 528].forEach(x=> { seg(W, [x, -12, -900], [x, -12, 900]); seg(W, [x + (x < 300 ? -6:6), -9, -900], [x + (x < 300 ? -6:6), -9, 900]); for (let z=-900; z <=900; z +=20) seg(W, [x, -12, z], [x + (x < 300 ? -6:6), -9, z]); });
for (let i=0; i < 900; i++){ const x=172 + rnd() * 360, z=-500 + rnd() * 1000; P.spark.push(x, -13.9, z); }
const RS=[];
for (let x=176; x <=526; x +=18){ RS.push([x, 19, 1, .82, .55]); RS.push([x, -24.5, 1, .85, .62]); P.lamps.push(x, 1.4, 19); }
for (let z=-520; z <=520; z +=26){ if(Math.abs(z) < 40) continue; RS.push([168, z, .9, .7, .45]); RS.push([532, z, .75, .8, 1]); P.lamps.push(166, -8.6, z, 534, -8.6, z); }
this.RS=RS;
const C=A.city;
for (let i=0; i < 230; i++){
const x=-800 + rnd() * 1650, z=-900 + rnd() * 1800, w=14 + rnd() * 26, d=14 + rnd() * 26, h=10 + rnd() ** 2 * 50;
if(x > 150&&x < 550) continue; if(x > 540&&x < 900&&z + d > -90&&z < 40) continue; if(Math.abs(z) < 60&&x < 600) continue; if(x > -190&&x < 30&&z > 140&&z < 280) continue;
if(Math.hypot(x + 90, z - 200) < 120) continue;
if(Math.hypot(x - 610, z - 70) < 55||Math.hypot(x - 650, z + 170) < 40||Math.hypot(x - ARENA[0], z - ARENA[1]) < 150) continue;
box(C, x, -8, z, x + w, -8 + h, z + d);
for (let k=0; k < 6; k++){ const f=rnd(); P.win.push(f < .5 ? x + rnd() * w:x + (rnd() < .5 ? 0:w), -6 + rnd() * (h - 3), f < .5 ? z + (rnd() < .5 ? 0:d):z + rnd() * d); }}
for (let i=0; i < 110; i++){ const x=840 + rnd() * 900, z=-800 + rnd() * 1500, w=10 + rnd() * 22, d=10 + rnd() * 22, h=6 + rnd() ** 2 * 22; if(rnd() < (x - 840) / 1000) continue; if(z + d > -200&&z < 30) continue; if(Math.hypot(x + w / 2 - ARENA[0], z + d / 2 - ARENA[1]) < 165) continue; box(C, x, -8, z, x + w, -8 + h, z + d); for (let k=0; k < 3; k++) P.win.push(x + rnd() * w, -6 + rnd() * (h - 3), z + (rnd() < .5 ? 0:d)); }
for (const [start,end,z] of [[543,665,13],[3290,3460,-46],[5560,5730,-46],[7700,7870,-46]]) {
  box(H, start, 0, z-3, end, .9, z+3);
  [-3.4,3.4].forEach(d=> seg(H, [start,7.55,z+d], [end,7.55,z+d]));
  for (let x=start+7; x<end; x+=14) {
    poly(H, [[x,0,z],[x,7.6,z],[x,7.6,z+3.4]]);
    P.lamps.push(x,7.1,z+2.7);
  }
}
[[-52,900],[-64,960],[-76,1020]].forEach(([z,x0])=> [-.72,.72].forEach(o=> {
  seg(Rl,[x0-70,.15,-40+o],[x0,.15,z+o]);
  seg(Rl,[x0,.15,z+o],[9400,.15,z+o]);
}));
for (let i=0; i < 900; i++){ const th=rnd() * Math.PI * 2, ph=rnd() * Math.PI * .42, r=2600; P.stars.push(Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r + 60, Math.sin(th) * Math.cos(ph) * r); }
const geo=arr=> { const g=new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); return g; };
const lm=(c, o)=> new T.LineBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false });
this.mats={ hall: lm('#9aa7b4', .3), city: lm('#3b4a58', .36), water: lm('#24405a', .6), rail: lm('#c9d4da', .2) };
['hall', 'water', 'rail'].forEach(k=> scene.add(new T.LineSegments(geo(A[k]), this.mats[k])));
const city=new T.LineSegments(geo(A.city), this.mats.city); scene.add(city);
this.careerWorld=installCareerEnvironments(T, scene);
this.waterGeo=geo(this.waterBase); this.mats.wave=lm('#2f5677', .55); scene.add(new T.LineSegments(this.waterGeo, this.mats.wave));
const RN=16, rp=new Float32Array(this.RS.length * RN * 3), rc=new Float32Array(this.RS.length * RN * 3), rg=new T.BufferGeometry();
rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rg.setAttribute('color', new T.BufferAttribute(rc, 3)); this.reflGeo=rg; this.RN=RN;
const tc=document.createElement('canvas'); tc.width=tc.height=64; const tx=tc.getContext('2d'), gr=tx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); tx.fillStyle=gr; tx.fillRect(0, 0, 64, 64);
const tex=new T.CanvasTexture(tc);
const pm=(c, s, o, att=true)=> new T.PointsMaterial({ color: c, size: s, map: tex, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: att });
const pts=(arr, m)=> { const p=new T.Points(geo(arr), m); scene.add(p); return p; };
pts(P.lamps, pm('#ffd9a0', 3.2, .9));
const win=pts(P.win, pm('#ffc77a', 2.4, .6)); this.cityObj=[city, win];
pts(P.locks, pm('#e9b36a', .5, .9));
this.spark=pts(P.spark, pm('#9cc2e6', 1.6, .5));
{ const m=pm('#ffffff', 2.6, 1); m.vertexColors=true; const o=new T.Points(this.reflGeo, m); o.frustumCulled=false; scene.add(o); }
pts(P.stars, pm('#c9d4da', 2, .5, false));
this.locks=P.locks;
this.flash=new T.Points(geo(new Array(12).fill(0)), pm('#fff1d6', 2.2, 1)); scene.add(this.flash);
const label=(s, w, h, col, fill)=> { const cv=document.createElement('canvas'); cv.width=1024; cv.height=Math.round(1024 * h / w); const g=cv.getContext('2d'), tx2=new T.CanvasTexture(cv);
const draw=()=> { g.clearRect(0, 0, cv.width, cv.height); g.font=`${fill ? 500:300} ${Math.round(cv.height * .6)}px Manrope, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.shadowColor=col; g.shadowBlur=14; g.strokeStyle=col; g.fillStyle=col; if(fill){ g.lineWidth=3; g.strokeRect(6, 6, cv.width - 12, cv.height - 12); g.fillText(s, 512, cv.height / 2 + 2); }else{ g.lineWidth=2.6; g.strokeText(s, 512, cv.height / 2 + 2); } tx2.needsUpdate=true; };
draw(); if(document.fonts) document.fonts.load('300 40px Manrope').then(draw).catch(()=> {});
const m=new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx2, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); scene.add(m); return m; };
[580, 640].forEach(x=> { const m=label('OPPORTUNITY BRIDGE', 13, 1.7, '#eef2f4', true); m.position.set(x, 5.7, 13); m.rotation.y=-Math.PI / 2; });
[3330, 3440].forEach(x=> { const m=label('RÉSUMÉ STUDIO', 11, 1.1, '#eef2f4', true); m.position.set(x, 5.7, -46.5); m.rotation.y=-Math.PI / 2; });
[5600, 5710].forEach(x=> { const m=label('APPLICATION PARK', 11, 1.1, '#eef2f4', true); m.position.set(x, 5.7, -46.5); m.rotation.y=-Math.PI / 2; });
[7740, 7850].forEach(x=> { const m=label('RECRUIT DISTRICT', 11, 1.1, '#eef2f4', true); m.position.set(x, 5.7, -46.5); m.rotation.y=-Math.PI / 2; });
this.cityObj.forEach(o=> o.visible=this.props.showCity ?? true);
}
pickLock(yMin=-.95, yMax=.3){
const L=this.locks, n=L.length / 3, v=this._v||(this._v=new this.T.Vector3()); let best=-1;
for (let k=0; k < 260; k++){ const i=(Math.random() * n) | 0; if(Math.abs(L[i * 3] - this.cx) > 140) continue; v.set(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]).project(this.cam); if(v.z < 1&&Math.abs(v.x) < .8&&v.y > yMin&&v.y < yMax){ best=i; if(v.x > -.1) return i; }}
return best;
}
tick(){
const T=this.T, cam=this.cam, now=performance.now(), dt=Math.min(64, now - this.lt) / 1000; this.lt=now;
const u=pw(UW, pw(DW, clamp(scrollY * 100 / Math.max(1, innerHeight), 0, DW[DW.length - 1][0])));
this.cx=lerp(this.cx, pw(XK, u), 1 - Math.pow(.02, dt));
const dxm=Math.abs(this.cx - this.lx), sp=dxm / Math.max(dt, .001); this.lx=this.cx; this.v=lerp(this.v, sp, .1);
const lev=ramp(u, 560, 640), bob=Math.sin(now / 90) * .025 * clamp(this.v / 20) * (1 - lev);
const p=this.path(this.cx), rx=-p.hz, rz=p.hx;
cam.position.set(p.x, 4.4 + bob, p.z);
const w=sm(DK, u), wa=sm(AK, u), dy=lerp(55, 42, ramp(u, 312, 395));
let gx=lerp(p.x + p.hx * 120, -100, w), gy=lerp(5, dy, w), gz=lerp(p.z + p.hz * 120, 200, w);
  const portrait = innerWidth < innerHeight;
  if (portrait) {
    const departureLook = (1 - ramp(u, 50, 115)) * .72;
    gx=lerp(gx,-103,departureLook); gy=lerp(gy,60,departureLook); gz=lerp(gz,181,departureLook);
  }
  const bridgeLook = ramp(u, 345, 411) * (1 - ramp(u, 542, 592));
  gx=lerp(gx, 423, bridgeLook); gy=lerp(gy, portrait ? 12 : 24, bridgeLook); gz=lerp(gz, portrait ? 18 : -6, bridgeLook);
gx=lerp(gx, ARENA[0], wa); gy=lerp(gy, 23, wa); gz=lerp(gz, ARENA[1], wa);
{ const wc=sm(CK, u); gx=lerp(gx, 3160, wc); gy=lerp(gy, 25, wc); gz=lerp(gz, -228, wc); }
{ const ws=this._ws=sm(SK, u); gx=lerp(gx, PAL[0], ws); gy=lerp(gy, 16, ws); gz=lerp(gz, PAL[1] - (portrait ? 32 : 76), ws); }
{ const wr=sm(RK, u); gx=lerp(gx, RT[0], wr); gy=lerp(gy, 75, wr); gz=lerp(gz, RT[1] + 24, wr); const stw=STOPU.reduce((m, r)=> Math.max(m, 1 - Math.abs(u - r) / 45), 0), bf=(innerWidth < innerHeight ? 72:56) * (1 - .08 * clamp(stw)), f2=bf * (1 - .18 * wr) * (1 - (portrait ? .18 : .32) * (this._ws||0)); if(Math.abs(cam.fov - f2) > .01){ cam.fov=f2; cam.updateProjectionMatrix(); }}
{ const wm=clamp(1 - Math.abs(u - 2110) / 70); gx=lerp(gx, 7600, wm * .55); gy=lerp(gy, 40, wm * .55); gz=lerp(gz, -240, wm * .55); }
{ const wt=sm(TK, u); gx=lerp(gx, HB[0], wt); gy=lerp(gy, 23, wt); gz=lerp(gz, HB[1], wt); }
if(lev > 0) gy=lerp(gy, cam.position.y + Math.hypot(gx - p.x, gz - p.z) * .05, lev);
if (portrait) gy-=9 * this._ws;
const dir=new T.Vector3(gx, gy, gz).sub(cam.position).normalize();
if(!this.lookInit){ this.look.copy(dir); this.lookInit=true; } else this.look.lerp(dir, 1 - Math.pow(.03, dt)).normalize();
cam.lookAt(this.look.clone().multiplyScalar(100).add(cam.position));
this.spark.material.opacity=.32 + .2 * Math.sin(now / 300);
if (this.cx < 1800) { const tt=now / 1000, wp=this.waterGeo.attributes.position.array, b=this.waterBase; for (let i=0; i < wp.length; i +=3){ const x=b[i], z=b[i + 2]; wp[i + 1]=-14 + .5 * Math.sin(z * .035 + tt * 1.1 + x * .02) + .25 * Math.sin(x * .09 - tt * .7 + z * .011) + .12 * Math.sin((x + z) * .21 + tt * 2.3); } this.waterGeo.attributes.position.needsUpdate=true;
const rp=this.reflGeo.attributes.position.array, rc=this.reflGeo.attributes.color.array, N=this.RN, cpx=cam.position.x, cpz=cam.position.z;
this.RS.forEach((s, j)=> { let dx=cpx - s[0], dz=cpz - s[1]; const l=Math.hypot(dx, dz)||1; dx /=l; dz /=l; const len=Math.min(60, l * .25); for (let k=0; k < N; k++){ const u=k / (N - 1), d=1 + u * len, wob=Math.sin(tt * 3.1 + k * 1.7 + j) * (.4 + u * 1.6), o=(j * N + k) * 3; let px=s[0] + dx * d - dz * wob, pz=s[1] + dz * d + dx * wob; if(px < 174||px > 526){ rp[o + 1]=-999; continue; } rp[o]=px; rp[o + 1]=-13.6; rp[o + 2]=pz; const f=(1 - u) * (.45 + .55 * Math.max(0, Math.sin(tt * 4.3 + k * 2.1 + j * 5.3))) * .9; rc[o]=s[2] * f; rc[o + 1]=s[3] * f; rc[o + 2]=s[4] * f; }});
this.reflGeo.attributes.position.needsUpdate=true; this.reflGeo.attributes.color.needsUpdate=true; }
const desiredLight = this.rootRef.current.dataset.lighting === 'soft' ? .32 : 1;
this.lightGain=lerp(this.lightGain ?? 1, desiredLight, 1 - Math.pow(.06, dt));
const arrival = u > 2504;
if (arrival !== this.atCareerHub) {
  this.atCareerHub = arrival;
  this.finaleStart = now;
}
this.rootRef.current.toggleAttribute('data-arrival-reveal', arrival && now - this.finaleStart > 650 && now - this.finaleStart < 7900);
updateCareerEnvironments(this.careerWorld, now / 1000, this.cx, this.lightGain, arrival);
this.sound(dxm, u);
{ const wv=ramp(this.cx, -140, 120); this.mats.wave.opacity=lerp(.1, .55, wv); this.mats.water.opacity=lerp(.2, .7, wv); }
{ const nv=(this.props.anzeigetafel ?? 'Neu')==='Neu', hid=innerHeight < 600; if(this.el.board) this.el.board.style.display=hid||nv ? 'none':''; const nb=this.el.boardB||(this.el.boardB=this.q('[data-boardb]')); if(nb) nb.style.display=hid||!nv ? 'none':''; }
{ const nv=(this.props.anzeigetafel ?? 'Neu')==='Neu'; if(this.el.board2) this.el.board2.style.display='none'; const nb=this.el.board2B||(this.el.board2B=this.q('[data-board2b]')); if(nb){ if(!nv) nb.style.display='none'; else if(u > 2380||nb._k===undefined){ const pr=nb.parentElement, cs=pr.lastElementChild, pb=pr.getBoundingClientRect(), cb=cs.getBoundingClientRect(), H=246, W=Math.min(560, innerWidth * .92), L=innerWidth * .04, T0=innerWidth>700&&innerWidth<=1220 ? 132 : Math.min(120, Math.max(76, innerHeight * .11)), side=cb.left - pb.left > L + W * .6, lim=side ? innerHeight - 110:cb.top - pb.top - 24, k=Math.min(1, (lim - T0) / H, side ? (cb.left - pb.left - L - 24) / W:1), show=nb._show ? k >=.45:k >=.52; nb._show=show; nb.style.display=show ? '':'none'; if(show&&Math.abs((nb._k||0) - k) > .005){ nb._k=k; nb.style.transform='scale(' + k.toFixed(3) + ')'; }} }}
if(!this.lateDone&&u > 2450){ this.lateDone=true; this.lateFlaps.forEach(([el, t], i)=> setTimeout(()=> this.flapTo(el, t), i * 160)); }
if(this.flapStatusL){ const want=u > 18 ? 'DEPARTING':'ON TIME  '; this.flapStatusL.forEach(fs=> { if(fs._t!==want) this.flapTo(fs, want); });const pd=this.pulseDot||(this.pulseDot=this.q('[data-pulse]')); if(pd){ const c=u > 18 ? '#f0c48a':'#7fe0a0'; pd.style.background=c; pd.style.boxShadow='0 0 10px ' + c; pd.style.opacity=u > 18 ? (.4 + .6 * Math.abs(Math.sin(performance.now() / 300))):1; }}
const onBr=this.cx > 150&&this.cx < 560; if(onBr) this.flashT -=dt; if(onBr&&this.flashT <=0){ this.flashT=.12 + Math.random() * .25; const a=this.flash.geometry.attributes.position; for (let k=0; k < 4; k++){ const i=this.pickLock(-.98, .6); if(i < 0){ a.setXYZ(k, 0, -999, 0); continue; } a.setXYZ(k, this.locks[i * 3], this.locks[i * 3 + 1], this.locks[i * 3 + 2] + .05); } a.needsUpdate=true; }
this.flash.visible=onBr;
const W=innerWidth, H=innerHeight, proj=(x, y, z)=> { const v=new T.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1&&Math.abs(v.x) < 1.1&&Math.abs(v.y) < 1.1 };};
const showL=this.props.showLabels ?? true;
{ const p=proj(-140, 91, 180), o=showL&&p.ok ? ramp(u, 88, 120) * (1 - ramp(u, 208, 239)):0; this.el.dom.style.opacity=o; this.el.dom.style.transform=`translate(${p.x}px,${p.y - 4}px)`; }
if(onBr) this.lockT -=dt; if(onBr&&(this.lockT <=0||this.lockI < 0)){ this.lockT=2.6; this.lockI=this.pickLock(-.7, .1); this.el.engr.textContent=ENGR[(Math.random() * ENGR.length) | 0]; }
{ const L=this.locks, i=Math.max(0, this.lockI), p=proj(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]), o=showL&&p.ok&&this.lockI >=0 ? ramp(u, 385, 416) * (1 - ramp(u, 545, 575)) * clamp(this.lockT / .4) * clamp((2.6 - this.lockT) / .3):0; this.el.lock.style.opacity=o; this.el.lock.style.transform=`translate(${p.x}px,${p.y}px) translateY(-100%)`; this.el.lock.style.flexDirection='column'; }
const P=this.el.p, lv=ramp(u, 385, 416) * (1 - ramp(u, 545, 575)), a3=ramp(u, 745, 775) * (1 - ramp(u, 885, 905));
P[0].style.opacity=1 - ramp(u, 36, 68); P[0].style.visibility=u > 73 ? 'hidden':'visible';
P[1].style.opacity=lv; P[1].style.visibility=lv > 0 ? 'visible':'hidden'; P[1].style.pointerEvents=lv > .9 ? 'auto':'none';
P[2].style.opacity=a3; P[2].style.visibility=a3 > 0 ? 'visible':'hidden'; P[2].style.pointerEvents=a3 > .9 ? 'auto':'none';
{ const a4=ramp(u, 1170, 1200) * (1 - ramp(u, 1318, 1338)); P[4].style.opacity=a4; P[4].style.visibility=a4 > 0 ? 'visible':'hidden'; P[4].style.pointerEvents=a4 > .9 ? 'auto':'none'; }
{ const a5=ramp(u, 1600, 1630) * (1 - ramp(u, 1735, 1755)); P[5].style.opacity=a5; P[5].style.visibility=a5 > 0 ? 'visible':'hidden'; P[5].style.pointerEvents=a5 > .9 ? 'auto':'none'; }
{ const a6=ramp(u, 2030, 2060) * (1 - ramp(u, 2155, 2175)); P[6].style.opacity=a6; P[6].style.visibility=a6 > 0 ? 'visible':'hidden'; P[6].style.pointerEvents=a6 > .9 ? 'auto':'none'; }
{ const a3=ramp(u, 2175, 2195) * (1 - ramp(u, 2212, 2230)); P[3].style.opacity=a3; P[3].style.visibility=a3 > 0 ? 'visible':'hidden'; }
{ const a7=ramp(u, 2470, 2510); P[7].style.opacity=a7; P[7].style.visibility=a7 > 0 ? 'visible':'hidden'; P[7].style.pointerEvents=a7 > .9 ? 'auto':'none'; }
{ const q=proj(7600, 64, -240), o=showL&&q.ok ? ramp(u, 2050, 2070) * (1 - ramp(u, 2105, 2125)):0; this.el.gehry.style.opacity=o; this.el.gehry.style.transform=`translate(${q.x}px,${Math.max(q.y, 72 + this.el.gehry.offsetHeight)}px) translateY(-100%)`; }
{ const q=proj(PAL[0], 42, PAL[1]), o=showL&&q.ok ? ramp(u, 1590, 1620) * (1 - ramp(u, 1680, 1705)):0; this.el.benrath.style.opacity=o; this.el.benrath.style.transform=`translate(${q.x}px,${Math.max(q.y, 72 + this.el.benrath.offsetHeight)}px) translateY(-100%)`; }
{ const q=proj(3165, 56, -235), o=showL&&q.ok ? ramp(u, 1130, 1160) * (1 - ramp(u, 1255, 1280)):0; this.el.bayer.style.opacity=o; this.el.bayer.style.transform=`translate(${q.x}px,${Math.max(q.y, 72 + this.el.bayer.offsetHeight)}px) translateY(-100%)`; }
{ const q=proj(ARENA[0], 40, ARENA[1]), o=showL&&q.ok ? ramp(u, 735, 765) * (1 - ramp(u, 800, 825)):0; this.el.arena.style.opacity=o; this.el.arena.style.transform=`translate(${q.x}px,${Math.max(q.y, 72 + this.el.arena.offsetHeight)}px) translateY(-100%)`; }
this.el.km.textContent=pw(KMK, this.cx).toFixed(2).replace('.', ',');
this.el.kmh.textContent=Math.round(Math.min(160, this.v * 3.6 * .6));
const pr=pw(PRK, this.cx); this.el.prog.style.width=pr + '%'; this.el.train.style.left=pr + '%';
{ const N=["Depart","Find jobs","Match skills","Build a résumé","Track applications","Recruit","Step inside"], C=['#f0c48a', '#f0c48a', '#ff8a96', '#8fd8ff', '#b6e3a1', '#ff9f7a', '#f0c48a'], idx=Math.min(6, Math.floor((pr + 1) / 16.666)), r0=this.rootRef.current;
if(idx!==this._fi&&r0){ this._fi=idx; this.onStop?.(idx, N[idx]); const q=sel=> r0.querySelector(sel), nw=q('[data-fnow]'), nx=q('[data-fnext]'), nm=q('[data-fnum]'), dt=q('[data-fdot]'); if(nw){ if(nw.animate) nw.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,.61,.36,1)' });nw.textContent=N[idx]; } if(nx) nx.textContent=idx < 6 ? N[idx + 1].toUpperCase() + ' →':'FINAL STOP'; if(nm) nm.textContent='0' + (idx + 1) + ' / 07'; if(dt){ dt.style.background=C[idx]; dt.style.boxShadow='0 0 12px ' + C[idx]; }}
if(r0&&this.props.fahrplan==='Anzeige'){ const fs=this._fs||(this._fs=[...r0.querySelectorAll('[data-fseg]')]); fs.forEach((e, i)=> { const sg=i===0 ? 1:clamp((pr - (i - 1) * 16.666) / 16.666), pc=(sg * 100).toFixed(1); e.style.background='linear-gradient(90deg,' + e.dataset.c + ' ' + pc + '%,rgba(238,242,244,.14) ' + pc + '%)'; });}}
{ const ds=this._ds||(this._ds=[...this.rootRef.current.querySelectorAll('[data-st]')]), ls=this._ls||(this._ls=[...this.rootRef.current.querySelectorAll('[data-stl]')]); ds.forEach((d, i)=> { const on=pr >=+d.dataset.p - .5, near=Math.abs(pr - +d.dataset.p) < 3; d.style.background=on ? d.dataset.c:'#07080b'; d.style.boxShadow=near ? '0 0 14px ' + d.dataset.c:'none'; if(ls[i]) ls[i].style.color=near ? '#ffffff':(on ? '#c9d2d8':'#8d98a1'); });}
{ const k=this.el.km&&this.el.km.parentNode, h=this.el.kmh&&this.el.kmh.parentNode, o=clamp(this.v / 6).toFixed(2); if(k){ k.style.opacity=o; k.style.transition='opacity .5s'; } if(h){ h.style.opacity=o; h.style.transition='opacity .5s'; }}
if(this.comp) this.comp.render(); else this.renderer.render(this.scene, cam);
P.forEach((panel, index) => { panel.inert = index !== 0 && panel.style.pointerEvents !== "auto"; });
if (this.keyboardStop) {
  const position = [0,1,2,4,5,6,7][this.keyboardStop.stop];
  const panel = P[position];
  if (Number(panel.style.opacity) > .9) {
    if ([this.keyboardStop.button, document.body].includes(document.activeElement)) {
      panel.querySelector("h1,h2").focus({ preventScroll: true });
    }
    this.keyboardStop = null;
  }
}
}
initAudio(){
const ac=this.ac=new (window.AudioContext||window.webkitAudioContext)(), sr=ac.sampleRate;
this.master=ac.createGain(); this.master.gain.value=0; const comp=ac.createDynamicsCompressor(); this.master.connect(comp).connect(ac.destination);
const ir=ac.createBuffer(2, sr * 2.8, sr); for (let c=0; c < 2; c++){ const d=ir.getChannelData(c); for (let i=0; i < d.length; i++) d[i]=(Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
const conv=ac.createConvolver(); conv.buffer=ir; this.wet=ac.createGain(); this.wet.gain.value=.5; conv.connect(this.wet).connect(this.master);
this.fx=ac.createGain(); this.fx.connect(this.master); this.fx.connect(conv);
const wb=ac.createBuffer(1, sr * 2, sr), w=wb.getChannelData(0); for (let i=0; i < w.length; i++) w[i]=Math.random() * 2 - 1; this.white=wb;
const bb=ac.createBuffer(1, sr * 3, sr), b=bb.getChannelData(0); let l=0; for (let i=0; i < b.length; i++){ l=(l + .02 * (Math.random() * 2 - 1)) / 1.02; b[i]=l * 3.5; }
const loop=(buf, f, type, fq, q)=> { const s=ac.createBufferSource(); s.buffer=buf; s.loop=true; const fl=ac.createBiquadFilter(); fl.type=type; fl.frequency.value=fq; if(q) fl.Q.value=q; const g=ac.createGain(); g.gain.value=0; s.connect(fl).connect(g).connect(f); s.start(); return { g, fl };};
this.rum=loop(bb, this.master, 'lowpass', 170); this.wind=loop(wb, this.master, 'bandpass', 700, .5); this.hallAmb=loop(bb, this.fx, 'lowpass', 400); this.crowd=loop(wb, this.fx, 'bandpass', 900, .7);
this.hum=loop(bb, this.master, 'lowpass', 110); this.hiss=loop(wb, this.fx, 'highpass', 4500); this.fwind=loop(wb, this.master, 'bandpass', 380, .4); this.city2=loop(bb, this.master, 'lowpass', 500);
this.humO=ac.createGain(); this.humO.gain.value=0; this.humO.connect(this.master); [50, 100, 150].forEach((f, i)=> { const o=ac.createOscillator(); o.frequency.value=f; const g=ac.createGain(); g.gain.value=[1, .5, .25][i]; o.connect(g).connect(this.humO); o.start(); });
this.mo=ac.createOscillator(); this.mo.type='sawtooth'; this.mo.frequency.value=40; const mf=ac.createBiquadFilter(); mf.type='lowpass'; mf.frequency.value=170; this.moG=ac.createGain(); this.moG.gain.value=0; this.mo.connect(mf).connect(this.moG).connect(this.master); this.mo.start();
this.river=loop(bb, this.master, 'lowpass', 520); this.fount=loop(wb, this.fx, 'bandpass', 2600, .8);
this.dist=0;
}
bell(time, f, a){ const ac=this.ac; [[.5, .5, 9], [1, 1, 6], [1.19, .55, 4.5], [1.5, .35, 3.5], [2, .45, 3], [2.52, .2, 2.2], [3, .14, 1.6]].forEach(([r, v, d])=> { const o=ac.createOscillator(); o.frequency.value=f * r * (1 + (Math.random() - .5) * .002); const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(a * v, time + .008); g.gain.exponentialRampToValueAtTime(.0003, time + d); const p=ac.createStereoPanner ? ac.createStereoPanner():null; if(p){ p.pan.value=-.35; o.connect(g).connect(p).connect(this.fx); } else o.connect(g).connect(this.fx); o.start(time); o.stop(time + d + .1); });}
tinkle(time, a){ const ac=this.ac, f=2400 + Math.random() * 2600; [1, 2.76, 5.4].forEach((r, j)=> { const o=ac.createOscillator(); o.frequency.value=f * r; const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(a * [1, .4, .15][j], time + .003); g.gain.exponentialRampToValueAtTime(.0002, time + .35 - j * .08); const p=ac.createStereoPanner ? ac.createStereoPanner():null; if(p){ p.pan.value=Math.random() * 1.6 - .8; o.connect(g).connect(p).connect(this.fx); } else o.connect(g).connect(this.fx); o.start(time); o.stop(time + .4); });}
ding(time){ const ac=this.ac; [[783.99, 0], [659.25, .38]].forEach(([fq, d])=> [1, 2.01].forEach((h, j)=> { const o=ac.createOscillator(); o.type='sine'; o.frequency.value=fq * h; const g=ac.createGain(), a=[.07, .015][j]; g.gain.setValueAtTime(0, time + d); g.gain.linearRampToValueAtTime(a, time + d + .01); g.gain.exponentialRampToValueAtTime(.0004, time + d + 1.6); o.connect(g).connect(this.fx); o.start(time + d); o.stop(time + d + 1.7); })); }
note(time, f, d, a, type='triangle', pan=0){ const ac=this.ac, o=ac.createOscillator(); o.type=type; o.frequency.value=f; const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(a, time + .012); g.gain.exponentialRampToValueAtTime(.0003, time + d); const p=ac.createStereoPanner ? ac.createStereoPanner():null; if(p){ p.pan.value=pan; o.connect(g).connect(p).connect(this.fx); } else o.connect(g).connect(this.fx); o.start(time); o.stop(time + d + .05); }
hz(m){ return 440 * Math.pow(2, (m - 69) / 12); }
baroque(time, a){ const P=[[60, 64, 67, 72], [57, 60, 64, 69], [62, 65, 69, 74], [55, 59, 62, 67]], ch=P[this.barI=((this.barI||0) + 1) % 4], st=.19;
this.note(time, this.hz(ch[0] - 24), st * 8, a * .55, 'triangle', -.2);
[0, 1, 2, 3, 2, 1, 2, 3].forEach((k, i)=> { const t2=time + i * st; this.note(t2, this.hz(ch[k]), .42, a * .32, 'sine', .25); this.note(t2, this.hz(ch[k] + 12), .18, a * .12, 'sawtooth', .25); });
[0, 4].forEach(i=> this.note(time + i * st, this.hz(ch[3] + 12), st * 3.6, a * .22, 'sine', -.1)); return st * 8; }
concert(time, a){ const ac=this.ac, q=60 / 122, ch=[[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]][this.cbar=((this.cbar||0) + 1) % 4], r=ch[0];
const pad=ac.createGain(); pad.connect(this.fx); pad.gain.setValueAtTime(0, time); const lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(700, time); lp.frequency.linearRampToValueAtTime(1600, time + q * 4); lp.connect(pad);
for (let i=0; i < 4; i++){ const b=time + i * q; pad.gain.setValueAtTime(.02 * a, b); pad.gain.linearRampToValueAtTime(.12 * a, b + q * .6); this.kick(b, a * .55);
if(i % 2){ [0, .012, .025].forEach(d=> { const n=ac.createBufferSource(); n.buffer=this.white; const bp=ac.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=1500; bp.Q.value=.8; const g=ac.createGain(); g.gain.setValueAtTime(a * .2, b + d); g.gain.exponentialRampToValueAtTime(.0003, b + d + .14); n.connect(bp).connect(g).connect(this.fx); n.start(b + d); n.stop(b + d + .16); });}
[0, .5].forEach(o=> { const n=ac.createBufferSource(); n.buffer=this.white; const hp=ac.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=8000; const g=ac.createGain(), t2=b + q * (o + .25); g.gain.setValueAtTime(a * (o ? .05 : .08), t2); g.gain.exponentialRampToValueAtTime(.0003, t2 + .045); n.connect(hp).connect(g).connect(this.fx); n.start(t2); n.stop(t2 + .06); });
this.note(b + q * .5, this.hz(r - 24), q * .45, a * .45, 'sine', 0); }
ch.forEach((m, j)=> [0, 7].forEach(dt=> { const o=ac.createOscillator(); o.type='sawtooth'; o.frequency.value=this.hz(m + 12) * (1 + (dt - 3.5) * .0008); o.connect(lp); o.start(time); o.stop(time + q * 4); }));
[0, 2, 1, 2, 0, 2, 1, 2].forEach((k, i)=> this.note(time + i * q / 2 + q / 4, this.hz(ch[k] + 24), .22, a * .1, 'triangle', i % 2 ? .4:-.4)); return q * 4; }
applauseBuf(){ if(this._ab) return this._ab; const ac=this.ac, sr=ac.sampleRate, L=sr * 4, bf=ac.createBuffer(2, L, sr); for (let c=0; c < 2; c++){ const d=bf.getChannelData(c); for (let k=0; k < 2600; k++){ const p=Math.floor(Math.random() * (L - 800)), len=120 + Math.random() * 380, amp=.15 + Math.random() * .5; for (let i=0; i < len; i++) d[p + i] +=(Math.random() * 2 - 1) * amp * Math.exp(-i / (len * .25)); }} return this._ab=bf; }
shipHorn(time, a){ const ac=this.ac, lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=420; const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(a, time + .35); g.gain.setValueAtTime(a, time + 2.1); g.gain.linearRampToValueAtTime(0, time + 3.2); lp.connect(g).connect(this.fx); [65.4, 98, 130.8].forEach((f, i)=> { const o=ac.createOscillator(); o.type='sawtooth'; o.frequency.value=f; const og=ac.createGain(); og.gain.value=[1, .6, .3][i]; o.connect(og).connect(lp); o.start(time); o.stop(time + 3.3); });}
gull(time, a){ const ac=this.ac, o=ac.createOscillator(); o.type='sine'; const f=1500 + Math.random() * 500; o.frequency.setValueAtTime(f, time); o.frequency.linearRampToValueAtTime(f * 1.35, time + .08); o.frequency.exponentialRampToValueAtTime(f * .7, time + .32); const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(a, time + .03); g.gain.exponentialRampToValueAtTime(.0003, time + .36); const p=ac.createStereoPanner ? ac.createStereoPanner():null; if(p){ p.pan.value=Math.random() * 1.6 - .8; o.connect(g).connect(p).connect(this.fx); } else o.connect(g).connect(this.fx); o.start(time); o.stop(time + .4); }
clack(time, metal, amp){
const ac=this.ac, s=ac.createBufferSource(); s.buffer=this.white; const lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=metal ? 900:520; lp.Q.value=.7;
const g=ac.createGain(); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(amp * .5, time + .012); g.gain.exponentialRampToValueAtTime(.0005, time + .11); s.connect(lp).connect(g).connect(this.master); s.start(time, Math.random()); s.stop(time + .14);
const o=ac.createOscillator(); o.frequency.setValueAtTime(metal ? 85:70, time); o.frequency.exponentialRampToValueAtTime(48, time + .09); const og=ac.createGain(); og.gain.setValueAtTime(0, time); og.gain.linearRampToValueAtTime(amp * .7, time + .01); og.gain.exponentialRampToValueAtTime(.0005, time + .14); o.connect(og).connect(this.master); o.start(time); o.stop(time + .16);
}
tick3(a){ const ac=this.ac, t=ac.currentTime; if(t - (this._lc||0) < .03) return; this._lc=t; const s=ac.createBufferSource(); s.buffer=this.white; const bp=ac.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=3200; bp.Q.value=2; const g=ac.createGain(); g.gain.setValueAtTime(.05 * a + .02, t); g.gain.exponentialRampToValueAtTime(.0005, t + .025); s.connect(bp).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + .04); }
gong(){ const ac=this.ac, t=ac.currentTime + .1; [[659.3, 0], [523.3, .45], [392, .9]].forEach(([f, d])=> [1, 2, 3.01].forEach((h, j)=> { const o=ac.createOscillator(); o.frequency.value=f * h; const g=ac.createGain(), a=[.14, .04, .015][j]; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(a, t + d + .01); g.gain.exponentialRampToValueAtTime(.0005, t + d + 2.4); o.connect(g).connect(this.fx); o.start(t + d); o.stop(t + d + 2.5); })); }
sound(dxm, tp){
if(!this.ac||!this.state.sound) return;
const t=this.ac.currentTime, br=this.cx > 165&&this.cx < 535, hall=this.cx < -40||this.cx > 8450;
const stA=STOPU.reduce((m, r)=> Math.max(m, clamp(1 - Math.abs(tp - r) / 30)), 0), tr=1 - stA, sp=clamp(this.v / 45) * tr, near=i => clamp(1 - Math.abs(tp - STOPU[i]) / 70);
if(near(0) > .2&&Math.random() < .08 * near(0)) this.tinkle(t + .02, .03 * near(0));
{ const a=near(1); if(a > .05&&t + .1 > (this.nextBar||0)){ const st0=Math.max(t + .02, this.nextBar||0); this.nextBar=st0 + this.concert(st0, .5 * a); }}
{ const a=near(2); if(!this.appl&&a > 0){ const src=this.ac.createBufferSource(); src.buffer=this.applauseBuf(); src.loop=true; const bp=this.ac.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=2200; bp.Q.value=.5; const g=this.ac.createGain(); g.gain.value=0; src.connect(bp).connect(g).connect(this.fx); src.start(); this.appl=g; } if(this.appl) this.appl.gain.setTargetAtTime(.55 * a, t, .35); if(a > .05) this.crowd.g.gain.setTargetAtTime(.06 * a, t, .4); }
{ const a=near(4); if(a > .05&&t > (this.nextGull||0)){ this.gull(t + .02, .05 * a); if(Math.random() < .5) this.gull(t + .22, .035 * a); this.nextGull=t + 1.4 + Math.random() * 2.2; }}
{ const a=near(3); if(a > .05&&t + .1 > (this.nextBaroq||0)){ const st0=Math.max(t + .02, this.nextBaroq||0); this.nextBaroq=st0 + this.baroque(st0, .9 * a); }}
this.rum.g.gain.setTargetAtTime((.04 + sp * (br ? .65 : .45)) * tr, t, .12); this.rum.fl.frequency.setTargetAtTime(br ? 340:170, t, .25);
this.wind.g.gain.setTargetAtTime(sp * (br ? .1 : .03), t, .25); this.hallAmb.g.gain.setTargetAtTime(hall ? .05:0, t, .4);
this.mo.frequency.setTargetAtTime(38 + Math.min(this.v, 120) * 1.4, t, .12); this.moG.gain.setTargetAtTime(this.v > .4&&tr > .5 ? .005 + sp * .015:0, t, .15);
this.wet.gain.setTargetAtTime(hall ? .8:br ? .3 : .14, t, .35);
{ const dmd=clamp(1 - Math.abs(this.cx + 90) / 460), bi=Math.floor(this.cx / 64); if(dmd > .08&&bi!==this.lastBell){ if(this.lastBell!==undefined) this.bell(t + .02, bi % 3===0 ? 98:130.8, dmd * .2); this.lastBell=bi; }}
if(br){ const ti=Math.floor(this.cx / 7); if(ti!==this.lastTink){ if(this.lastTink!==undefined&&Math.random() < .55) this.tinkle(t + Math.random() * .05, .012 + sp * .02); this.lastTink=ti; }}
this.river.g.gain.setTargetAtTime(br ? .07 + sp * .05:clamp(1 - Math.abs(this.cx - 350) / 900) * .025, t, .6); this.river.fl.frequency.setTargetAtTime(380 + 160 * Math.sin(this.cx * .011), t, .8);
{ const pd=clamp(1 - Math.abs(this.cx - PAL[0]) / 420); this.fount.g.gain.setTargetAtTime(pd * .035 * tr, t, .4); }
{ let si=-1; STOPU.forEach((r, i)=> { if(Math.abs(tp - r) < 3.5) si=i; });if(si >=0&&si!==this.lastStop){ if(si===4) this.shipHorn(t + .05, .14); else if(si!==3) this.ding(t + .05); } this.lastStop=si >=0 ? si:(Math.abs(tp - (STOPU[this.lastStop]||-999)) > 30 ? -1:this.lastStop); }
const ad=clamp(1 - Math.abs(this.cx - ARENA[0]) / 280) * tr; if(near(2) <=.05) this.crowd.g.gain.setTargetAtTime(ad * .05, t, .5);
const cd=clamp(1 - Math.abs(this.cx - 2800) / 750); this.hum.g.gain.setTargetAtTime(cd * .22 * tr, t, .5); this.humO.gain.setTargetAtTime(cd * .012, t, .5); this.hiss.g.gain.setTargetAtTime(cd * (.012 + .01 * Math.sin(t * .7)), t, .3);
const fd=ramp(this.cx, 3700, 4100) * (1 - ramp(this.cx, 5500, 5700)); this.fwind.g.gain.setTargetAtTime(fd * .035 * tr, t, .4);
if(fd > .2&&tr > .5&&t > (this.nextChirp||0)){ this.nextChirp=t + .5 + Math.random() * 1.1; this.chirp(t + .02, fd); }
if(!this.braked&&this.cx > 8560&&this.v > 2){ this.braked=true; this.squeal(t + .05); }
if(!this.arrGong&&tp > 2480){ this.arrGong=true; this.gong(); }
const dd=clamp(1 - Math.abs(this.cx - 7600) / 1000); this.city2.g.gain.setTargetAtTime(dd * .07, t, .6);
if(!this.horned&&this.cx > 7050){ this.horned=true; this.horn(t + .1); }
{ const sec=new Date().getSeconds(); if(sec!==this.lastSec){ this.lastSec=sec; }}
if(this.cx > 700){ const mi=Math.floor((this.cx - 700) / 45); if(mi!==this.lastMast){ if(this.lastMast!==undefined&&this.v > 3) this.whoosh(t + .01, .012 + sp * .035); this.lastMast=mi; }}
this.dist +=dxm; const J=br ? 12:18;
while (this.dist >=J){ this.dist -=J; if(this.v > 1.2&&tr > .5){ const gap=Math.min(.32, 2.6 / this.v), a=.05 + sp * .1; this.clack(t + .01, br, a); this.clack(t + .01 + gap, br, a * .8); }}
}
toggleSound=()=> {
if(!this.ac) { try { this.initAudio(); } catch { return; } }
const on = !this.state.sound; this.ac.resume().catch(() => {}); this.master.gain.setTargetAtTime(on ? .85:0, this.ac.currentTime, .2); this.setState({ sound: on });
if(on&&!this.gonged&&this.cx!==undefined&&this.cx < -200){ this.gonged=true; this.gong(); }};
}
