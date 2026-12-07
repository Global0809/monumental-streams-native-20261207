// Phase 02 exhibition objects. All coordinates belong to the original chapter spaces.
// The host supplies its existing Three.js namespace and its own chapter update clock.
const radians = degrees => degrees * Math.PI / 180;

function segmentedSurface(T) {
  const positions = [], colors = [], indices = [];
  const rgb = new T.Color();
  return {
    quad(a,b,c,d,tint) {
      const base = positions.length / 3;
      rgb.set(tint);
      for (const point of [a,b,c,d]) {
        positions.push(...point);
        colors.push(rgb.r,rgb.g,rgb.b);
      }
      indices.push(base,base+1,base+2,base,base+2,base+3);
    },
    geometry() {
      const mesh = new T.BufferGeometry();
      mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      mesh.setIndex(indices);
      mesh.computeVertexNormals();
      mesh.computeBoundingSphere();
      return mesh;
    }
  };
}

function installMeridian(T, chapter) {
  const mount = new T.Group();
  mount.name='Monumental / Atlas meridian';
  mount.position.set(0,0,-.35);
  const instrument = new T.Group();
  instrument.rotation.set(-.15,.21,-.16);
  mount.add(instrument);
  chapter.group.add(mount);

  const alloy = segmentedSurface(T);
  const inlay = segmentedSurface(T);
  const polar = (radius, angle, z) => [radius*Math.cos(angle),radius*Math.sin(angle),z];
  function etchedFace(surface, inner, outer, start, stop, height, color) {
    const count=Math.max(1,Math.ceil((stop-start)/2.4));
    for(let i=0;i<count;i++) {
      const a=radians(start+(stop-start)*i/count);
      const b=radians(start+(stop-start)*(i+1)/count);
      surface.quad(polar(inner,a,height),polar(outer,a,height),polar(outer,b,height),polar(inner,b,height),color);
    }
  }
  function metalSector(inner,outer,start,stop,z,depth) {
    const bevel=Math.min(.055,(outer-inner)*.22);
    const radius=[inner,inner,inner+bevel,outer-bevel,outer,outer,inner];
    const level=[z-depth,z-bevel,z,z,z-bevel,z-depth,z-depth];
    const finish=['#33363c','#b6a39c','#767777','#bbb4af','#404047','#292a2d'];
    const count=Math.max(2,Math.ceil((stop-start)/2));
    for(let i=0;i<count;i++) {
      const a=radians(start+(stop-start)*i/count), b=radians(start+(stop-start)*(i+1)/count);
      for(let edge=0;edge<radius.length-1;edge++){
        alloy.quad(polar(radius[edge],a,level[edge]),polar(radius[edge+1],a,level[edge+1]),polar(radius[edge+1],b,level[edge+1]),polar(radius[edge],b,level[edge]),finish[edge]);
      }
    }
    for(const edge of [start,stop]) {
      const a=radians(edge);
      alloy.quad(polar(inner,a,z-depth),polar(outer,a,z-depth),polar(outer,a,z-bevel),polar(inner,a,z-bevel),'#645d60');
    }
  }
  // Broken sectors leave long openings through which the red cross and floating stones remain visible.
  for(const [start,stop] of [[-11,49],[57,97],[118,173],[186,218],[229,274],[299,336]]) {
    metalSector(7.56,7.97,start,stop,0,.26);
    etchedFace(inlay,7.61,7.647,start+1,stop-1,.006,'#af6455');
    etchedFace(inlay,7.91,7.944,start+1,stop-1,.008,'#bcb2a9');
    for(let a=Math.ceil((start+2)/2.5)*2.5;a<stop-1;a+=2.5) {
      const major=Math.abs(a/10-Math.round(a/10))<.01;
      etchedFace(inlay,major?7.68:7.77,7.876,a,a+(major?.52:.32),.011,major?'#ded2be':'#908784');
    }
  }
  for(const [start,stop] of [[8,70],[106,164],[201,258],[284,342]]) {
    metalSector(6.92,7.04,start,stop,-.23,.10);
    etchedFace(inlay,6.97,7.002,start+.8,stop-.8,-.222,'#b65d49');
  }
  for(const angle of [15,81,148,207,251,318]) {
    metalSector(7.06,7.55,angle-1,angle+.8,-.12,.15);
  }
  // A finer inner scale sits behind the target. Three uneven windows leave the cross clear.
  for(const [start,stop] of [[18,63],[130,154],[207,261]]) {
    metalSector(3.56,3.63,start,stop,-.48,.08);
    etchedFace(inlay,3.56,3.582,start,stop,-.469,'#ac8e7d');
    for(let a=Math.ceil(start/5)*5;a<stop;a+=5) {
      etchedFace(inlay,a%15===0?3.34:3.46,3.55,a,a+.55,-.469,a%15===0?'#d5b5a5':'#997e77');
    }
  }
  // Three calibrated inlets pick up the same crimson as the central signal.
  for(const [a,size] of [[42,5.7],[161,3.7],[311,6.1]]) {
    etchedFace(inlay,7.65,7.79,a,a+size,.017,'#ff663e');
  }
  const metal=new T.Mesh(alloy.geometry(),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.79,roughness:.29,envMapIntensity:1.18,side:T.DoubleSide
  }));
  const engraving=new T.Mesh(inlay.geometry(),new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide
  }));
  instrument.add(metal,engraving);
  chapter.onUpdate(({t})=>{
    instrument.rotation.z=-.16+.024*Math.sin(t*.19);
    instrument.rotation.y=.21+.042*Math.sin(t*.13);
  });
}

function installFilm(T,chapter,loader) {
  const group=new T.Group();
  group.name='Monumental / Silver halide contact ribbon';
  chapter.group.add(group);
  const film=loader.load(new URL('./film-stock.webp',import.meta.url).href);
  film.colorSpace=T.SRGBColorSpace;
  film.wrapS=T.RepeatWrapping;
  film.anisotropy=4;
  const material=new T.MeshStandardMaterial({
    map:film,emissiveMap:film,emissive:'#d3b39a',emissiveIntensity:.33,
    color:'#e2c2af',metalness:.22,roughness:.38,alphaTest:.46,side:T.DoubleSide
  });
  const guide=new T.CatmullRomCurve3([
    [-22,1.9,-7],[-16,3.9,-12],[-11.5,6.6,-12],[-7.5,6.1,-10],
    [-5.1,3.9,-7],[-3.7,1.86,-4.2],[-1.0,1.40,-3.8],
    [2.5,1.45,-4.6],[5.1,2.55,-7.3],[7.6,5.05,-10.2],[11.4,6.9,-12.5],[16.3,7.15,-14.3],[22,6.1,-18]
  ].map(x=>new T.Vector3(...x)));
  const steps=176,position=[],uv=[],indices=[];
  const repeats=guide.getLength()/(1.58*4);
  const up=new T.Vector3(0,1,0),across=new T.Vector3(),normal=new T.Vector3(),point=new T.Vector3();
  const tangent=new T.Vector3(),edge=new T.Vector3();
  for(let i=0;i<=steps;i++) {
    const u=i/steps;
    guide.getPointAt(u,point);
    guide.getTangentAt(u,tangent);
    across.copy(up).addScaledVector(tangent,-up.dot(tangent)).normalize();
    normal.crossVectors(tangent,across).normalize();
    const roll=.20+.77*Math.sin(u*Math.PI*3-.7);
    across.multiplyScalar(Math.cos(roll)).addScaledVector(normal,Math.sin(roll));
    const half=.70+.15*Math.sin(Math.PI*u);
    for(const side of [-1,1]) {
      edge.copy(point).addScaledVector(across,side*half);
      position.push(edge.x,edge.y,edge.z);
      uv.push(u*repeats,side<0?0:1);
    }
    if(i<steps) {
      const a=i*2;
      indices.push(a,a+2,a+3,a,a+3,a+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const ribbon=new T.Mesh(geometry,material);
  group.add(ribbon);
  chapter.onUpdate(({t,local})=>{film.offset.x=-(t*.024+local*.23)%1;});
}

function installMoon(T,chapter,story,loader) {
  const mount=new T.Group();
  mount.name='Monumental / Return moon';
  chapter.group.add(mount);
  const moonMap=loader.load(new URL('./lunar-surface.jpg',import.meta.url).href);
  moonMap.wrapS=T.RepeatWrapping;
  const uniforms={albedo:{value:moonMap},reveal:{value:0}};
  const shader=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 coords;
      void main() {
        coords=uv*2.0-1.0;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      varying vec2 coords;
      uniform float reveal;
      uniform sampler2D albedo;
      void main() {
        vec2 p=coords*1.32;
        float r=length(p);
        if(r>1.30) discard;
        vec2 outward=p/max(r,.0001);
        vec2 sunDir=normalize(vec2(-.70,.72));
        float sunward=clamp(dot(outward,sunDir)*.5+.5,0.0,1.0);
        float incidence=pow(sunward,4.2);
        float z=sqrt(max(0.0,1.0-r*r));
        vec3 n=normalize(vec3(p,z));
        vec2 atlas=vec2(.53+atan(n.x,n.z)*.159155,.5+asin(clamp(n.y,-1.0,1.0))*.31831);
        float ground=texture2D(albedo,atlas).r;
        float relief=pow(max(ground,.025),1.45);
        float sun=max(dot(n,normalize(vec3(-.63,.59,-.49))),0.0);
        float limb=pow(1.0-z,3.4)*incidence;
        vec3 face=(.25+ground*.95)*vec3(.009,.012,.020);
        face+=relief*(.033+2.9*pow(sun,1.15))*vec3(1.05,.53,.31);
        face+=vec3(.58,.24,.105)*limb*limb;
        float inside=1.0-smoothstep(1.0-fwidth(r)*.8,1.0+fwidth(r)*.8,r);
        float distanceToEdge=max(r-1.0,0.0);
        float corona=(.12+.77*incidence)*exp(-distanceToEdge*40.0);
        corona+=incidence*.065*exp(-distanceToEdge*11.0);
        float light=(.16+incidence*.84);
        vec3 atmosphere=vec3(.73,.29,.16)*light;
        float alpha=inside+(1.0-inside)*corona;
        vec3 rgb=mix(atmosphere,face,inside);
        gl_FragColor=vec4(rgb,alpha*reveal);
      }
    `
  });
  const disc=new T.Mesh(new T.PlaneGeometry(153,153),shader);
  mount.add(disc);
  // A fixed sky landmark, located from the authored last view and transformed into the network's space.
  const mark=story.keys[story.count-1];
  const observer=new T.PerspectiveCamera();
  observer.position.copy(mark.pos);
  observer.up.copy(mark.up);
  observer.lookAt(mark.look);
  observer.updateMatrixWorld();
  const center=new T.Vector3(-106,48,-445).applyMatrix4(observer.matrixWorld);
  disc.position.copy(chapter.group.worldToLocal(center));
  const parentRotation=chapter.group.getWorldQuaternion(new T.Quaternion());
  disc.quaternion.copy(parentRotation.invert().multiply(observer.quaternion));
  disc.visible=false;
  chapter.onUpdate(({st})=>{
    const a=T.MathUtils.smoothstep(st.sceneF,5.56,5.97);
    uniforms.reveal.value=a*.91;
    disc.visible=a>.002;
  });
}

export function installPhase2Lookdev(T,chapters,story) {
  const loader=new T.TextureLoader();
  installMeridian(T,chapters[0]);
  installFilm(T,chapters[2],loader);
  installMoon(T,chapters[5],story,loader);
  // A vertically held phone crops the pilot's face at the last landscape camera mark.
  // Pull the lens wider as the final shot settles. Every active chapter restores normal
  // framing on a jump back, even when that jump bypasses the final chapter's own update.
  function composePortraitFinale({camera,st}) {
    const portrait=1-T.MathUtils.smoothstep(camera.aspect,.48,.96);
    if (!portrait&&camera.zoom===1) return;
    const arrival=T.MathUtils.smoothstep(st.s,story.count-2,story.count-1);
    const zoom=1-.43*portrait*arrival;
    if (Math.abs(camera.zoom-zoom)>.00001) {
      camera.zoom=zoom;
      camera.updateProjectionMatrix();
    }
  }
  for(const chapter of chapters.slice(0,6)) chapter.onUpdate(composePortraitFinale);
}

