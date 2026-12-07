// The first visible pose is rasterized into a small depth buffer. Each chosen
// pixel keeps its triangle and perspective-correct barycentric coordinates.
// Afterwards the dots travel on the same animated surfaces as the real suit.
const names = ['suit', 'visor', 'reel', 'film'];

function family(mesh) {
  for (let n = mesh; n; n = n.parent) {
    if (/^FILM_?0[12]/i.test(n.name)) return 3;
    if (/^MS_Reel/i.test(n.name)) return 2;
    if (/^MS_(Head|Helmet|Optics|Iris)/i.test(n.name)) return 1;
  }
  return 0;
}

function visible(mesh, root) {
  for (let n = mesh; n && n !== root.parent; n = n.parent) if (!n.visible) return false;
  return mesh.material.visible !== false && mesh.material.opacity > .04;
}

// Bring out the physical engravings and machined lips in the dust exposure.
// The smoked optical core and wound stock remain darker than the metal rims.
function reflectance(mesh,part) {
  const finish=mesh.material.name.toLowerCase();
  if(part===1) {
    if(/burnished brass edge|engraved anodised scale|polished edge alloy|front crown|warm engraving/.test(finish))return .29;
    if(/smoked optical core|light trap|grained camera leather/.test(finish))return -.12;
    if(/magnesium|bead-blasted nickel/.test(finish))return .075;
  }
  if(part===2) return /polished edge|bead-blasted|magnesium/.test(finish)?.20:/wound acetate/.test(finish)?-.10:.025;
  if(part===0 && /topstitch|stitched piping|palladium|stitch|reinforcement/.test(finish))return .12;
  return 0;
}

function freezeMesh(mesh, camera) {
  const view = camera.matrixWorldInverse.clone().multiply(mesh.matrixWorld);
  const transforms = [];
  if (mesh.isSkinnedMesh) {
    const left = view.clone().multiply(mesh.bindMatrixInverse);
    const skeleton = mesh.skeleton;
    for (let i = 0; i < skeleton.bones.length; i++) {
      transforms.push(left.clone().multiply(skeleton.bones[i].matrixWorld)
        .multiply(skeleton.boneInverses[i]).multiply(mesh.bindMatrix).elements);
    }
  }
  const geometry = mesh.geometry, part=family(mesh);
  return {mesh, part, reflectance:reflectance(mesh,part), attrs:geometry.attributes, index:geometry.index,
    morph:geometry.morphAttributes.position, weights:mesh.morphTargetInfluences?.slice(),
    relative:geometry.morphTargetsRelative, transforms, view:view.elements, cursor:0, face:0,
    projected:new Float32Array(geometry.attributes.position.count*5)};
}

// Vertex transforms are snapshotted before yielding the main thread. An early
// left boot and a late helmet are therefore rasterized from the same moment.
function vertex(record, i, proj, width, height) {
  const {attrs,morph,weights,transforms,view,projected}=record, p=attrs.position;
  let x=p.getX(i), y=p.getY(i), z=p.getZ(i);
  if (morph && weights) {
    const ox=x, oy=y, oz=z;
    for (let j=0; j<weights.length; j++) {
      if (!weights[j]) continue;
      x+=(morph[j].getX(i)-(record.relative?0:ox))*weights[j];
      y+=(morph[j].getY(i)-(record.relative?0:oy))*weights[j];
      z+=(morph[j].getZ(i)-(record.relative?0:oz))*weights[j];
    }
  }
  let vx=0,vy=0,vz=0;
  if (transforms.length) {
    const joints=attrs.skinIndex, w=attrs.skinWeight;
    for (let j=0;j<4;j++) {
      const influence=w.getComponent(i,j);
      if (!influence) continue;
      const m=transforms[joints.getComponent(i,j)];
      vx+=influence*(m[0]*x+m[4]*y+m[8]*z+m[12]);
      vy+=influence*(m[1]*x+m[5]*y+m[9]*z+m[13]);
      vz+=influence*(m[2]*x+m[6]*y+m[10]*z+m[14]);
    }
  } else {
    vx=view[0]*x+view[4]*y+view[8]*z+view[12];
    vy=view[1]*x+view[5]*y+view[9]*z+view[13];
    vz=view[2]*x+view[6]*y+view[10]*z+view[14];
  }
  const at=i*5, reciprocal=1/(proj[3]*vx+proj[7]*vy+proj[11]*vz+proj[15]);
  projected[at]=(.5+.5*(proj[0]*vx+proj[4]*vy+proj[8]*vz+proj[12])*reciprocal)*width;
  projected[at+1]=(.5-.5*(proj[1]*vx+proj[5]*vy+proj[9]*vz+proj[13])*reciprocal)*height;
  projected[at+2]=reciprocal; projected[at+3]=vx; projected[at+4]=vy;
}

function face(record, id, offset, raster) {
  const {width,height,depth,owners,faces,bs,cs,light}=raster;
  const {projected:vs,index}=record;
  const a=(index?index.getX(offset):offset)*5, b=(index?index.getX(offset+1):offset+1)*5,
    c=(index?index.getX(offset+2):offset+2)*5;
  const ax=vs[a], ay=vs[a+1], az=vs[a+2], bx=vs[b], by=vs[b+1], bz=vs[b+2],
    cx=vs[c], cy=vs[c+1], cz=vs[c+2];
  if (az<=0 || bz<=0 || cz<=0) return;
  const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)), x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5));
  const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)), y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5));
  if (x1<x0 || y1<y0) return;
  const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if (Math.abs(det)<.00001) return;
  const abx=vs[b+3]-vs[a+3], aby=vs[b+4]-vs[a+4], abz=1/az-1/bz;
  const acx=vs[c+3]-vs[a+3], acy=vs[c+4]-vs[a+4], acz=1/az-1/cz;
  const nx=aby*acz-abz*acy, ny=abz*acx-abx*acz, nz=abx*acy-aby*acx;
  const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1, sign=nz<0?-1:1;
  const lambert=Math.max(0,sign*(-.49*nx+.67*ny+.56*nz)/length);
  const shade=.21+.65*lambert+.10*(1-Math.abs(nz)/length);
  const da=(by-cy)/det, db=(cy-ay)/det;
  for(let y=y0;y<=y1;y++) {
    let wa=((by-cy)*(x0+.5-cx)+(cx-bx)*(y+.5-cy))/det;
    let wb=((cy-ay)*(x0+.5-cx)+(ax-cx)*(y+.5-cy))/det;
    let pixel=y*width+x0;
    for(let x=x0;x<=x1;x++,pixel++,wa+=da,wb+=db) {
      const wc=1-wa-wb;
      if (wa<0 || wb<0 || wc<0) continue;
      const inv=wa*az+wb*bz+wc*cz;
      if(inv<=depth[pixel]) continue;
      depth[pixel]=inv; owners[pixel]=id; faces[pixel]=offset;
      bs[pixel]=wb*bz/inv; cs[pixel]=wc*cz/inv; light[pixel]=Math.round(shade*255);
    }
  }
}

function exposure(model,camera,aspect) {
  const width=385,height=Math.max(80,Math.min(980,Math.round(width/aspect))), n=width*height;
  const surface=[], owners=new Int16Array(n);
  owners.fill(-1);
  model.updateWorldMatrix(true,true); camera.updateWorldMatrix(true,false);
  model.traverse(m=>{
    if(m.isMesh && visible(m,model) && m.geometry.attributes.position) surface.push(freezeMesh(m,camera));
  });
  const raster={width,height,owners,depth:new Float32Array(n),faces:new Uint32Array(n),
    bs:new Float32Array(n),cs:new Float32Array(n),light:new Uint8Array(n)};
  return {raster,surface,projection:camera.projectionMatrix.elements.slice(),next:0};
}

function develop(exposure,until) {
  const {raster,surface,projection}=exposure;
  while(exposure.next<surface.length && performance.now()<until) {
    const item=surface[exposure.next], count=item.attrs.position.count;
    if(item.cursor<count) {
      const end=Math.min(item.cursor+768,count);
      for(;item.cursor<end;item.cursor++) vertex(item,item.cursor,projection,raster.width,raster.height);
    } else {
      const total=item.index?.count??count, end=Math.min(item.face+2304,total);
      for(;item.face<end;item.face+=3)face(item,exposure.next,item.face,raster);
      if(item.face>=total) {
        // Triangles have deposited their exact weights into the depth buffer.
        item.projected=null;
        exposure.next++;
      }
    }
  }
  return exposure.next===surface.length;
}

function noise(i) {
  i=Math.imul(i^(i>>>16),0x45d9f3b);
  i=Math.imul(i^(i>>>16),0x45d9f3b);
  return ((i^(i>>>16))>>>0)/4294967296;
}
function extract({surface,raster},amount) {
  const {width,height,owners,faces,bs,cs,light}=raster, pools=[[],[],[],[]];
  const illuminated = new Float32Array(owners.length);
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++) {
    const p=y*width+x, id=owners[p];
    if(id<0) continue;
    const part=surface[id].part, metal=surface[id].reflectance, around=[owners[p-1],owners[p+1],owners[p-width],owners[p+width]];
    const edge=around.includes(-1), seam=around.some(v=>v!==id);
    illuminated[p]=Math.max(.16,Math.min(1,light[p]/255+(edge?.31:seam?.15:0)+(part===2?.08:0)+metal));
    // One highest-ranked grain in each 2x2 cell gets first choice. The
    // contour has a second, very fine line of grains where the light catches.
    const threshold=noise((x>>1)+1427*(y>>1))*4|0;
    const stagger=(x%2)+2*(y%2)===threshold;
    const rank=noise(p+251)+(stagger?.68:0)+(edge?.53:seam?.12:0)+metal*1.05;
    pools[part].push({p,rank});
  }
  for(const pool of pools)pool.sort((a,b)=>b.rank-a.rank);
  const fractions=[.565,.225,.12,.09], chosen=[];
  let unused=0;
  for(let i=0;i<4;i++) {
    const goal=Math.round(amount*fractions[i]);
    const selected=pools[i].splice(0,goal);
    chosen.push(...selected);
    unused+=goal-selected.length;
  }
  if(unused>0)chosen.push(...pools[0].concat(pools[1],pools[2]).sort((a,b)=>b.rank-a.rank).slice(0,unused));
  // Interleave body, reel and film through the same particle stream.
  chosen.sort((a,b)=>noise(a.p+37)-noise(b.p+37));
  const batches=new Map(), targets=[];
  for(const {p} of chosen) {
    const record=surface[owners[p]], mesh=record.mesh, index=record.index, offset=faces[p];
    let batch=batches.get(mesh);
    if(!batch) {
      batch={mesh,points:[],ids:[],xyz:null,lookup:new Map(),matrix:mesh.matrixWorld.clone(),tmp:mesh.position.clone()};
      batches.set(mesh,batch);
    }
    const corners=[];
    for(let j=0;j<3;j++) {
      const id=index?index.getX(offset+j):offset+j;
      if(!batch.lookup.has(id)){ batch.lookup.set(id,batch.ids.length*3);batch.ids.push(id); }
      corners.push(batch.lookup.get(id));
    }
    const target={x:0,y:0,light:illuminated[p],part:names[record.part]};
    const b=bs[p], c=cs[p];
    batch.points.push({a:corners[0],b:corners[1],c:corners[2],wa:1-b-c,wb:b,wc:c,target});
    targets.push(target);
  }
  for(const batch of batches.values()){
    batch.xyz=new Float32Array(batch.ids.length*3);batch.lookup=null;
    batch.rigid=!batch.mesh.isSkinnedMesh&&!batch.mesh.geometry.morphAttributes.position;
    if(batch.rigid)for(let i=0;i<batch.ids.length;i++)batch.mesh.getVertexPosition(batch.ids[i],batch.tmp).toArray(batch.xyz,i*3);
  }
  return {batches,targets};
}

function track(plate,camera,width,height) {
  for(const b of plate.batches.values()) {
    const m=b.matrix.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(b.mesh.matrixWorld).elements;
    if(!b.rigid)for(let i=0;i<b.ids.length;i++) b.mesh.getVertexPosition(b.ids[i],b.tmp).toArray(b.xyz,i*3);
    const xyz=b.xyz;
    for(const f of b.points) {
      const x=xyz[f.a]*f.wa+xyz[f.b]*f.wb+xyz[f.c]*f.wc;
      const y=xyz[f.a+1]*f.wa+xyz[f.b+1]*f.wb+xyz[f.c+1]*f.wc;
      const z=xyz[f.a+2]*f.wa+xyz[f.b+2]*f.wb+xyz[f.c+2]*f.wc;
      const iw=1/(m[3]*x+m[7]*y+m[11]*z+m[15]);
      f.target.x=width*(.5+.5*(m[0]*x+m[4]*y+m[8]*z+m[12])*iw);
      f.target.y=height*(.5-.5*(m[1]*x+m[5]*y+m[9]*z+m[13])*iw);
    }
  }
  return plate.targets;
}

export function createSilhouette() {
  let developing=null,plate=null,previousModel=null,previousAspect=0,queued=0,closed=false;
  function step() {
    queued=0;
    if(closed||!developing||document.hidden)return;
    if(develop(developing,performance.now()+7)) {
      plate=extract(developing,previousAspect>.9?2700:2200);
      developing=null;
    } else queued=requestAnimationFrame(step);
  }
  function sample(width,height) {
    const native=window.__three, model=native?.hero?.figure?.state.model;
    if(closed || !model || width<1 || height<1 || !document.documentElement.classList.contains('cinematic-flight-staged'))return null;
    const aspect=width/height;
    if(model!==previousModel || Math.abs(aspect/previousAspect-1)>.28) {
      cancelAnimationFrame(queued);queued=0;plate=null;
      previousModel=model;previousAspect=aspect;
      developing=exposure(model,native.camera,aspect);
    }
    if(!plate) {
      if(!queued && developing) step();
      return null;
    }
    if(plate.targets.length<180)return null;
    return track(plate,native.camera,width,height);
  }
  return {sample,dispose() {
    closed=true;cancelAnimationFrame(queued);
    developing=null;plate=null;previousModel=null;
  }};
}
