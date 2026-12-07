/** Mount the built Phase 4 folder on the same origin as the tunnel.
 * Supply an initially loaded MyWeb snapshot; onChange receives an exported JSON string.
 * Resolve onChange only after your app has saved the snapshot.
 */
export function mountPhase4({container,src,initialWorkspace,initialTarget='',onChange,onExit,onOpenSource,onError}){
  if (!container || !src) throw new Error('Phase 4 requires a container and build URL.');
  const url=new URL(src,location.href);
  if(url.origin!==location.origin) throw new Error('Serve the tunnel and Phase 4 from the same origin.');
  url.searchParams.set('embed','1');
  const iframe=document.createElement('iframe');
  iframe.title='MyWeb · Monumental Streams, Phase 4';
  iframe.style.cssText='display:block;width:100%;height:100%;border:0;background:#020610';
  let port=null,disposed=false;
  let latest=initialWorkspace,queue=Promise.resolve(), connected=false, saveFailed=false;
  function listen(event){
    if(event.origin!==url.origin || event.source!==iframe.contentWindow || event.data?.type!=='monumental.phase4.ready' || event.data.version!==1)return;
    port?.close();
    const channel=new MessageChannel();port=channel.port1;
    const active=port;
    port.onmessage=({data})=>{
      if(disposed || active!==port || !data)return;
      if(data.type==='exit'){queue.then(()=>{if(!disposed&&!saveFailed)onExit?.()});return}
      if(data.type==='source'){queue.then(()=>{if(!disposed&&!saveFailed)onOpenSource?.(data.route,data.target,data.id)});return}
      if(data.type==='error'){onError?.(new Error(data.message));return}
      if(data.type==='mounted'){connected=true;return}
      if(data.type!=='change' || typeof data.workspace!=='string' || !Number.isSafeInteger(data.revision))return;
      const {workspace,revision}=data;
      queue=queue.then(async()=>{
        try{
          await onChange(workspace,revision);
          latest=workspace;saveFailed=false;
          if(!disposed && active===port)active.postMessage({type:'persisted',revision});
        }catch(error){
          saveFailed=true;
          if(!disposed && active===port)active.postMessage({type:'persist-failed',revision});
          onError?.(error);
        }
      });
    };
    iframe.contentWindow.postMessage({type:'monumental.phase4.init',version:1,workspace:latest??null,target:initialTarget,canExit:typeof onExit==='function',canOpenSource:typeof onOpenSource==='function',canSave:typeof onChange==='function'},url.origin,[channel.port2]);
  }
  window.addEventListener('message',listen);
  iframe.src=url.href;container.append(iframe);
  return {element:iframe,get connected(){return connected},flush:()=>queue,dispose(){disposed=true;window.removeEventListener('message',listen);port?.close();iframe.remove()}};
}

