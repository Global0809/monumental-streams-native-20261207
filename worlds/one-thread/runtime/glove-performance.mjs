// Capture the original director's intent in model space. During play the elbow reaches
// around the suit, the wrist follows and the pressure glove closes from the little finger in.
const cues = ['wave', 'wonder', 'heart', 'brace'];
const sampleSeconds = [.86, 1.89, 1.96, .91];
const reaches = [.76, 1.47, 1.20, .66];
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const smooth = x => { x=clamp(x,0,1);return x*x*x*(x*(x*6-15)+10); };
const ramp = (time,start,end) => smooth((time-start)/(end-start));
const bump = (time,a,b,c) => time < b ? ramp(time,a,b) : 1-ramp(time,b,c);

// Analytic critically damped step. A change of mind keeps the previous velocity.
function follow(s, goal, rate, dt, still) {
  if (still) {s.x=goal;s.v=0;return goal;}
  const offset=s.x-goal, slope=s.v+rate*offset, decay=Math.exp(-rate*dt);
  s.x=goal+(offset+slope*dt)*decay;
  s.v=(s.v-rate*slope*dt)*decay;
  return s.x;
}
const spring = () => ({x:0,v:0,depart:0});

function nodeKey(name) {return name.toLowerCase().replace(/[^a-z0-9]/g,'');}

export function createGlovePerformance(T,asset,clips) {
  const vec = (...xyz) => new T.Vector3(...xyz);
  const quat = () => new T.Quaternion();
  const model=asset.scene;
  const nodes=new Map();
  model.traverse(node=>nodes.set(nodeKey(node.name),node));
  function bone(name) {
    const object=nodes.get(nodeKey(name));
    if (!object) throw Error('Missing performance joint '+name);
    return object;
  }
  const performer=bone('MS_Performer'), head=bone('MS_Head');
  const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1);
  const inverseRig=quat();
  function modelQ(node) {
    return node.getWorldQuaternion(quat()).premultiply(performer.getWorldQuaternion(inverseRig).normalize().invert()).normalize();
  }
  function modelPoint(node) {return performer.worldToLocal(node.getWorldPosition(vec()));}
  const fingers=['digit1','digit2','digit3','digit4','thumb'];
  function digitPart(name,sign,isThumb) {
    const object=bone(name), inverse=modelQ(object).invert();
    return {object,rest:object.quaternion.clone(),
      curl:vec(isThumb?.13:0,isThumb?sign*.24:0,1).normalize().applyQuaternion(inverse),
      spread:Y.clone().applyQuaternion(inverse)};
  }
  function arm(label,sign) {
    const upper=bone(label+'upper'),fore=bone(label+'fore'),hand=bone(label+'hand');
    const shoulder=modelPoint(upper),elbow=modelPoint(fore),wrist=modelPoint(hand);
    const upperDir=elbow.clone().sub(shoulder),foreDir=wrist.clone().sub(elbow);
    return {sign,upper,fore,hand,shoulder,elbow,wrist,
      upperLen:upperDir.length(),foreLen:foreDir.length(),upperDir:upperDir.normalize(),foreDir:foreDir.normalize(),
      upperBind:modelQ(upper),foreBind:modelQ(fore),handBind:modelQ(hand),
      parentInverse:modelQ(upper.parent).invert(),handLocal:hand.quaternion.clone(),bend:vec(),
      digits:fingers.map((name,i)=>({rank:i===4?1.3:sign>0?i:3-i,thumb:i===4,
        knuckle:digitPart(label+name,sign,i===4),tip:digitPart(label+name+'tip',sign,i===4)})),
      wristWeight:cues.map(spring), elbowWeight:cues.map(spring), palmWeight:cues.map(spring),
      fingerWeight:cues.map(spring), stroke:spring(), poses:[]};
  }
  const arms=[arm('port',1),arm('starboard',-1)];
  const headRest=head.quaternion.clone(), headGoals=[],headWeights=cues.map(spring);
  // Only read four poses from the original clips at load. The equipment mixer continues
  // to own its mechanical parts and the film uses its separate transport clock.
  const samples=new T.AnimationMixer(model);
  for (const [index,id] of cues.entries()) {
    const action=samples.clipAction(clips.get('ACT_'+id));
    action.play();action.time=sampleSeconds[index];action.paused=true;samples.update(0);
    for (const arm of arms) arm.poses.push({elbow:modelPoint(arm.fore),wrist:modelPoint(arm.hand),palm:modelQ(arm.hand),
      upper:modelQ(arm.upper),fore:modelQ(arm.fore),localHand:arm.hand.quaternion.clone()});
    headGoals.push(head.quaternion.clone());
    action.stop();
  }
  samples.uncacheRoot(model);

  function palmBasis(distal,normal) {
    distal.normalize();
    normal.addScaledVector(distal,-normal.dot(distal)).normalize();
    return quat().setFromRotationMatrix(new T.Matrix4().makeBasis(distal,vec().crossVectors(normal,distal),normal));
  }
  // The palm lies on the sternum, with the knuckles readable from the front.
  // Its axial turn originates in the forearm instead of uncorking through a single cuff.
  const port=arms[0],contact=port.poses[2];
  const bindGlove=palmBasis(vec(-.184,-.060,.002),vec(.32,-.96,0));
  const contactGlove=palmBasis(vec(.63,.18,-.76),vec(-.43,.87,-.23));
  contact.wrist.set(.795,.778,.272);
  contact.elbow.set(.43,.91,.70);
  contact.palm.copy(contactGlove).multiply(bindGlove.invert()).multiply(port.handBind);
  const foreAxis=vec(0,1,0).applyQuaternion(contact.fore);
  const change=contact.palm.clone().multiply(contact.fore.clone().multiply(port.handLocal).invert());
  if(change.w<0)change.set(-change.x,-change.y,-change.z,-change.w);
  const axial=foreAxis.x*change.x+foreAxis.y*change.y+foreAxis.z*change.z;
  contact.fore.premultiply(quat().setFromAxisAngle(foreAxis,clamp(2*Math.atan2(axial,change.w)*.50,-1.0,1.0)));
  contact.localHand.copy(contact.fore).invert().multiply(contact.palm);

  const point=vec(), pole=vec(),ray=vec(),upperAim=vec(),foreAim=vec(),referenceDir=vec(),previousBend=vec();
  const elbowPos=vec(),armOffset=vec();
  const upperSwing=quat(),foreSwing=quat(),upperAbs=quat(),foreAbs=quat(),handAbs=quat();
  const relative=quat(),tempQ=quat(),upperRef=quat(),foreRef=quat(),handRef=quat(),identity=quat();
  let elapsed=0,clock=0,gesture='neutral';
  const channels=[headWeights,...arms.flatMap(a=>[a.elbowWeight,a.wristWeight,a.palmWeight,a.fingerWeight])];
  function cue(id) {
    if (id!=='neutral'&&!cues.includes(id)) return;
    if (id===gesture&&id!=='wave') return;
    const repeatWave=id==='wave'&&gesture==='wave'&&arms[0].wristWeight[0].x>.6;
    for (const group of channels) for(const state of group)state.depart=state.x;
    gesture=id;elapsed=repeatWave?.70:0;
  }
  function weight(i,delay,still,prior) {
    const active=cues[i]===gesture;
    if(still)return Number(active);
    const index=cues.indexOf(gesture);
    const reach=index<0?.85:reaches[index];
    const rise=ramp(elapsed,delay,delay+reach);
    const arrive=active?(i===0?1-ramp(elapsed,2.15+delay,2.99+delay):1):0;
    return prior*(1-rise)+arrive*rise;
  }
  function blendRot(out,rest,poses,weights,getRotation) {
    let total=0;
    for(const state of weights)total+=state.x;
    let accumulated=Math.max(0,1-total);
    out.copy(rest);
    for(let i=0;i<weights.length;i++) {
      const w=weights[i].x;
      if(w<.000001)continue;
      accumulated+=w;
      out.slerp(getRotation(poses[i]),w/accumulated);
    }
    return out.normalize();
  }
  const palmOf=pose=>pose.palm,upperOf=pose=>pose.upper,foreOf=pose=>pose.fore,handOf=pose=>pose.localHand, rotationOf=value=>value;
  function addRotation(q,axis,angle) { q.multiply(tempQ.setFromAxisAngle(axis,angle)); }
  function aimCorrection(out,reference,aim) {
    out.setFromUnitVectors(referenceDir.copy(Y).applyQuaternion(reference),aim);
    const angle=out.angleTo(identity);
    // Near an opposite heading the "shortest" swing has two competing axes.
    // Preserve the source roll throughout that region and only correct small deviations.
    const gain=(1-ramp(angle,1.4,2.65))*Math.min(1,.95/Math.max(.001,angle));
    out.slerp(identity,1-gain).normalize();
  }
  function seatJoint(node,target,dt,still,rate,velocityLimit) {
    target.normalize();
    if(still){node.quaternion.copy(target);return;}
    const angle=node.quaternion.angleTo(target);
    if(angle<.000001){node.quaternion.copy(target);return;}
    const portion=Math.min(1-Math.exp(-rate*dt),velocityLimit*dt/angle);
    node.quaternion.slerp(target,portion).normalize();
  }
  function fingerPose(part,flex,spread) {
    part.object.quaternion.copy(part.rest);
    addRotation(part.object.quaternion,part.spread,spread);
    addRotation(part.object.quaternion,part.curl,flex);
  }
  function performArm(a,dt,still) {
    const sign=a.sign, near=sign===1, delay=near?0:.11;
    for(let i=0;i<cues.length;i++){
      follow(a.elbowWeight[i],weight(i,delay,still,a.elbowWeight[i].depart),16,dt,still);
      follow(a.wristWeight[i],weight(i,delay+.08,still,a.wristWeight[i].depart),13,dt,still);
      follow(a.palmWeight[i],weight(i,delay+.14,still,a.palmWeight[i].depart),12.5,dt,still);
      follow(a.fingerWeight[i],weight(i,delay+.19,still,a.fingerWeight[i].depart),11.5,dt,still);
    }
    const wave=a.wristWeight[0].x,wonder=a.wristWeight[1].x,heart=a.wristWeight[2].x,brace=a.wristWeight[3].x;
    const idle=Math.max(0,1-wave-wonder-heart-brace);
    const breath=still?0:Math.sin(clock*1.29+(near?0:.39)+.15*Math.sin(clock*.47));
    const drift=still?0:Math.sin(clock*.79+(near?.12:2.12));
    const listen=still?0:Math.sin(clock*.95+(near?.55:2.64));
    const beat=gesture==='wave'&&!still?
      -.48*bump(elapsed,.62,.91,1.09)+bump(elapsed,.94,1.24,1.48)
      -.81*bump(elapsed,1.29,1.58,1.85)+.56*bump(elapsed,1.62,1.87,2.10)
      -.19*bump(elapsed,1.90,2.13,2.41):0;
    const waveBeat=follow(a.stroke,beat,23,dt,still)*(near?1:.14);
    // Absolute wrist and pole locations stay in the suit's own metres. Blending
    // locations first avoids elbow/wrist snapping between largely opposed rotations.
    point.copy(a.wrist);pole.copy(a.elbow);
    for(let i=0;i<cues.length;i++) {
      point.addScaledVector(armOffset.subVectors(a.poses[i].wrist,a.wrist),a.wristWeight[i].x);
      pole.addScaledVector(armOffset.subVectors(a.poses[i].elbow,a.elbow),a.elbowWeight[i].x);
    }
    const heartArc=4*heart*(1-heart),liftArc=4*wave*(1-wave);
    point.x+=idle*(.085+.020*drift)+waveBeat*.095+wonder*.027*listen+brace*.021*breath;
    point.y+=idle*(.045+.033*breath)+wave*.019*breath+wonder*.037*breath+heart*.008*breath+brace*.029*listen+liftArc*.055;
    point.z+=sign*(idle*(.042+.022*listen)+heartArc*.105+liftArc*.06+wonder*.022*drift+brace*.019*breath);
    pole.y+=.023*breath+liftArc*.06;
    pole.z+=sign*(.022*drift+heartArc*.105);
    // Two-link reach with a soft elbow. Keeping a little bend at full extension
    // prevents the elbow plane from flipping as the performer approaches a stop.
    ray.subVectors(point,a.shoulder);
    const reach=clamp(ray.length(),Math.abs(a.upperLen-a.foreLen)+.021,a.upperLen+a.foreLen-.008);
    ray.normalize();point.copy(a.shoulder).addScaledVector(ray,reach);
    blendRot(upperRef,a.upperBind,a.poses,a.elbowWeight,upperOf);
    blendRot(foreRef,a.foreBind,a.poses,a.wristWeight,foreOf);
    blendRot(handRef,a.handLocal,a.poses,a.palmWeight,handOf);
    referenceDir.copy(Y).applyQuaternion(upperRef);
    // The bend plane becomes ambiguous when the sleeve nearly straightens. Transport
    // the previous plane through that interval: the elbow cannot turn inside out.
    pole.sub(a.shoulder);pole.lerp(referenceDir.multiplyScalar(a.upperLen),.42);
    pole.addScaledVector(ray,-pole.dot(ray));
    const strength=pole.length();
    previousBend.copy(a.bend).addScaledVector(ray,-a.bend.dot(ray));
    if(still||previousBend.lengthSq()<.00001)a.bend.copy(pole).normalize();
    else{
      previousBend.normalize();
      let turn=0;
      if(strength>.045) {
        pole.divideScalar(strength);
        turn=Math.atan2(ray.dot(armOffset.crossVectors(previousBend,pole)),previousBend.dot(pole));
      }
      a.bend.copy(previousBend).applyAxisAngle(ray,clamp(turn,-4.0*dt,4.0*dt));
    }
    pole.copy(a.bend);
    const along=(a.upperLen*a.upperLen-a.foreLen*a.foreLen+reach*reach)/(2*reach);
    const sideways=Math.sqrt(Math.max(0,a.upperLen*a.upperLen-along*along));
    elbowPos.copy(a.shoulder).addScaledVector(ray,along).addScaledVector(pole,sideways);
    upperAim.subVectors(elbowPos,a.shoulder).normalize();foreAim.subVectors(point,elbowPos).normalize();
    aimCorrection(upperSwing,upperRef,upperAim);
    aimCorrection(foreSwing,foreRef,foreAim);

    blendRot(handAbs,a.handBind,a.poses,a.palmWeight,palmOf);
    // Model-space wrist deviations. The hand traces a shallow lateral arc on the wave;
    // a held heart stays planted while the elbow accommodates the body's breath.
    handAbs.premultiply(tempQ.setFromAxisAngle(Z, waveBeat*.30+idle*(.045*breath+.025*drift)+wonder*.066*listen+brace*.034*breath+heart*.016*drift));
    handAbs.premultiply(tempQ.setFromAxisAngle(Y,sign*(waveBeat*.065+wonder*.078*drift+idle*.035*listen)));
    upperAbs.copy(upperSwing).multiply(upperRef);
    foreAbs.copy(foreSwing).multiply(foreRef);
    // Pressure sleeves resist a sudden rotation. Follow in local space so a cue
    // arriving partway through a reach carries on from the actual displayed joint.
    seatJoint(a.upper,tempQ.copy(a.parentInverse).multiply(upperAbs),dt,still,21,3.25);
    seatJoint(a.fore,tempQ.copy(upperAbs).invert().multiply(foreAbs),dt,still,19,3.85);
    relative.copy(handRef).invert().multiply(tempQ.copy(foreAbs).invert()).multiply(handAbs);
    const deviation=relative.angleTo(identity);
    const correction=(1-ramp(deviation,1.55,2.76))*Math.min(1,.84/Math.max(.001,deviation));
    handRef.multiply(tempQ.identity().slerp(relative,correction));
    seatJoint(a.hand,handRef,dt,still,17,4.42);

    for(const digit of a.digits){
      const r=digit.rank,thumb=digit.thumb;
      const [fw,fo,fh,fb]=a.fingerWeight;
      const fi=Math.max(0,1-fw.x-fo.x-fh.x-fb.x);
      const tendon=still?0:Math.sin(clock*1.06-r*.27+(near?0:1.86));
      const littleFollow=still?0:Math.sin(clock*.67-r*.16+(near?0:1.4));
      // The resting glove and the listening hand form an uneven finger cascade.
      // Contact settles from index to little finger, with a looser distal joint.
      const rest=(thumb?.15:.135+.066*r)+(.040+.009*r)*tendon;
      const open=(thumb?.13:.042+.025*r)+waveBeat*(.042+.012*r)+.025*tendon;
      const offer=(thumb?.11:.032+.108*r)+(thumb?.055:.038+.012*r)*littleFollow;
      const contact=(thumb?.15:.065+.047*r)+(.024+.010*r)*tendon;
      const guard=(thumb?.17:.097+.055*r)+.056*tendon;
      const curl=fi*rest+fw.x*open+fo.x*offer+fh.x*contact+fb.x*guard;
      const palmFan=(thumb?-.36*sign:(r-1.5)*.092*sign);
      const spread=palmFan*(.28*fi+fw.x+.69*fo.x+.70*fh.x+.89*fb.x);
      const padFollow=still?0:.024*Math.sin(clock*1.06-r*.27-.29+(near?0:1.86));
      fingerPose(digit.knuckle,curl,spread);
      fingerPose(digit.tip,curl*(thumb?.64:.73)+padFollow,0);
    }
  }
  function update(dt,still) {
    dt=clamp(dt,0,.12);
    if(!still){clock+=dt;elapsed+=dt;}
    for(let i=0;i<cues.length;i++)follow(headWeights[i],weight(i,0,still,headWeights[i].depart),15,dt,still);
    for(const a of arms)performArm(a,dt,still);
    blendRot(head.quaternion,headRest,headGoals,headWeights,rotationOf);
    if(!still){
      addRotation(head.quaternion,Y,.022*Math.sin(clock*.77+.5)+.012*Math.sin(clock*1.16));
      addRotation(head.quaternion,Z,.013*Math.sin(clock*1.29-.25));
    }
    if(gesture==='wave'&&!still&&elapsed>=3.24){cue('neutral');return true;}
    return false;
  }
  return {cue,update};
}

