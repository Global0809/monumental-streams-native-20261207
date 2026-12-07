// WebGL 2 compatibility path. Geometry, printed labels, placements, culling, picking,
// gesture physics, sound, and the scanner come from the same archive as WebGPU.
const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aNormal;
layout(location=1) in vec3 aPosition;
layout(location=2) in vec2 aUv;
layout(location=3) in vec4 aColor;
layout(location=4) in mat4 aInstance;
uniform mat4 uTower, uCamera;
uniform vec2 uAtlas;
uniform int uPart;
out vec3 vNormal, vWorld, vColor;
out vec2 vUv;
void main() {
  mat4 transform=uTower*aInstance;
  vWorld=(transform*vec4(aPosition,1.)).xyz;
  vNormal=normalize(transpose(inverse(mat3(transform)))*aNormal);
  vColor=aColor.rgb;
  vUv=aUv;
  if (uPart==6) {
    float cell=floor(aColor.x+.5);
    vUv=vec2((mod(cell,uAtlas.x)+aUv.x)/uAtlas.x,
             (floor(cell/uAtlas.x)+1.-aUv.y)/uAtlas.y);
  }
  gl_Position=uCamera*vec4(vWorld,1.);
  gl_Position.z=gl_Position.z*2.-gl_Position.w;
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec3 vNormal, vWorld, vColor;
in vec2 vUv;
uniform sampler2D uLabel, uPack;
uniform vec3 uEye, uKey, uRim;
uniform vec3 uCore[3];
uniform int uPart;
out vec4 frag;
float panel(vec3 dir, vec3 center, vec2 size, float radiance, float roughness) {
  vec3 forward=normalize(center);
  float angle=dot(forward,dir);
  if(angle<.01) return 0.;
  vec3 local=dir*(length(center)/angle)-center;
  vec3 across=normalize(cross(vec3(0.,1.,0.),forward));
  vec3 up=cross(forward,across);
  vec2 pos=vec2(dot(local,across),dot(local,up))/(size*.5);
  float extent=max(abs(pos.x),abs(pos.y));
  float softness=.09+roughness*.68;
  return radiance*(1.-smoothstep(.88-softness,1.+softness,extent))
      *(.72+.28*max(1.-pos.y*pos.y,0.));
}
float env(vec3 dir,float roughness) {
  return .012
    +panel(dir,vec3(2.6,-.4,-2.4),vec2(3.4,2.4),7.,roughness)
    +panel(dir,vec3(-3.,-1.6,-.8),vec2(2.4,.3),10.,roughness)
    +panel(dir,vec3(-2.2,.4,-2.8),vec2(.6,1.6),4.,roughness)
    +panel(dir,vec3(-1.4,3.,1.4),vec2(3.4,.35),6.,roughness)
    +panel(dir,vec3(2.6,1.2,2.2),vec2(.42,1.85),2.2,roughness);
}
vec3 directLight(vec3 n,vec3 v,vec3 l,float intensity,vec3 base,float metal,float rough) {
  float nl=max(dot(n,l),0.),nv=max(dot(n,v),.006);
  vec3 halfway=normalize(l+v);
  float nh=max(dot(n,halfway),0.),vh=max(dot(v,halfway),0.);
  float a=rough*rough,a2=a*a;
  float denom=nh*nh*(a2-1.)+1.;
  float distribution=a2/(3.14159*denom*denom+.00001);
  float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
  float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
  vec3 f0=mix(vec3(.04),base,metal);
  vec3 fresnel=f0+(1.-f0)*pow(1.-vh,5.);
  return intensity*nl*((1.-metal)*base/3.14159+fresnel*distribution*.5/max(gv+gl,.001));
}
void main() {
  vec3 n=normalize(vNormal),view=normalize(uEye-vWorld);
  float facing=clamp(abs(dot(n,view)),0.,1.);
  float edge=pow(1.-facing,4.);
  if (uPart==5) {
    float port=smoothstep(0.,.21,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
    frag=vec4(vColor*.99*(.42+.58*port)*(.55+.45*facing),1.);return;
  }
  if (uPart==7) {
    float spec=env(reflect(-view,n),.082);
    float fresnel=.04+.9*pow(1.-facing,5.);
    vec3 d=vWorld-uCore[1];
    float localScatter=exp(-dot(d,d)*430.)*2.4+exp(-dot(d,d)*42.)*.17;
    vec3 oxideEdge=vec3(.584,.095,.076);
    vec3 value=vec3(spec*fresnel*.9+localScatter*(.2+.8*pow(1.-facing,1.65)))+oxideEdge*(edge+.015)*vColor.r*.25;
    float alpha=clamp(.31+pow(1.-facing,5.)*.5+(1.-vColor.r)*.75,0.,1.);
    frag=vec4(value,alpha);return;
  }
  vec3 base=vColor;float rough=.38,metal=0.;
  if (uPart==1){base=vec3(.63);rough=.26;metal=1.;}
  if (uPart==2){float ring=texture(uPack,vUv).g;base=vec3(.01+ring*.018);rough=.23+ring*.24;metal=.23;}
  if (uPart==3){base=vec3(.091);rough=.98;}
  if (uPart==4){base=vec3(.012);rough=.35;metal=.30;}
  if (uPart==6) {
    vec4 ink=texture(uLabel,vUv);
    if (ink.a<.5) discard;
    base=pow(ink.rgb,vec3(2.2));rough=.55;metal=.10;
  }
  vec3 normalDelta=max(abs(dFdx(n)),abs(dFdy(n)));
  rough=clamp(rough+max(max(normalDelta.x,normalDelta.y),normalDelta.z),.10,1.);
  vec3 color=directLight(n,view,normalize(uKey),2.35,base,metal,rough);
  color+=directLight(n,view,normalize(uRim),.80,base,metal,rough);
  color+=directLight(n,view,normalize(vec3(-2.6,-1.4,-1.2)),.36,base,metal,rough);
  for(int i=0;i<3;i++){
    vec3 d=uCore[i]-vWorld;
    float dist=length(d);
    float reach=pow(max(1.-pow(dist/1.9,4.),0.),2.);
    color+=directLight(n,view,d/max(dist,.001),.40*reach/max(dist*dist,.018),base,metal,rough);
  }
  vec3 f0=mix(vec3(.04),base,metal);
  vec3 f=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-facing,5.);
  color+=env(normalize(mix(reflect(-view,n),n,rough*rough)),rough)*f*(1.-rough*.65);
  color+=(1.-metal)*base*(.070+.082*max(n.y,0.));
  frag=vec4(max(color,vec3(0.)),1.);
}`;

const screenVertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=p;
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const glareFragment = `#version 300 es
precision highp float;
uniform sampler2D uScreen;
uniform float uHeadroom;
in vec2 uv;
out vec4 frag;
void main(){
  vec3 light=texture(uScreen,uv).rgb;
  float energy=max(max(light.r,light.g),light.b);
  vec3 thresholded=light*smoothstep(.72,uHeadroom,energy);
  frag=vec4(1.-exp(-thresholded*.36),1.);
}`;
const screenFragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uScreen,uDepth,uGlare;
uniform vec2 uPixel;
uniform float uFocus;
in vec2 uv;
out vec4 frag;
void main() {
  vec3 center=texture(uScreen,uv).rgb,color=center;
  float z=texture(uDepth,uv).r;
  float distance=.1*30./max(30.-z*(30.-.1),.1);
  float radius=clamp(abs(distance-uFocus)/distance*.013/uPixel.y,0.,6.);
  if(radius>.4&&z<.9999) {
    for(int i=0;i<6;i++) {
      float a=float(i)*2.399963;
      color+=texture(uScreen,uv+vec2(cos(a),sin(a))*uPixel*radius*sqrt((float(i)+.5)/6.)).rgb;
    }
    color/=7.;
  }
  vec3 bloom=textureLod(uGlare,uv,.5).rgb*.16+textureLod(uGlare,uv,2.15).rgb*.24
    +textureLod(uGlare,uv,3.75).rgb*.46+textureLod(uGlare,uv,4.75).rgb*.34;
  if(z<.9999){
    const vec2 dirs[4]=vec2[4](vec2(.94,.34),vec2(-.34,.94),vec2(-.94,-.34),vec2(.34,-.94));
    float contact=0.;
    for(int i=0;i<4;i++){
      float d=texture(uDepth,uv+dirs[i]*uPixel*vec2(5.0,5.0)).r;
      float delta=distance-.1*30./max(30.-d*(30.-.1),.1);
      contact+=smoothstep(.008,.034,delta)*(1.-smoothstep(.12,.27,delta));
    }
    color*=1.-contact*.085;
  }
  float vignette=1.-smoothstep(.25,.85,length(uv-.5))*.75;
  vec3 linear=(color+bloom)*vignette*.98;
  vec3 mapped=linear*(2.51*linear+.03)/(linear*(2.43*linear+.59)+.14);
  vec3 srgb=mix(12.92*mapped,1.055*pow(max(mapped,vec3(0.)),vec3(1./2.4))-.055,step(.00313,mapped));
  float luma=dot(srgb,vec3(.2126,.7152,.0722));
  float grain=(fract(sin(dot(gl_FragCoord.xy,vec2(18.277,74.43)))*43758.545)-.5)*.016;
  frag=vec4(clamp((srgb-.5)*1.13+.5+grain*smoothstep(.03,.18,luma),0.,1.),1.);
}`;

const drawOrder=['hub','metal','pack','felt','tape','glint','label','shell'];
function program(gl, v, f) {
  const compiled = [v,f].map((text,index)=>{
    const shader=gl.createShader(index?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);
    gl.shaderSource(shader,text); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  });
  const result=gl.createProgram();
  for(const shader of compiled) gl.attachShader(result,shader);
  gl.linkProgram(result);
  for(const shader of compiled) gl.deleteShader(shader);
  if(!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
  return result;
}

export class ArchiveGL {
  constructor(canvas) {
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
    if(!this.gl) throw Error('Neither WebGPU nor WebGL 2 is available on this device.');
    this.ready=Promise.resolve();
    this.isReady=true;
    this.lastTime=0;
    this.callbacks=new Set();
    this.textures=[];
    this.parts=[];
    this.onFrame=this.onFrame.bind(this);
    this.onContextLost=event=>{
      event.preventDefault();
      this.destroy();
      canvas.ownerDocument.defaultView.dispatchEvent(new CustomEvent('phase3:graphics-lost'));
    };
    this.canvas.addEventListener('webglcontextlost',this.onContextLost);
  }
  addDeviceRestoredHandler() {}
  add(callback) {
    this.callbacks.add(callback);
    if(!this.raf) this.raf=requestAnimationFrame(this.onFrame);
  }
  remove(callback) { this.callbacks.delete(callback); }
  onFrame(time) {
    if(!this.isReady) return;
    this.raf=requestAnimationFrame(this.onFrame);
    if(document.hidden) { this.lastTime=0; return; }
    const delta=this.lastTime?(time-this.lastTime)/1000:1/60;
    this.lastTime=time;
    for(const callback of this.callbacks) callback({deltaTime:delta});
  }
  makeTexture(canvas) {
    const gl=this.gl,texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(this.anisotropy) gl.texParameterf(gl.TEXTURE_2D,this.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,this.anisotropyLimit);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.textures.push(texture);
    return texture;
  }
  build(tower) {
    const gl=this.gl;
    this.main=program(gl,vertex,fragment);
    this.screen=program(gl,screenVertex,screenFragment);
    this.glareProgram=program(gl,screenVertex,glareFragment);
    this.loc=Object.fromEntries(['uTower','uCamera','uAtlas','uPart','uLabel','uPack','uEye','uCore','uKey','uRim'].map(name=>[name,gl.getUniformLocation(this.main,name)]));
    this.hdr=Boolean(gl.getExtension('EXT_color_buffer_float'));
    this.anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
    this.anisotropyLimit=this.anisotropy ? Math.min(8,gl.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    this.targetFormat=this.hdr?gl.RGBA16F:gl.RGBA8;
    const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,this.targetFormat,gl.SAMPLES);
    const depthSamples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES);
    const cap=this.canvas.ownerDocument.defaultView.innerWidth<700 ? 2 : 4;
    const options=cap===2 ? [2,4] : [4,2];
    this.samples=options.find(n=>supported.includes(n)&&depthSamples.includes(n))||0;
    this.core=new Float32Array(9);
    this.screenPixel=gl.getUniformLocation(this.screen,'uPixel');
    this.screenDepth=gl.getUniformLocation(this.screen,'uDepth');
    this.screenFocus=gl.getUniformLocation(this.screen,'uFocus');
    this.screenGlare=gl.getUniformLocation(this.screen,'uGlare');
    this.glareHeadroom=gl.getUniformLocation(this.glareProgram,'uHeadroom');
    this.label=this.makeTexture(tower.labels.canvas);
    this.pack=this.makeTexture(tower.packTexture);
    this.fbo=gl.createFramebuffer();
    this.glareFbo=gl.createFramebuffer();
    this.glare=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,this.glare);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.depth=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,this.depth);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(this.samples){
      this.msFbo=gl.createFramebuffer();
      this.msColor=gl.createRenderbuffer();
      this.msDepth=gl.createRenderbuffer();
    }
    this.frameColor=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,this.frameColor);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.parts=drawOrder.map((material,index)=>{
      const source=tower.parts.find(part=>part.material===material);
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      const mesh=gl.createBuffer(),instances=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(source.mesh),gl.STATIC_DRAW);
      [3,3,2].forEach((size,i)=>{
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,32,i*12);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER,instances);
      gl.bufferData(gl.ARRAY_BUFFER,source.visible.byteLength,gl.DYNAMIC_DRAW);
      for(let i=0;i<5;i++){
        gl.enableVertexAttribArray(3+i); gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,80,i*16);
        gl.vertexAttribDivisor(3+i,1);
      }
      gl.bindVertexArray(null);
      return {index,vao,mesh,instances,source};
    });
    return {uploadInstances:()=>{
      for(const {source,instances} of this.parts){
        gl.bindBuffer(gl.ARRAY_BUFFER,instances);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,source.visible,0,20*source.visibleCount);
      }
    }};
  }
  resizeTarget(w,h) {
    if(this.w===w&&this.h===h) return;
    this.w=w;this.h=h;
    const gl=this.gl;
    this.glareW=Math.max(1,Math.ceil(w/4));this.glareH=Math.max(1,Math.ceil(h/4));
    gl.bindTexture(gl.TEXTURE_2D,this.glare);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,this.glareW,this.glareH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.glareFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.glare,0);
    gl.bindTexture(gl.TEXTURE_2D,this.frameColor);
    gl.texImage2D(gl.TEXTURE_2D,0,this.targetFormat,w,h,0,gl.RGBA,this.hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
    gl.bindTexture(gl.TEXTURE_2D,this.depth);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.frameColor,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.depth,0);
    if(this.samples){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.msFbo);
      for(const [attachment,format,buffer] of [[gl.COLOR_ATTACHMENT0,this.targetFormat,this.msColor],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,this.msDepth]]){
        gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,format,w,h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,buffer);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)this.samples=0;
    }
  }
  draw(app) {
    const gl=this.gl,w=this.canvas.width,h=this.canvas.height;
    this.resizeTarget(w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.samples?this.msFbo:this.fbo);
    gl.viewport(0,0,w,h);
    gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.useProgram(this.main);
    gl.uniformMatrix4fv(this.loc.uTower,false,app.tower.matrix);
    gl.uniformMatrix4fv(this.loc.uCamera,false,app.viewProjection);
    gl.uniform3fv(this.loc.uEye,app.camera);
    gl.uniform3f(this.loc.uKey,-1.6+app.pointer.x*1.4,2.6+app.pointer.y*.8,2.2);
    gl.uniform3f(this.loc.uRim,2.4-app.pointer.x*.8,-.8-app.pointer.y*.5,-2.6);
    const transform=app.tower.matrix;
    app.tower.coreLights.forEach(([x,y,z],i)=>{
      for(let axis=0;axis<3;axis++) this.core[i*3+axis]=transform[axis]*x+transform[axis+4]*y+transform[axis+8]*z+transform[axis+12];
    });
    gl.uniform3fv(this.loc.uCore,this.core);
    gl.uniform2f(this.loc.uAtlas,app.tower.labels.columns,app.tower.labels.rows);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.label);gl.uniform1i(this.loc.uLabel,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.pack);gl.uniform1i(this.loc.uPack,1);
    for(const {index,vao,source} of this.parts){
      if(!source.visibleCount) continue;
      if(index===7){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
      gl.uniform1i(this.loc.uPart,index);gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLES,0,source.mesh.length/8,source.visibleCount);
    }
    gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    if(this.samples){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.msFbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.fbo);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.glareFbo);
    gl.viewport(0,0,this.glareW,this.glareH);
    gl.useProgram(this.glareProgram);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.frameColor);
    gl.uniform1f(this.glareHeadroom,this.hdr?1.5:.99);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,w,h);
    gl.useProgram(this.screen);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.glare);gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(this.screenGlare,2);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.depth);
    gl.uniform1i(this.screenDepth,1);
    gl.uniform1f(this.screenFocus,app.camera[2]-.54+app.arrivalWeight*.24);
    gl.uniform2f(this.screenPixel,1/w,1/h);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  destroy() {
    if(!this.isReady) return;
    this.isReady=false;
    cancelAnimationFrame(this.raf);
    this.callbacks.clear();
    this.canvas.removeEventListener('webglcontextlost',this.onContextLost);
    const gl=this.gl;
    for(const {mesh,instances,vao} of this.parts){gl.deleteBuffer(mesh);gl.deleteBuffer(instances);gl.deleteVertexArray(vao);}
    for(const tex of this.textures) gl.deleteTexture(tex);
    gl.deleteTexture(this.frameColor);gl.deleteFramebuffer(this.fbo);gl.deleteTexture(this.depth);
    if(this.msFbo) {gl.deleteFramebuffer(this.msFbo);gl.deleteRenderbuffer(this.msColor);gl.deleteRenderbuffer(this.msDepth);}
    gl.deleteTexture(this.glare);gl.deleteFramebuffer(this.glareFbo);
    gl.deleteProgram(this.main);gl.deleteProgram(this.screen);gl.deleteProgram(this.glareProgram);
  }
}

