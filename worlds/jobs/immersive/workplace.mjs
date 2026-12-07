
const workbench = 'https://monumental-mo-jobs-live.globalgupta14.chatgpt.site'
const params = new URLSearchParams(location.search)
const $ = (id) => document.getElementById(id)
const stage = $('workplace-stage')
const title = $('workplace-title')
const context = $('workplace-context')
const mode = $('workplace-mode')
const reason = $('workplace-action-copy')
const next = $('workplace-next')
const alternate = $('workplace-alternate')
const localPreview = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '47515'
const onWorkbench = location.origin === workbench || localPreview
const liveHome = new URL('/live/', onWorkbench ? location.origin : workbench)
const roleID = params.get('job')?.slice(0,240) || ''
const story = {
  suite: {
    headline: ['The edit', 'suite'],
    summary: 'See what an editor actually does from the first cut to the final delivery.',
    scenes: [
      ['entry','Room overview','From rushes to release','An edit suite brings footage, sound and client feedback together. Explore the tools an editor uses to take a cut through review and delivery.', ['Understand the brief and assemble the footage.','Review the cut with the team.','Check the final picture, sound and captions before export.']],
      ['edit','Edit timeline','Build the cut','Picture, dialogue, sound effects and music each have their own tracks. The editor decides what the viewer sees, hears and feels at each moment.', ['Assemble selects, refine the pacing and work in timecode.','Send a review cut and incorporate notes.']],
      ['sound','Sound desk','Make the story audible','Listen for how dialogue, ambience and music fit together. An editor may prepare a clean handoff to a sound mixer or deliver the mix for smaller projects.', ['Check dialogue intelligibility and transitions.','Keep levels and track labels consistent.']],
      ['delivery','Delivery rack','Hand off the masters','Review the output before it leaves the suite. The handoff can include a master file, captions and versions for different screens.', ['Use the delivery specification to check exports.','Track revisions and keep an organised archive.']],
    ],
  },
  venue: {
    headline: ['Theatre', 'backstage'],
    summary: 'Follow the people, cues and equipment behind a live show.',
    scenes: [
      ['entry','Backstage overview','From rehearsal to showtime','A live show depends on teams working to the same running order. Explore how the cue desk, rig and stage are coordinated.', ['Confirm the running order and handover.','Check equipment and communications before doors open.','Respond to live changes through the show caller.']],
      ['cues','Cue desk','Call the cues','The show caller tracks lighting, audio and stage changes and coordinates the team on comms. Timing and a clear acknowledgement matter during every handover.', ['Mark cues in the running order.','Use clear standby and go calls.']],
      ['rig','Lighting rig','Prepare the lighting','The lighting crew checks positions and programmed states before the show. A technical rehearsal gives the team time to confirm timing and spot conflicts.', ['Check the cue list against the lighting plan.','Coordinate changes with the show caller.']],
      ['stage','Stage access','Make the stage ready','The backstage team keeps entrances, exits and equipment in the right places. Clear handovers keep performers and technical teams moving on cue.', ['Confirm the stage is ready before the next cue.','Communicate changes through the agreed contact.']],
    ],
  },
}
function portalURL(view, id) {
  const url = new URL(liveHome)
  if(view) url.searchParams.set('view',view)
  if(id) url.searchParams.set('id',id)
  return url
}
function jobsURL() {
  return onWorkbench ? './city.html?mode=live' : new URL('/immersive/city.html?mode=live',workbench)
}
function addTitle(words) {
  const period=document.createElement('span')
  period.textContent='.'
  title.replaceChildren(words[0],document.createElement('br'),words[1],period)
}
function itemList(target, entries) {
  target.replaceChildren(...entries.map(item=>{
    const li=document.createElement('li')
    li.textContent=item
    return li
  }))
}
let type= params.get('set') === 'venue' ? 'venue' : 'suite'
let job=null
let liveState='sample'
if (roleID) {
  liveState = onWorkbench ? 'loading' : 'external'
  mode.textContent = onWorkbench ? 'Checking published role' : 'Published role'
  context.textContent = 'This role uses the live hiring workbench.'
}

async function loadJob() {
  if(!roleID || !onWorkbench) return
  try {
    const response=await fetch('/api/jobs/'+encodeURIComponent(roleID),{credentials:'same-origin'})
    if(!response.ok) {
      liveState=response.status===404||response.status===410 ? 'missing' : 'error'
      return
    }
    const payload=await response.json()
    if(!payload.job?.id || !payload.job.title) {
      liveState='missing'
      return
    }
    job=payload.job
    liveState='published'
    const roleName=(job.title+' '+(job.department||'')).toLowerCase()
    if(!params.has('set') && /venue|theat(re|er)|stage|rigg|show|event/.test(roleName)) type='venue'
  } catch {
    liveState='error'
  }
}
await loadJob()
const set=story[type]
document.getElementById('workplace-main').dataset.experience=type
addTitle(set.headline)
if(job) {
  stage.dataset.role = 'published'
  title.replaceChildren(job.title, Object.assign(document.createElement('span'),{textContent:'.'}))
  context.textContent = [job.organisationName,job.location].filter(Boolean).join(' · ')
  mode.textContent='Published role / illustrative workplace'
  next.textContent='Start an application'
  next.href=portalURL('apply',job.id)
  reason.textContent='Review the employer’s published requirements and continue to the application.'
  alternate.textContent='Read the full listing'
  alternate.href=portalURL('role',job.id)
  $('workplace-sets').hidden=true
} else if(liveState==='external') {
  title.textContent='Inside the job'
  mode.textContent='Published role'
  context.textContent='Open the hiring workbench to view the listing and its workplace preview.'
  next.textContent='Open this role'
  const url=new URL('/immersive/workplace.html',workbench)
  url.searchParams.set('job',roleID)
  next.href=url
  reason.textContent='Published roles open in the live hiring workbench.'
  $('workplace-sets').hidden=true
} else if(liveState==='missing' || liveState==='error') {
  title.textContent=liveState==='missing'?'Role unavailable':'Workplace preview'
  mode.textContent='Illustrative workplace'
  context.textContent=liveState==='missing'?'This listing is no longer available. The workplace below is a sample.':'The listing could not be loaded. The workplace below is a sample.'
  next.textContent='Browse published roles'
  next.href=jobsURL()
  reason.textContent=context.textContent
  $('workplace-sets').hidden=true
} else {
  mode.textContent='Sample walkthrough'
  context.textContent=set.summary
  next.href=jobsURL()
  reason.textContent='See which opportunities are currently published in the live hiring workbench.'
  for(const a of $('workplace-sets').querySelectorAll('a')) {
    if(a.getAttribute('href')==='?set='+type)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
}

const shots = new Map()
const markers = new Map()
const controls = {
  edit:['Scrub the edit timeline',36,value=>'00:'+String(Math.round(value*.59)).padStart(2,'0')],
  sound:['Adjust the mix level',42,value=>Math.round(-32+value*.32)+' dB'],
  cues:['Fade up the stage lights',34,value=>value+'% intensity'],
  rig:['Fade up the stage lights',58,value=>value+'% intensity'],
}
const practice=$('workplace-practice')
const control=$('workplace-control')
const controlLabel=$('workplace-control-label')
const controlValue=$('workplace-control-value')
let selected='entry'
let world
function updateControl() {
  const settings=controls[selected]
  if(!settings)return
  const value=Number(control.value)
  controlValue.textContent=settings[2](value)
  world?.practice(selected,value/100)
}
control.addEventListener('input',updateControl)
function show(id,{announce=true} = {}) {
  const item=set.scenes.find(([key])=>key===id)
  if(!item) return
  selected=id
  const [,label,heading,copy,points] = item
  $('workplace-detail-kicker').lastChild.textContent=id==='entry' && job ? 'Published role' : 'Workplace / '+label
  $('workplace-detail').textContent=id==='entry' && job ? job.title : heading
  $('workplace-description').textContent=id==='entry' && job ? (job.description || 'See the published role for details.') : copy
  itemList($('workplace-points'),id==='entry' && job ? (job.requirements || []) : points)
  for(const map of [shots,markers]) for(const [key,b] of map)b.setAttribute('aria-pressed',String(id===key))
  $('workplace-scene-caption').textContent=stage.hasAttribute('data-flat')
    ? 'Choose a camera below to read about each station.'
    : id==='entry'
    ? 'Drag to look. Select a lit object or choose a camera below.'
    : label+' / choose Room overview or Backstage overview to return.'
  if(announce) $('workplace-status').textContent='Camera selected: '+label+'. Details are below the scene.'
  practice.hidden=!controls[id] || stage.hasAttribute('data-flat')
  world?.select(id)
  if(controls[id]) {
    controlLabel.textContent=controls[id][0]
    control.value=controls[id][1]
    updateControl()
  }
}
for(const [i,[id,label]] of set.scenes.entries()) {
  const button=document.createElement('button')
  button.type='button'
  const index=document.createElement('span')
  index.textContent=String(i).padStart(2,'0')
  index.setAttribute('aria-hidden','true')
  button.append(index,label)
  button.addEventListener('click',()=>show(id))
  shots.set(id,button)
  $('workplace-shots').append(button)
  if(i===0)continue
  const marker=document.createElement('button')
  marker.type='button'
  marker.className='work-beacon'
  marker.textContent=String(i).padStart(2,'0')
  marker.setAttribute('aria-label',label)
  marker.hidden=true
  marker.addEventListener('click',()=>show(id))
  markers.set(id,marker)
  stage.append(marker)
}
show(selected,{announce:false})
try {
  const {mountWorkplace}=await import('./workplace-scene.mjs')
  world=mountWorkplace({
    canvas:$('workplace-world'),stage,type,
    onActive(active) {
      stage.toggleAttribute('data-rendered',active)
      stage.toggleAttribute('data-flat',!active)
      practice.hidden=!active || !controls[selected]
      if(!active)for(const marker of markers.values())marker.hidden=true
    },
    onProjection(id,x,y,visible) {
      const marker=markers.get(id)
      marker.hidden=!visible
      if(visible)marker.style.transform='translate('+Math.round(x-19)+'px,'+Math.round(y-19)+'px)'
    },
  })
  world.select(selected)
  updateControl()
} catch {
  stage.toggleAttribute('data-flat',true)
  $('workplace-scene-caption').textContent='Choose a camera below to read about each station.'
}
