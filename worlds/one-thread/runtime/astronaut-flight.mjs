import { createGlovePerformance } from './glove-performance.mjs?v=945186ec14';
import { createFlightBody } from './body-flight.mjs?v=501f122e4f';
// The host supplies its own Three revision, Meshopt decoder, native curve and render clock.
// The two glTF film feeds and camera magazine share one independently clocked action.
const gestureFrames = {wave:30, wonder:47, heart:49, brace:39};
const kit = ['iris','focus','filter','slate','antenna','loupe'];
const motionMedia = matchMedia('(prefers-reduced-motion: reduce)');
const desired = {gesture:'neutral', transport:!motionMedia.matches, mechanisms:Object.fromEntries(kit.map(id=>[id,false]))};
let performer = null;
let failed = false;
let inView = false;
let screeningOpen = false;
let galleryAudio = false;
let findFlight=false,arrived=false,arrivalAnnounced=false,settledTime=0;
let inspectionModel=null,inspectionCenter=null,inspectionBlend=0;
addEventListener('monumental:screening',({detail})=>{screeningOpen=!!detail?.open;});
addEventListener('monumental:gallery-audio',({detail})=>{galleryAudio=!!detail?.open;});
addEventListener('monumental:astronaut-find',()=>{findFlight=true;arrived=false;arrivalAnnounced=false;settledTime=0;});

// The normal finale keeps flying around the thread. An explicit inspection holds this
// camera mark so its hero, reel and controls remain readable until the visitor scrolls away.
export function holdFlight(mark,last) {
  if (!findFlight) return false;
  if (!arrived&&mark>=last-.12) arrived=true;
  else if (arrived&&mark<last-.42) {findFlight=false;arrived=false;settledTime=0;}
  return arrived;
}

function announce() {
  const state = {ready:!!performer, visible:inView, failed, gesture:desired.gesture, transport:desired.transport, mechanisms:{...desired.mechanisms}};
  window.dispatchEvent(new CustomEvent('monumental:astronaut-state',{detail:state}));
}
window.addEventListener('monumental:astronaut-status',announce);
window.addEventListener('monumental:astronaut-cue',({detail})=>{
  const id = detail?.id;
  if (id==='transport') desired.transport = typeof detail.active==='boolean' ? detail.active : !desired.transport;
  else if (Object.hasOwn(gestureFrames,id)) {
    desired.gesture=id;
    performer?.cueGesture(id);
  } else if (id==='neutral') {
    desired.gesture='neutral';
    performer?.cueGesture('neutral');
  } else if (kit.includes(id)) desired.mechanisms[id]=typeof detail.active==='boolean'?detail.active:!desired.mechanisms[id];
  else return;
  announce();
});

// Let the native clock keep its page visibility and bfcache behavior. While a full-screen
// projection or gallery covers it, release the RAF entirely and reset the delta on return.
export function projectionClock(factory,draw,reset) {
  let loop=null, started=false, screening=false, gallery=false;
  function reconcile() {
    if (!started || screening || gallery) {
      loop?.dispose();
      loop=null;
    } else if (!loop) {
      loop=factory(draw,reset);
      loop.start();
    }
  }
  const onScreen=({detail})=>{screening=!!detail?.open;reconcile();};
  const onGallery=({detail})=>{gallery=!!detail?.open;reconcile();};
  addEventListener('monumental:screening',onScreen);
  addEventListener('phase2:gallery',onGallery);
  return {
    start(){started=true;reconcile();},
    dispose(){started=false;reconcile();removeEventListener('monumental:screening',onScreen);removeEventListener('phase2:gallery',onGallery);}
  };
}

export function screeningAudioBus(context,output) {
  const gain=context.createGain();
  gain.gain.value=screeningOpen||galleryAudio?0:1;
  gain.connect(output);
  function mix() {
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(screeningOpen||galleryAudio?0:1,context.currentTime,.035);
  }
  addEventListener('monumental:screening',mix);
  addEventListener('monumental:gallery-audio',mix);
  return gain;
}

// Native shots inside the departing capsule used to push the eye through the pilot.
// Keep the existing curve, bank and landmarks, with working distance around the film magazine.
let baseScreenX=0,baseScreenY=0;
const panel=document.getElementById('splicer-controls');
const entryRoute=new URLSearchParams(location.search);
let guidedPass=entryRoute.get('shot')==='pass';
window.addEventListener('monumental:flight-prime',()=>{guidedPass=true;},{once:true});
// The world and the independently downloaded pressure suit compile in parallel.
// For this entrance the loading screen is ready only once the actual GLB, its
// shader variants and its textures have finished the native GPU warmup.
export async function waitForEntrancePilot(ready,recording,progress) {
  const shot=entryRoute.get('shot');
  if (recording || motionMedia.matches || (shot && shot!=='pass') ||
      /^[1-6]$/.test(entryRoute.get('chapter') ?? '') || entryRoute.has('s')) return;
  progress(.92);
  let timeout;
  try {
    await Promise.race([
      ready.catch(()=>{}),
      new Promise(resolve=>{timeout=setTimeout(resolve,45000);})
    ]);
  } finally {clearTimeout(timeout);}
}
let passRig=null;
let passComposed=false;
function frameGuidedPass(T,eye,look,mark,camera,scene) {
  const blend=T.MathUtils.smoothstep(mark,47.40,47.62)*(1-T.MathUtils.smoothstep(mark,48.68,48.94));
  const active=blend>.04&&!!inspectionModel;
  if(active!==passComposed){
    passComposed=active;
    document.documentElement.classList.toggle('flight-pass-shot',active);
  }
  if(!inspectionModel||blend<=0||!scene)return;
  if(!passRig){
    passRig={target:new T.Vector3(),eye:new T.Vector3(),up:new T.Vector3(),
      bearing:new T.Vector3(),orientation:new T.Quaternion(),scale:new T.Vector3()};
  }
  const p=passRig,aspect=camera.aspect;
  const fraction=T.MathUtils.smoothstep(mark,47.65,48.68);
  inspectionModel.getWorldQuaternion(p.orientation);
  const scale=inspectionModel.getWorldScale(p.scale).x;
  // A gentle counter-track lets the two silhouettes separate through the reversal.
  // Camera coordinates are authored in the real rider frame, so a steep or banked
  // segment carries the helmet, reel and trailing boots together across the shot.
  inspectionModel.localToWorld(p.target.set(.34,.92,.02));
  p.bearing.set(.34+.14*fraction,.23+.075*fraction,1).normalize().applyQuaternion(p.orientation);
  const tanHalf=Math.tan(T.MathUtils.degToRad(scene.fov)*.5)*Math.sqrt(Math.max(1,1.5/aspect));
  const range=Math.max(1.88/tanHalf,2.84/(aspect*tanHalf))*scale;
  p.eye.copy(p.target).addScaledVector(p.bearing,range);
  p.up.set(0,1,0).applyQuaternion(p.orientation).lerp(scene.up,.38).normalize();
  eye.lerp(p.eye,blend);
  look.lerp(p.target,blend);
  scene.focus.lerp(p.target,blend);
  scene.up.lerp(p.up,blend).normalize();
}
export function frameFlight(T,eye,look,hero,mark,camera,dt,scene) {
  const smooth=T.MathUtils.smoothstep;
  const aspect=camera.aspect;
  const portrait=1-smooth(aspect,.60,1.24);
  const departure=smooth(mark,32.6,34.1)*(1-smooth(mark,39,42));
  const separation=eye.distanceTo(hero.position);
  if (departure>.0001 && separation>.001) {
    const minimum=(3.45+1.2*portrait)*departure;
    if(separation<minimum) eye.sub(hero.position).multiplyScalar(minimum/separation).add(hero.position);
    look.lerp(hero.position,departure*(.58+.27*portrait));
  }
  if(guidedPass)frameGuidedPass(T,eye,look,mark,camera,scene);
  const facing=smooth(mark,50,53.4);
  // An inspection moves straight through the entire spline. The chase can still
  // be easing around its final bend after scroll reaches the mark. Frame the real
  // suit and leave room above its waving glove before starting the greeting.
  inspectionBlend=T.MathUtils.damp(inspectionBlend,findFlight?facing:0,6.2,dt);
  if (inspectionModel&&inspectionBlend>.0001) {
    inspectionCenter??=new T.Vector3();
    inspectionModel.localToWorld(inspectionCenter.set(-.46,1.17,.05));
    look.lerp(inspectionCenter,inspectionBlend);
    const landscapeRoom=(1-portrait)*(1-smooth(innerWidth,840,1340));
    const margin=.055+.12*landscapeRoom;
    eye.sub(inspectionCenter).multiplyScalar(1+margin*inspectionBlend).add(inspectionCenter);
    if(arrived&&!arrivalAnnounced){
      settledTime+=Math.max(0,Math.min(dt,.10));
      if(settledTime>=.92&&inspectionBlend>.96){
        arrivalAnnounced=true;
        window.dispatchEvent(new CustomEvent('monumental:astronaut-arrived'));
      }
    }
  }
  const reveal=panel&&!panel.hidden?facing:0;
  const x=reveal*(portrait>.65?.045:Math.min(.195,228/innerWidth));
  const y=reveal*(portrait>.65?.19:0);
  baseScreenX=T.MathUtils.damp(baseScreenX,x,5.7,dt);
  baseScreenY=T.MathUtils.damp(baseScreenY,y,5.7,dt);
  if (baseScreenX+baseScreenY<.00005) {
    if(camera.view) camera.view.enabled=false;
  } else {
    const view=camera.view||(camera.view={});
    Object.assign(view,{enabled:true,fullWidth:innerWidth,fullHeight:innerHeight,
      offsetX:innerWidth*baseScreenX,offsetY:innerHeight*baseScreenY,width:innerWidth,height:innerHeight});
  }
}

export function bindPerformance(T,asset) {
  const mixer=new T.AnimationMixer(asset.scene);
  const reelMixer=new T.AnimationMixer(asset.scene);
  const clips=new Map(asset.animations.map(c=>[c.name,c]));
  const transport=asset.animations.find(c=>c.name.startsWith('Transport'));
  if (!transport) throw Error('The approved reel transport animation is missing.');
  reelMixer.clipAction(transport).play();
  const body=createGlovePerformance(T,asset,clips);
  const flightBody=createFlightBody(T,asset);
  const states=kit.map(id=>{
    const clip=clips.get('ACT_'+id);
    if (!clip) throw Error('Missing astronaut action '+id);
    const action=mixer.clipAction(clip);
    action.setLoop(T.LoopOnce,1);
    action.clampWhenFinished=true;
    return {id,action,time:0,duration:clip.duration};
  });
  function cueGesture(id) {
    if (id!=='neutral'&&!Object.hasOwn(gestureFrames,id)) return;
    desired.gesture=id;
    body.cue(id);
  }
  function update(dt,flightSample) {
    const still=motionMedia.matches;
    if(body.update(dt,still)){
      desired.gesture='neutral';
      announce();
    }
    for(const s of states) {
      const active=desired.mechanisms[s.id];
      const goal=active?s.duration:0;
      s.time=still?goal:Math.max(0,Math.min(s.duration,s.time+(active?dt:-dt)));
      if(!s.time&&!active){
        if(s.action.isScheduled())s.action.stop();
        continue;
      }
      if(!s.action.isScheduled()){s.action.reset().play();s.action.paused=true;}
      s.action.time=s.time;
    }
    mixer.update(0);
    if(desired.transport)reelMixer.update(dt);
    flightBody.update(dt,flightSample,still,desired.gesture);
  }
  performer={cueGesture,update,motion:flightBody.state};
  cueGesture(desired.gesture);
  return performer;
}

export function makeAstronaut(T,loader,environment) {
  const group=new T.Group(), root=new T.Group(), stage=new T.Group();
  group.name='Monumental / Memory Splicer';
  root.name='Flight alignment';
  stage.name='Pressure suit registration';
  group.add(root);
  root.add(stage);
  // Model coordinates run heel to nose along +X. The native chase basis uses +Y
  // for forward and -Z for up. Port faces the exterior camera for the return shot.
  const align = new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,-1),new T.Vector3(-1,0,0));
  const flight = new T.Quaternion().setFromRotationMatrix(align);
  flight.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.43));
  flight.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(.39,-.22,.895).normalize(),-.23));
  const rest = flight.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.32));
  stage.position.set(-.03,-1.04,0);
  const state={ready:false,model:null,head:null};
  const uniforms={uRim:{value:0},uShade:{value:1},uCharge:{value:0},uChargeT:{value:0}};
  const bodyPoints=[
    [-2.10,.42,.11],[-1.82,.26,-.17],[-1.07,.52,.25],[-.71,.57,-.22],[-.20,.80,.25],
    [.30,1.03,-.27],[.66,1.13,.29],[1.05,1.32,-.20],[1.47,1.58,.30],[1.99,1.76,.10],
    [.13,1.98,.09],[.62,1.81,-.25]
  ].map(p=>new T.Vector3(...p));
  const points=bodyPoints.map(()=>new T.Vector3());
  const transform=new T.Matrix4();
  let filmRoot=null;
  let yaw=0, tilt=0;
  const flightSample={fly:0,distance:0,bend:0,rise:0,bank:0,steerX:0,steerY:0};
  const lookOffset=new T.Quaternion(),lookEuler=new T.Euler(0,0,0,'YXZ');
  let sideRoom=1;
  const shellFacing=new T.Quaternion(), parentFacing=new T.Quaternion();
  // Turn port side into the light as the shell parts; on departure the rider takes up the curve's bank.
  const portraitAngle=new T.Quaternion().setFromEuler(new T.Euler(-.11,-.46,.09,'YXZ'));
  function bonePoints(inSpace) {
    if (!state.ready) return [];
    stage.updateWorldMatrix(true,false);
    inSpace.updateWorldMatrix(true,false);
    transform.copy(inSpace.matrixWorld).invert().multiply(stage.matrixWorld);
    for(let i=0;i<points.length;i++) points[i].copy(bodyPoints[i]).applyMatrix4(transform);
    return points;
  }
  function fit(charged,fly,camera) {
    root.quaternion.slerpQuaternions(rest,flight,fly);
    const opening=charged*(1-T.MathUtils.smoothstep(fly,.15,.99));
    if (camera&&opening>.001) {
      group.getWorldQuaternion(parentFacing);
      shellFacing.copy(parentFacing.invert()).multiply(camera.quaternion).multiply(portraitAngle);
      root.quaternion.slerp(shellFacing,opening);
    }
    root.scale.setScalar((.60+.14*charged+.085*fly)*sideRoom);
  }
  fit(0,0);
  const ready=loader.loadAsync(new URL('./memory-splicer.glb?v=a9c8a8e18f',import.meta.url).href).then(asset=>{
    const model=asset.scene;
    const stableMaterial=new Set();
    const feeds=[];
    model.traverse(o=>{
      if (/^FILM_?0[12]/.test(o.name) && o.parent && !/^FILM_?0[12]/.test(o.parent.name)) feeds.push(o);
      if (o.name==='MS_Head') state.head=o;
      if (!o.isMesh) return;
      // Avoid a second high-poly shadow pass. The chapters keep their authored shadows.
      o.castShadow=false;
      for (const m of Array.isArray(o.material)?o.material:[o.material]) {
        if (!m?.isMeshStandardMaterial||stableMaterial.has(m)) continue;
        stableMaterial.add(m);
        m.envMap=environment;
        const acetate=m.name.startsWith('Acetate');
        const equipment=m.name.startsWith('MS hardware')||m.name.startsWith('MS field');
        m.envMapIntensity=acetate?.64:equipment?1.08:.56;
        // The original chapter lights expose for deep space. This neutral art-direction
        // adjustment preserves every approved texture and the stock material programs.
        m.color.multiplyScalar(acetate?.82:equipment?.80:.48);
      }
    });
    if(feeds.length!==2||!state.head) throw Error('The approved model is missing its camera head or paired film feeds.');
    filmRoot=new T.Group();
    filmRoot.name='Magazine feed payout';
    const owner=feeds[0].parent;
    filmRoot.position.set(.17,1.94,.09);
    owner.add(filmRoot);
    for(const feed of feeds) {filmRoot.add(feed);feed.position.sub(filmRoot.position);}
    filmRoot.visible=false;
    state.motion=bindPerformance(T,asset).motion;
    stage.add(model);
    inspectionModel=model;
    state.model=model;
    state.ready=true;

    announce();
  }).catch(error=>{
    failed=true;
    announce();
    console.error('[Monumental] Memory Splicer loading failed.',error);
  });
  function update({t,dt,input,awake,fly,camera,route}) {
    if (!state.ready) return;
    const charged=T.MathUtils.smoothstep(Math.max(awake,(uniforms.uShade.value-.16)/.84*.72),0,1);
    const deployed=T.MathUtils.smoothstep(Math.max(awake,fly),.10,.95);
    const inspecting=panel && !panel.hidden && camera?.aspect>1;
    sideRoom=T.MathUtils.damp(sideRoom,inspecting?.89:1,5.7,dt);
    fit(charged,fly,camera);
    filmRoot.visible=deployed>.015;
    const payout=Math.max(.001,deployed);
    filmRoot.scale.set(payout,.25+.75*payout,.40+.60*payout);
    const unveiled=!!group.parent?.parent?.visible && charged>.52;
    if (inView!==unveiled) {inView=unveiled;announce();}
    if (!group.parent?.parent?.visible||document.hidden) return;
    // Glove performance writes the head afresh on every sample. Layer the pointer gaze afterwards.
    flightSample.fly=fly;
    flightSample.distance=route?.L??0;
    flightSample.bend=route?.bend??0;
    flightSample.rise=route?.rise??0;
    flightSample.bank=route?.bank??0;
    flightSample.steerX=input.target.x;
    flightSample.steerY=input.target.y;
    performer.update(dt,flightSample);
    const neutral=desired.gesture==='neutral'&&!motionMedia.matches;
    const unveiling=1-T.MathUtils.smoothstep(fly,0,.55);
    yaw=T.MathUtils.damp(yaw,neutral?input.target.x*.072*unveiling:0,3.1,dt);
    tilt=T.MathUtils.damp(tilt,neutral?(input.target.y*.045+Math.sin(t*.76)*.010)*unveiling:0,3.1,dt);
    lookOffset.setFromEuler(lookEuler.set(0,yaw,tilt,'YXZ'));
    state.head.quaternion.multiply(lookOffset);
  }
  return {group,root,ready,state,uniforms,update,bonePoints,
    eyesWorld(out=new T.Vector3()){return state.head?state.head.getWorldPosition(out):group.getWorldPosition(out);}
  };
}
