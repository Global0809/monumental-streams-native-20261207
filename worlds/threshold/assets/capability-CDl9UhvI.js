var e=[`#85b898`,`#e47945`,`#74cdea`,`#db965e`,`#a8a1cd`,`#e9c675`],t=[[`#14241f`,`#253a2a`,`#c3dbc2`],[`#271812`,`#38271d`,`#edbc8e`],[`#10212b`,`#203746`,`#b1e6ed`],[`#221812`,`#392820`,`#e9c09d`],[`#171821`,`#262636`,`#d8d0ea`],[`#271e14`,`#3b3125`,`#eedaac`]],n=`
vec3 mineralColor(vec3 color, vec3 ink) {
  float peak=max(color.r,max(color.g,color.b));
  float low=min(color.r,min(color.g,color.b));
  float chroma=clamp((peak-low)/max(.008,peak),0.,1.);
  vec3 dyed=peak*mix(vec3(1.),ink/max(ink.r,max(ink.g,ink.b)),chroma);
  return mix(color,dyed,smoothstep(.04,.55,chroma)*.97);
}
`,r;function i(e=!1){if(e||!window.isSecureContext||!navigator.gpu)return Promise.resolve(!1);if(!r){let e,t=new Promise(t=>{e=setTimeout(()=>t(!1),1800)});r=Promise.race([Promise.resolve().then(()=>navigator.gpu.requestAdapter()).then(Boolean,()=>!1),t]).finally(()=>clearTimeout(e))}return r}export{n as i,t as n,e as r,i as t};