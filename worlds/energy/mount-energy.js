// Copy alongside the host route modules, and copy the complete dist/ to public/phases/3/.
const prefix = 'MO Energy / ';
const kinds = new Set(['place','note','guide','reflection','story','profile']);
const key = 'monumentalPhase3';
async function stableId(id) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
  return 'p3-' + Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2,'0')).join('');
}
export function makePhase3Services(ctx) {
  return {
    version:1,
    reducedMotion: Boolean(ctx.reducedMotion),
    async save(record) {
      const title = String(record.title).slice(0,90);
      const detail = record.kind === 'note' && /^[a-z0-9-]+$/.test(record.detailId || '') ? '/detail/' + record.detailId : '';
      const source = prefix + record.tapeId + detail;
      const context = record.answers?.slice(0,4).map((answer,i) => (i+1)+'. '+answer.slice(0,830)) ?? [];
      if (record.practice) context.push([record.practice,record.lens,record.visitor,record.twinColor].filter(Boolean).join(' · '));
      const body = [record.note,...context,record.sourceUrl,record.cultureSourceUrl].filter(Boolean).join('\n\n');
      const result = await ctx.save({id:await stableId(record.id),kind:kinds.has(record.kind) ? record.kind : 'guide',title,body,source});
      if (result === false) throw new Error('MyWeb could not save this record.');
      if (record.tapeId === 'return-action' && record.kind === 'reflection' && record.note) await ctx.complete?.('energy');
      return true;
    },
    list() {
      return (ctx.workspace?.get()?.items ?? []).filter(item => item.id.startsWith('p3-') && item.source.startsWith(prefix)).map(item => {
        const [tapeId, detailId] = item.source.slice(prefix.length).split('/detail/');
        return { id:item.id, title:item.title, note:item.body, kind:item.kind, tapeId, ...(detailId ? {detailId} : {}), createdAt:new Date(item.updated || 0).toISOString() };
      });
    },
    exit() { return ctx.exit(); }
  };
}
export function mountEnergy(host, ctx, phaseUrl = './phases/3/') {
  const frame = host.ownerDocument.createElement('iframe');
  frame.title = 'MO Energy cassette archive';
  frame.setAttribute('allow','autoplay; fullscreen');
  frame.style.cssText = 'display:block;width:100%;height:100%;min-height:0;border:0;background:black';
  const url = new URL(phaseUrl,host.ownerDocument.baseURI);
  if (url.origin !== host.ownerDocument.location.origin) throw new Error('Serve Phase 3 on the same origin as the tunnel.');
  url.searchParams.set('host','monumental');
  const aliases = { reflect:'return-action', survey:'antarctica', archive:'threshold' };
  const tape = aliases[ctx.target] || ctx.target;
  if (tape) url.hash = 'tape/' + encodeURIComponent(tape);
  frame[key] = makePhase3Services(ctx);
  frame.src = url.href;
  host.append(frame);
  return () => { delete frame[key]; frame.remove(); };
}

