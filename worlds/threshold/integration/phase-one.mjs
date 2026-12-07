/**
 * Mount the built Phase 1 website inside another website with isolated styles,
 * audio, navigation and asset URLs. No framework, globals or runtime packages.
 */
export function connectPhaseOne(container, options = {}) {
  if (!(container instanceof HTMLElement)) throw new TypeError('Choose an element for Phase 1.');
  const entry = options.url ? new URL(options.url, document.baseURI) : new URL('../index.html', import.meta.url);
  if (!['http:','https:'].includes(entry.protocol) || location.origin==='null') {
    throw new Error('Serve Phase 1 and its host over HTTP or HTTPS.');
  }
  entry.searchParams.set('parentOrigin',location.origin);
  const frame=document.createElement('iframe');
  frame.title=options.title || 'Monumental Streams — Phase 1';
  frame.allow='autoplay; fullscreen';
  frame.allowFullscreen=true;
  frame.referrerPolicy='strict-origin-when-cross-origin';
  Object.assign(frame.style,{display:'block',border:'0',width:'100%',height:'100%',background:'#141414'});
  const channel='aicanfeel.monumental.phase1';
  let ready=false,closed=false,queued;
  let resolveReady;
  const loaded=new Promise(resolve=>{resolveReady=resolve;});
  const signal=new AbortController();
  function send(view,id) {
    frame.contentWindow?.postMessage({channel,version:1,type:'navigate',detail:{view,id}},entry.origin);
  }
  function navigate(view,id='') {
    if (closed) return;
    if (typeof view!=='string') throw new TypeError('Expected a view name.');
    if(ready) send(view,id);
    else queued={view,id};
  }
  function receive(event) {
    if(event.source!==frame.contentWindow || event.origin!==entry.origin) return;
    const msg=event.data;
    if(!msg || msg.channel!==channel || msg.version!==1)return;
    if(msg.type==='ready') {
      ready=true;resolveReady(true);
      if(queued){send(queued.view,queued.id);queued=undefined;}
      options.onReady?.();
    } else if(msg.type==='enter') options.onEnter?.(msg.detail);
    else if(msg.type==='navigate') options.onNavigate?.(msg.detail);
    else if(msg.type==='continue') options.onContinue?.(msg.detail);
  }
  window.addEventListener('message',receive,{signal:signal.signal});
  frame.src=entry.href;container.append(frame);
  function destroy() {
    if(closed)return;
    closed=true;resolveReady(false);signal.abort();frame.remove();queued=undefined;
  }
  return {element:frame,ready:loaded,navigate,destroy};
}
