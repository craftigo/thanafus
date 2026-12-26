import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Festival } from './data'
import { escapeText as esc } from './data'
import { GATEWAYS, entryGateway } from '@/utils/gateways'
import { INITIAL_VENUES } from '@/data/mock/operations'
import { ResultsPostersPage } from './results'

const pages: Record<string,[string,string,string]> = {
  results:['Festival results','Search a program for its first, second and third place posters.','trophy'],
  schedule:['Festival schedule','Published times and stages for each gateway.','pennant'],
  updates:['Festival updates','Notices and news from the festival desk.','radio'],
  article:['Festival news','','radio'],
  live:['Live events','Stage calls and festival announcements.','microphone'],
  tv:['TV display','Standings, stage calls and announcements.','radio'],
  committee:['Festival committees','Meet the festival team.','campus'],
  member:['Committee profile','','nav-teams'],
  eventResult:['Program results','Published scores by gateway.','trophy'],
  kiosk:['Festival kiosk','Find a candidate, program or college.','verify'],
  album:['Festival album','','nav-gallery'],
}

function waiting(data: Festival, empty: string){
  return data.status==='offline'?'The festival service is unavailable. Please try again.':data.status==='loading'?'Loading festival data…':empty
}
export function resultCards(data: Festival, index: number, illustration: string, eventId?: string) {
  const events = data.events.filter(e=>e.resultsPublished && (!eventId || eventId===e.id))
  const gateway=GATEWAYS[index]
  const rows=events.map(event=>{
    const scores=data.scores.filter(s=>s.eventId===event.id&&(!gateway||entryGateway(s,data.colleges)===gateway))
      .sort((a,b)=>(a.position??99)-(b.position??99)||b.totalScore-a.totalScore)
    if(!scores.length && gateway) return ''
    const groups=GATEWAYS.map(g=>{
      const lines=scores.filter(s=>entryGateway(s,data.colleges)===g)
      if(!lines.length)return ''
      return '<section><h4>'+esc(g)+'</h4>'+lines.map(s=>{
        const college=data.colleges.find(c=>c.id===s.collegeId)
        return '<div class="awardLine"><strong>'+esc(s.position?'#'+s.position:'–')+'</strong><span>'+
          esc(college?.name || s.codeLetter)+'<small>'+esc([s.codeLetter,s.grade && 'Grade '+s.grade].filter(Boolean).join(' · '))+
          '</small></span><b>'+esc(s.pointsAwarded)+' pts<small>Score '+esc(s.totalScore)+'</small></b></div>'
      }).join('')+'</section>'
    }).join('')
    return '<article class="portalTile awardCard"><small>'+esc(event.code)+'</small><h3><a href="#results/'+
      encodeURIComponent(event.id)+'">'+esc(event.title)+' ↗</a></h3>'+(groups||'<p>No scores posted for this program.</p>')+'</article>'
  }).join('')
  return rows?'<div class="resultGrid">'+rows+'</div>':'<div class="st-empty st-outcomes" role="status">'+illustration+
    '<strong>'+waiting(data,'No results published yet')+'</strong><p>'+esc(gateway || 'All gateways')+
    '</p><div class="st-actions"><a class="st-link" href="#scoreboard'+(gateway?'/'+index:'')+'">Scoreboard →</a>'+
    '<button class="st-link" data-programs>View programs →</button></div></div>'
}

function Schedule({data}:{data:Festival}) {
  const [gateway,setGateway]=useState<string>(GATEWAYS[0])
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('')
  const [stage,setStage]=useState('')
  const entries=data.schedule.filter(p=>p.gateway===gateway)
  const stages=[...new Set(entries.map(p=>p.placement!.venueId))]
  const venue=(id:string)=>data.settings.venues.find(v=>v.id===id)?.name || id
  const list=entries.filter(p=>(!stage||stage===p.placement?.venueId)&&(!category||p.categoryGroup===category)
    && (p.title+' '+p.collegeName).toLowerCase().includes(query.toLowerCase().trim()))
    .sort((a,b)=>(data.times.get(a.id)?.start||'').localeCompare(data.times.get(b.id)?.start||''))
  return <>
    <div className="festivalFilters">{data.gateways.map(g=><button className="cta" key={g.name}
      aria-pressed={gateway===g.gateway} onClick={()=>{setGateway(g.gateway);setStage('')}}>{g.name} · {g.date}</button>)}</div>
    <div className="festivalFilters">
      <input aria-label="Find a program or college" placeholder="Search program or college" type="search" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">All categories</option>{['Juniors','Seniors','General'].map(c=><option key={c}>{c}</option>)}</select>
      <select aria-label="Stage" value={stage} onChange={e=>setStage(e.target.value)}>
        <option value="">All stages</option>{stages.map(id=><option value={id} key={id}>{venue(id)}</option>)}</select>
    </div>
    {list.length?<div className="resultGrid">{list.map(p=><article className="portalTile" key={p.id}>
      <small>{venue(p.placement!.venueId)} · {p.categoryGroup}</small>
      <h3>{p.title}</h3><p>{data.times.get(p.id)?.start} – {data.times.get(p.id)?.end}</p>
      <p>{p.collegeName}</p></article>)}</div>:
      <p className="portalTile">{waiting(data,entries.length?'No matching programs.':'No program times published yet for this gateway.')}</p>}
    <div className="infoActions"><a href="#live" className="cta primary">Live events →</a><button data-programs="" className="cta">Program guide</button></div>
  </>
}

function Live({data}:{data:Festival}){
  const calls=data.slots.filter(s=>s.status==='ongoing'||(s.status!=='completed'&&s.stageCallMessage))
  const events=data.events.filter(e=>e.status==='ongoing'&&!calls.some(s=>s.eventId===e.id))
  return <div className="resultGrid">
    {!calls.length&&!events.length&&!data.announcements.length&&<article className="portalTile">
      <h3>{waiting(data,'No events on air')}</h3><div className="infoActions"><a href="#schedule" className="cta">Schedule</a>
      <a className="cta primary" href="#tv">TV display</a></div></article>}
    {calls.map(s=><article className="portalTile" key={s.id}><small>{s.startTime} · {
      data.settings.venues.find(v=>v.id===s.venueId)?.name||INITIAL_VENUES.find(v=>v.id===s.venueId)?.name}</small>
      <h3>{data.events.find(e=>e.id===s.eventId)?.title}</h3><p>{s.stageCallMessage||s.status}</p></article>)}
    {events.map(e=><article className="portalTile" key={e.id}><small>Live</small><h3>{e.title}</h3></article>)}
    {data.announcements.map(n=><article className="portalTile" key={n.id}><small>{n.urgent?'Urgent':'Notice'}</small>
      <h3>{n.title}</h3><p>{n.message}</p></article>)}
  </div>
}

function Television({data}:{data:Festival}){
  const [slide,setSlide]=useState(0)
  const [playing,setPlaying]=useState(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!playing)return
    const timer=setInterval(()=>setSlide(i=>(i+1)%4),8000)
    return ()=>clearInterval(timer)
  },[playing])
  const g=data.gateways[slide]
  return <div className="festivalTV" ref={ref}>
    {g ? <><h2>{g.gateway}</h2><p>{g.date}</p>{g.colleges.slice(0,5).map(c=><div className="tvLine" key={c.id}>
      <b>#{c.rank}</b><span>{data.colleges.find(team=>team.id===c.id)?.name}</span><b>{c.total} pts</b></div>)}</> : <Live data={data}/>}
    <div className="infoActions">
      <button className="cta" onClick={()=>setSlide((slide+3)%4)}>← Previous</button>
      <button className="cta" onClick={()=>setPlaying(!playing)}>{playing?'Pause':'Play'}</button>
      <button className="cta" onClick={()=>setSlide((slide+1)%4)}>Next →</button>
      {document.fullscreenEnabled&&<button className="cta" onClick={()=>document.fullscreenElement?document.exitFullscreen():ref.current?.requestFullscreen()}>Full screen</button>}
    </div>
  </div>
}

function Kiosk({data}:{data:Festival}){
  const [tab,setTab]=useState(0)
  const [q,setQ]=useState('')
  const term=q.trim().toLowerCase()
  const list=tab===0?data.participants.filter(p=>term&&(p.chestNumber.toLowerCase()===term||(p.codeLetter||'').trim().toLowerCase()===term))
    .map(p=>[p.fullName,p.chestNumber,'candidate/'+encodeURIComponent(p.chestNumber)]):
    (tab===1?data.events.map(e=>[e.title,e.code,'events/'+encodeURIComponent(e.id)]):
    data.colleges.map(c=>[c.name,c.code,'colleges/'+encodeURIComponent(c.id)]))
    .filter(([name,code])=>(name+' '+code).toLowerCase().includes(term))
  return <>
    <div className="festivalFilters">{['Chest number','Events','Colleges'].map((label,i)=>
      <button key={label} className="cta" aria-pressed={tab===i} onClick={()=>{setTab(i);setQ('')}}>{label}</button>)}
      <input type="search" aria-label="Kiosk search" value={q} onChange={e=>setQ(e.target.value)} placeholder={tab===0?'Enter a chest number':'Search name or code'}/></div>
    <div className="resultGrid">{list.map(([name,code,path])=><a className="portalTile" key={path} href={'#'+path}><small>{code}</small><h3>{name} →</h3></a>)}</div>
    {!list.length&&term&&<p>{waiting(data,'No matches.')}</p>}
    <div className="infoActions"><a className="cta primary" href="#candidate/scan">Scan QR code</a><a className="cta" href="#schedule">Schedule</a><a className="cta" href="#scoreboard">Standings</a></div>
  </>
}

function Page({page,data,id}:{page:string,data:Festival,id:string}){
  if(page==='results')return <ResultsPostersPage data={data} initialGateway={/^[0-2]$/.test(id)?Number(id):-1}/>
  if(page==='schedule')return <Schedule data={data}/>
  if(page==='tv')return <Television data={data}/>
  if(page==='kiosk')return <Kiosk data={data}/>
  if(page==='live')return <Live data={data}/>
  if(page==='eventResult')return <><a className="cta" href="#results">← All results</a>
    <div dangerouslySetInnerHTML={{__html:resultCards(data,-1,'',id)}} /></>
  if(page==='updates'||page==='article'){
    const news=data.news.filter(n=>page==='updates'||n.id===id)
    return <>{page==='article'&&<a className="cta" href="#updates">← All updates</a>}
      <div className="resultGrid">{news.map(n=><article className="portalTile" key={n.id}>
        <small>{n.category} · {n.date}</small><h3><a href={'#news/'+encodeURIComponent(n.id)}>{n.title} ↗</a></h3>
        <p>{page==='article'?n.content:n.summary}</p></article>)}
        {!news.length&&<p className="portalTile">{waiting(data,'No updates published yet.')}</p>}</div></>
  }
  if(page==='album'){
    const album=data.albums.find(a=>a.id===id)
    return <><a className="cta" href="#gallery">← Gallery</a><h2>{album?.title||waiting(data,'Album not available.')}</h2>
      <div className="resultGrid">{album?.photos.map(p=><div className="portalTile" key={p.id}>
        <h3>{p.title}</h3><p>{p.caption}</p><small>{p.photographer}</small></div>)}</div></>
  }
  const members=data.members.filter(m=>page==='committee'||m.slug===id).sort((a,b)=>a.displayOrder-b.displayOrder)
  return <>{page==='member'&&<a className="cta" href="#committee">← Committee</a>}
    <div className="resultGrid">{members.map(m=><article className="portalTile" key={m.id}>
      {m.photoUrl&&<img className="memberPortrait" alt="" src={m.photoUrl}/>}<small>{m.category}</small>
      <h3><a href={'#committee/'+encodeURIComponent(m.slug)}>{m.fullName} →</a></h3><p>{m.role}</p>
      {page==='member'&&<>{(m.customFields||[]).filter(f=>f.isPublic).map(f=><p key={f.id}>{f.label} · {f.value}</p>)}
        {Object.entries(m.socials||{}).filter(([,s])=>s.isPublic&&s.value).map(([key,s])=><p key={key}>{key} · {s.value}</p>)}</>}
    </article>)}
      {!members.length&&<p className="portalTile">{waiting(data,'No public profiles available.')}</p>}</div>
    <div className="infoActions"><a className="cta" href="#contact">Contact CDIC</a></div></>
}

export function mountPage(target: HTMLElement, page: string, id: string, data: Festival, heading:(...args:string[])=>string, gate = -1) {
  target.innerHTML = '<div class="pagewrap infoPage">'+heading('Thanafus 7.0 · 2026–27', ...pages[page])+'<div class="connectedPage"></div></div>'
  const root=createRoot(target.querySelector('.connectedPage')!)
  const refresh=(next:Festival)=>{
    // Give the original posters only scores that remain public in their gateway.
    if (page==='results' || page==='eventResult') {
      const scores=next.results.flatMap(({groups})=>groups
        .filter(group=>gate<0 || group.index===gate)
        .flatMap(group=>group.entries.map(entry=>entry.score)))
      next={...next,scores}
    }
    root.render(<Page page={page} id={id} data={next}/>)
  }
  refresh(data)
  return Object.assign(()=>root.unmount(),{refresh})
}
