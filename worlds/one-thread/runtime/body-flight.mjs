// Model space: nose +X, helmet crown +Y, port +Z. The native rail supplies
// the change in its forward tangent projected onto its transported side/up frame.
// All displayed angles and dynamics are radians, measured in the suit's frame.
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const unit = x => clamp(x,0,1);
const smooth = x => {x=unit(x);return x*x*(3-2*x);};
const finite = (x, fallback=0) => Number.isFinite(x)?x:fallback;
const channel = () => ({x:0,v:0});
function follow(c,target,rate,dt) {
  const displacement=c.x-target, term=c.v+rate*displacement, decay=Math.exp(-rate*dt);
  c.x=target+(displacement+term*dt)*decay;
  c.v=(c.v-rate*term*dt)*decay;
  return c.x;
}
// A look has an onset, a quiet hold, and a release. A second, shorter glance
// breaks the symmetry; the astronaut can look around even at the held camera mark.
function glance(phase,start,extent) {
  const t=(phase-start)/extent;
  return smooth(t/.29)*(1-smooth((t-.55)/.45));
}
export function createFlightBody(T,asset) {
  const find=name=>{
    const joint=asset.scene.getObjectByName(name);
    if(!joint)throw Error('Missing astronaut flight joint '+name);
    return joint;
  };
  const head=find('MS_Head'),shell=head.parent;
  const legs=['Port','Starboard'].map((label,index)=>({
    side:index===0?1:-1, hip:find('MS_'+label+'Hip'),knee:find('MS_'+label+'Knee'),
    ankle:find('MS_'+label+'Ankle'),hipYaw:channel(),kneeYaw:channel(),ankleYaw:channel(),
    thighLift:channel(),kneeFlex:channel(),bootFlex:channel()
  }));
  const pivot=new T.Vector3(.06,.77,0),shift=new T.Vector3();
  const shellRest=shell.quaternion.clone(),shellOrigin=shell.position.clone();
  const rootQ=new T.Quaternion(),headQ=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ');
  const pose=(q,roll,yaw,pitch)=>q.setFromEuler(angles.set(roll,yaw,pitch,'YXZ'));
  const gaze=channel(),nod=channel(),bank=channel(),chestYaw=channel(),chestPitch=channel();
  const drive=channel(),tail=channel(),lift=channel(),entry=channel();
  const channels=[gaze,nod,bank,chestYaw,chestPitch,drive,tail,lift,entry];
  for(const leg of legs)channels.push(leg.hipYaw,leg.kneeYaw,leg.ankleYaw,leg.thighLift,leg.kneeFlex,leg.bootFlex);
  const state={headYaw:0,headPitch:0,chestYaw:0,chestPitch:0,chestRoll:0,bend:0,rise:0,bank:0,
    speed:0,distance:0,drive:0,portHip:0,starboardHip:0,portKnee:0,starboardKnee:0,
    portAnkle:0,starboardAnkle:0,portKneeFlex:0,starboardKneeFlex:0};
  let clock=0,lastDistance=null,wasStill=true;
  function clearChannels() {
    for(const c of channels){c.x=0;c.v=0;}
  }
  function update(delta,sample,still=false,gesture='neutral') {
    const dt=clamp(finite(delta),0,.1),fly=unit(finite(sample?.fly));
    const distance=finite(sample?.distance,lastDistance??0);
    let step=lastDistance===null?0:distance-lastDistance;
    const cut=Math.abs(step)>Math.max(9,dt*220)||delta>.25;
    lastDistance=distance;
    if(still||wasStill||fly<=.001) {
      clearChannels();
      step=0;
    }else if(cut){
      // A scroll seek changes rail position without flying the missing metres.
      // Shed the old velocity and keep the pose continuous across that frame.
      for(const c of channels)c.v=0;
      drive.x=0;
      step=0;
    }
    wasStill=still;
    const signedSpeed=dt>.00001?step/dt:0;
    const throttle=follow(drive,smooth(Math.abs(signedSpeed)/2.25),5.5,dt);
    const envelope=still?0:follow(entry,smooth((fly-.02)/.75),8,dt);
    if(envelope>.001)clock+=dt;
    const steerX=clamp(finite(sample?.steerX),-1,1);
    const steerY=clamp(finite(sample?.steerY),-1,1);
    const roadBend=clamp(finite(sample?.bend),-.8,.8),roadRise=clamp(finite(sample?.rise),-.75,.75);
    const roll=clamp(finite(sample?.bank),-.92,.92);
    // Preserve the pilot's authored intent during an explicit hand cue. The torso
    // and legs still carry the bank underneath all four authored gestures.
    const intent=gesture==='neutral'?1:gesture==='heart'?.43:.60;
    const turn=clamp(roadBend*2.55,-1,1)*throttle;
    const rateRoll=clamp(-roll*.53,-.35,.35)*throttle;
    const vertical=clamp(roadRise*2.3,-1,1)*throttle;
    const held=1-throttle*.68, beat=(clock+.95)%13.7;
    const scan=(.125*glance(beat,1.2,3.65)-.095*glance(beat,7.45,2.65))*held;
    const breath=Math.sin(clock*1.06+.22*Math.sin(clock*.31));
    const sway=Math.sin(clock*.72+.33*Math.sin(clock*.43));
    const headYaw=follow(gaze,-(.395*turn+.125*rateRoll+.093*steerX+scan+.014*sway)*intent*envelope,8.5,dt);
    const headPitch=follow(nod,(.23*vertical+.070*steerY+.022*breath+.020*glance(beat,7.65,2.1))*intent*envelope,7.4,dt);
    const shellYaw=follow(chestYaw,-(.091*turn+.031*steerX+.021*sway)*envelope,4.6,dt);
    const shellPitch=follow(chestPitch,(.104*vertical+.025*breath+.016*steerY)*envelope,3.9,dt);
    const shellRoll=follow(bank,(-roll*.15+.038*turn+.025*Math.sin(clock*.59-.45))*envelope,4.1,dt);
    pose(rootQ,shellRoll,shellYaw,shellPitch);
    shell.quaternion.copy(shellRest).multiply(rootQ);
    shift.copy(pivot).applyQuaternion(rootQ).negate().add(pivot).applyQuaternion(shellRest);
    shell.position.copy(shellOrigin).add(shift);
    // The gesture layer has just written the complete head pose. Add our gaze in
    // parent space so any extension of an authored head turn keeps its own roll.
    pose(headQ,-shellRoll*.48,headYaw,headPitch);
    head.quaternion.premultiply(headQ);
    const trailing=follow(tail,(turn+.33*rateRoll+.14*steerX)*envelope,4.35,dt);
    const climbing=follow(lift,(vertical+.14*steerY)*envelope,3.6,dt);
    for(const leg of legs) {
      const side=leg.side,near=side===1;
      const float=Math.sin(clock*(near?.81:.63)+(near?.18:1.65)+.27*Math.sin(clock*.36));
      const settle=Math.sin(clock*(near?.56:.69)+(near?1.16:3.44));
      const inside=unit(side*trailing),outside=unit(-side*trailing);
      // Feet trail away from the bend. An inside knee gathers while the
      // outside leg lengthens. Distinct follow rates give boots their own inertia.
      const hip=follow(leg.hipYaw,-trailing*(near?.285:.32)+envelope*(.030*float+side*.021),near?5.0:4.3,dt);
      const knee=follow(leg.kneeYaw,-trailing*(near?.118:.091)+envelope*.021*settle,near?3.6:3.15,dt);
      const ankle=follow(leg.ankleYaw,-trailing*.047+envelope*.020*float,near?2.65:3,dt);
      const thigh=follow(leg.thighLift,envelope*(.063*float+.036*settle)-.10*climbing+.145*inside-.053*outside,near?4.35:3.85,dt);
      const flex=follow(leg.kneeFlex,envelope*(-.074*float-.038*settle-.025)-.235*inside+.085*outside+.076*climbing,near?3.75:3.25,dt);
      const boot=follow(leg.bootFlex,envelope*(.061*settle+.028*float)+.087*inside-.05*outside-.053*climbing,near?2.9:2.65,dt);
      pose(leg.hip.quaternion,side*.021*inside,hip,thigh);
      pose(leg.knee.quaternion,0,knee,flex);
      pose(leg.ankle.quaternion,side*.044*inside,ankle,boot);
    }
    state.headYaw=headYaw;state.headPitch=headPitch;state.chestYaw=shellYaw;state.chestPitch=shellPitch;state.chestRoll=shellRoll;
    state.bend=roadBend;state.rise=roadRise;state.bank=roll;state.speed=signedSpeed;state.distance=distance;state.drive=throttle;
    state.portHip=legs[0].hipYaw.x;state.starboardHip=legs[1].hipYaw.x;
    state.portKnee=legs[0].kneeYaw.x;state.starboardKnee=legs[1].kneeYaw.x;
    state.portKneeFlex=legs[0].kneeFlex.x;state.starboardKneeFlex=legs[1].kneeFlex.x;
    state.portAnkle=legs[0].ankleYaw.x;state.starboardAnkle=legs[1].ankleYaw.x;
  }
  return {state,update};
}
