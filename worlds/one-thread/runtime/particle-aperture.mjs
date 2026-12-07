import {createSilhouette} from './particle-silhouette.mjs?v=6ba802b68c';

// One continuous exposure: the existing thread, the projected suit, then the
// real pilot. Coordinates stay in CSS pixels of the same camera viewport.
const formation = 1.66, hold = .65, dissolve = 1.04;
const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
const smooth = n => n*n*(3-2*n);
const ease = n => smooth(clamp(n));
const mix = (a,b,t) => a+(b-a)*t;
const shade = {
  suit:['#6e716e','#92948e','#adb0a6','#c1c1b8','#d2d0c4','#e4ded1','#f6efe3'],
  visor:['#6d6060','#846e6a','#9c7b6e','#bb9882','#cfb599','#e0d0b6','#faead4'],
  reel:['#787676','#92908a','#a9aaa1','#c6c7bc','#dbd7cb','#e5e1d8','#fbf4e8'],
  film:['#694739','#82563c','#9a6946','#b07c53','#ce9866','#e1b984','#f1d5a2']
};

export function prepareAperture() {
  return createSilhouette();
}

export function runAperture({gate,ctx,origins,ink,projector,measure,onAcquired,onExpose,onFinish}) {
  let {width,height}=measure();
  let time=0, acquiredAt=null, stopped=false, exposed=false;
  let previous=performance.now(), sampleAt=-1, projectedFrom=null, frame=0, mappedCount=0;
  let centreX=.5, centreY=.48, stepSize=1.65;
  let targetX, targetY, targetPaint, targetSize;
  let originOrder, mapping, rank, lastPrint=-1;
  const count=origins.length;
  const x0=new Float32Array(count), y0=new Float32Array(count);
  const wasX=new Float32Array(count), wasY=new Float32Array(count);
  const startAngle=new Float32Array(count), lag=new Float32Array(count);
  const seedAt=i=>{const n=Math.imul(i+719,1597334677)>>>0;return n/4294967296;};
  for(let i=0;i<count;i++){
    const p=origins[i];
    x0[i]=p.x; y0[i]=p.y;
    wasX[i]=p.x*width; wasY[i]=p.y*height;
    // Adjacent fibres start together. A little independent delay breaks up the edge.
    lag[i]=.12*(.5+.5*Math.sin(p.u*6.7+p.lane*.36))+.053*seedAt(i);
  }
  const abort=new AbortController();
  const listen=(target,type,fn,options={})=>target.addEventListener(type,fn,{...options,signal:abort.signal});
  function stage(value) {
    if (gate.dataset.aperture!==value) gate.dataset.aperture=value;
  }
  function finish(reason='complete') {
    if(stopped)return;
    stopped=true; cancelAnimationFrame(frame); abort.abort();
    onFinish(reason);
  }
  function bind(points) {
    const n=points.length;
    let sx=0,sy=0,nSuit=0,minX=width,maxX=0,minY=height,maxY=0;
    for(const p of points) {
      // The long tail of the film should not pull the eye off the torso.
      if(p.part==='film')continue;
      sx+=p.x; sy+=p.y; nSuit++;
      minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
      minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
    }
    centreX=clamp(sx/Math.max(1,nSuit)/width,.12,.88);
    centreY=clamp(sy/Math.max(1,nSuit)/height,.16,.84);
    // Reading a silver suit depends as much on the black space between
    // particles as their light. Scale the print to its projected area.
    stepSize=clamp(Math.sqrt((maxX-minX)*(maxY-minY)/Math.max(1,nSuit))*.40,1.08,2.65);
    mapping=new Uint16Array(count); rank=new Uint8Array(count); targetSize=new Float32Array(n);
    const centX=centreX*width,centY=centreY*height;
    const targetOrder=Array.from({length:n},(_,i)=>i);
    const targetAngle=new Float32Array(n);
    for(let i=0;i<n;i++)targetAngle[i]=Math.atan2(points[i].y-centY,points[i].x-centX);
    for(let i=0;i<count;i++)startAngle[i]=Math.atan2((y0[i]-centreY)*height,(x0[i]-centreX)*width);
    originOrder=Array.from({length:count},(_,i)=>i).sort((a,b)=>startAngle[a]-startAngle[b]);
    targetOrder.sort((a,b)=>targetAngle[a]-targetAngle[b]);
    let last=-1,used=0;
    for(let i=0;i<count;i++){
      const slot=Math.floor(i*n/count), id=originOrder[i];
      if(slot!==last){last=slot;used=0;}
      const target=targetOrder[slot];
      mapping[id]=target;rank[id]=used++;
      if(rank[id]===0)targetSize[target]=stepSize*(.86+.30*origins[id].seed);
    }
    mappedCount=n; targetX=new Float32Array(n);targetY=new Float32Array(n);
    targetPaint=new Array(n);
  }
  function sample() {
    const points=projector.sample(width,height);
    if(!points?.length)return false;
    if(points.length!==mappedCount)bind(points);
    for(let i=0;i<points.length;i++){
      const p=points[i];
      targetX[i]=p.x;targetY[i]=p.y;
      const swatch=shade[p.part]||shade.suit;
      targetPaint[i]=swatch[Math.round(clamp(p.light)*6)];
    }
    return true;
  }
  function resize() {
    const next=measure();
    if(!next.width||!next.height)return;
    const rx=next.width/width, ry=next.height/height;
    if(rx!==1||ry!==1){
      // A rotation invalidates the old camera exposure. In the final dissolve,
      // hand the frame directly to the newly oriented live camera.
      const turned=Math.abs(rx/ry-1)>.28;
      if(turned&&exposed){finish('resize');return;}
      if(turned&&mappedCount){
        for(let i=0;i<count;i++){x0[i]=wasX[i]/width;y0[i]=wasY[i]/height;}
        acquiredAt=projectedFrom=null;mappedCount=0;time=0;centreX=.50;centreY=.48;stage('swirl');
      }
      for(let i=0;i<count;i++){wasX[i]*=rx;wasY[i]*=ry;}
      if(mappedCount)for(let i=0;i<mappedCount;i++){targetX[i]*=rx;targetY[i]*=ry;}
      width=next.width;height=next.height;sampleAt=-1;
    }
  }
  function render(dt) {
    const age=acquiredAt===null?0:time-acquiredAt;
    const exposing=clamp((age-formation-hold)/dissolve);
    const handoff=ease(age/.62);
    const cx=mix(.50,centreX,handoff)*width,cy=mix(.48,centreY,handoff)*height;
    const ellipse=clamp(height/width*.98,.57,1.03);
    const smaller=Math.min(width,height);
    const awaiting=acquiredAt===null;
    // While the native camera settles, the ribbon begins to spiral from its
    // last interactive frame, including the ripple left by the visitor's tap.
    const wait=Math.min(time,acquiredAt??time);
    const pull=1-Math.exp(-wait*2.15);
    // Continue circulating if the projected surface is still developing.
    // Freeze only this pre-roll phase when the first real targets arrive.
    const flow=Math.max(0,wait-.80);
    const lead=.92*pull+.30*(flow-1+Math.exp(-flow));
    const streaks=age<formation*.86;
    ctx.clearRect(0,0,width,height);
    if(!awaiting&&age>=formation){
      // After lock, only the actual projected surface samples are visible.
      // Give the WebGL shot back its render budget as it appears underneath.
      ctx.globalAlpha=1-ease((exposing-.08)/.92);
      for(let k=0;k<mappedCount;k++) {
        const size=targetSize[k];
        ctx.fillStyle=targetPaint[k];
        ctx.fillRect(targetX[k]-size*.1,targetY[k]-size*.1,size,size);
      }
    } else for(let i=0;i<count;i++){
      const g=origins[i], k=mappedCount?mapping[i]:0;
      const t=awaiting?0:clamp((age/formation-lag[i])/(1-lag[i]));
      const p=smooth(t);
      const shoulder=.49+.56*(.5+.5*Math.cos(g.u*7.7+.42))+.28*g.lane;
      const turn=lead*shoulder+(1.94+.49*g.lane+.44*Math.sin(g.u*4.1))*ease(t/.91);
      const ca=Math.cos(turn),sa=Math.sin(turn);
      const dx=x0[i]*width-cx,dy=(y0[i]*height-cy)/ellipse;
      const radius=1-.17*pull*(1-p)-.19*Math.sin(Math.PI*p);
      const ringX=(dx*ca-dy*sa)*radius;
      const ringY=(dy*ca+dx*sa)*radius*ellipse;
      const tX=mappedCount?targetX[k]:cx,tY=mappedCount?targetY[k]:cy;
      // The two warm strands peel out into a wider arc before the final lock.
      const ribbon=Math.sin(Math.PI*p)*(1-p);
      const arc=ribbon*(.043+.019*g.lane)*smaller;
      const x=mix(cx+ringX,tX,p)+arc*Math.sin(g.u*9.5+turn);
      const y=mix(cy+ringY,tY,p)+arc*Math.cos(g.u*8.6+turn)*ellipse;
      const previousX=wasX[i],previousY=wasY[i];wasX[i]=x;wasY[i]=y;
      if(x<0||y<0||x>width||y>height)continue;
      const extra=mappedCount&&rank[i]>0;
      const locked=ease((p-.64)/.36);
      // Once the silhouette is in register, keep a single point per sampled
      // surface location. This saves overdraw and preserves the visor recess.
      if(extra&&locked>=.998)continue;
      const alpha=(extra?1-locked:1)*(1-ease((exposing-.08)/.92));
      if(alpha<.008)continue;
      const identity=g.seed;
      ctx.fillStyle=mappedCount&&p>.43+.20*identity?targetPaint[k]:ink[g.shade];
      const size=mix(g.size,stepSize*(.86+.30*identity),locked);
      if(streaks&&(i%13===0)&&p>.035 && p<.83 && dt<.085){
        ctx.globalAlpha=.2*alpha;
        ctx.fillRect(mix(x,previousX,.38),mix(y,previousY,.38),size*.83,size*.77);
      }
      ctx.globalAlpha=alpha;
      ctx.fillRect(x-size*.10,y-size*.10,size,size*(.86+.14*locked));
    }
    ctx.globalAlpha=1;
    const plate=1-ease((exposing-.035)/.89);
    const print=Math.round(plate*1000);
    if(print!==lastPrint){gate.style.setProperty('--aperture-plate',String(print/1000));lastPrint=print;}
    if(!awaiting&&age>=formation&&age<formation+hold)stage('silhouette');
    if(age>=formation+hold&&!exposed){
      exposed=true;stage('expose');onExpose();
    }
    if(exposing===1)finish();
  }
  function tick(now) {
    if(stopped)return;
    if(document.hidden)return finish('hidden');
    const dt=Math.min(Math.max((now-previous)/1000,0),.10);
    previous=now;time+=dt;
    try {
      // A live projection is useful throughout exposure. Follow at film
      // cadence and leave the native WebGL renderer its own animation clock.
      if(time-sampleAt>=(acquiredAt===null?.052:1/24)) {
        sampleAt=time;
        if(sample()&&acquiredAt===null){acquiredAt=time;onAcquired?.();}
      }
      // Network/decode time has no bearing on the sampling budget. Start it
      // only when the native scene reports the actual actor and camera staged.
      if(acquiredAt===null&&document.documentElement.classList.contains('cinematic-flight-staged')){
        projectedFrom??=time;
        if(time-projectedFrom>18)return finish('projection-unavailable');
      }
      render(dt);
    } catch(error) {
      console.warn('The particle exposure ended early.',error);
      return finish('unavailable');
    }
    if(!stopped)frame=requestAnimationFrame(tick);
  }
  listen(document,'visibilitychange',()=>{if(document.hidden)finish('hidden');});
  listen(window,'pagehide',()=>finish('pagehide'));
  listen(window,'keydown',event=>{if(event.key==='Escape')finish('skipped');});
  listen(window,'wheel',()=>finish('skipped'),{passive:true});
  listen(window,'touchmove',()=>finish('skipped'),{passive:true});
  stage('swirl');frame=requestAnimationFrame(tick);
  return {resize,finish};
}
