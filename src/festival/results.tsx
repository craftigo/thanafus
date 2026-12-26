import { useEffect, useRef, useState } from 'react'
import type { Festival } from './data'
import { gatewayResults } from './resultFeed'
import { downloadProgramPosters, posterEntryFrom, type PosterEntry } from './poster'
import { PosterThumb } from '@/components/ui/PosterThumb'
import { fetchParticipantPhoto } from '@/lib/participantPhotos'
import { attachSearchDock } from './phone.js'

type Feed = ReturnType<typeof gatewayResults>[number]
type Item = Feed['items'][number]
type Entry = Item['group']['entries'][number]
const places = ['1st', '2nd', '3rd']

function winnerName({ score, people }: Entry) {
  const names = people.map(p => p.fullName).filter(Boolean)
  return score.teamName || names.slice(0,2).join(' & ') + (names.length > 2 ? ' + '+(names.length-2) : '')
}

// Resolve photos only on download or when opening a full result, not for every
// program in the archive. The public photo reader caches and shares requests.
async function winnerPosters(item: Item) {
  const entries = item.group.entries.filter(e => e.score.position && places[e.score.position-1])
  return Promise.all(entries.map(async ({score, college, people}) => {
    const id = score.participantIds?.[0]
    const photo = (id && await fetchParticipantPhoto(id)) || people[0]?.photoUrl
    const poster = posterEntryFrom({
      place: score.position!, program: item.event.title, gateway: item.group.gateway,
      teamName: score.teamName, codeLetter: score.codeLetter, collegeName: college?.name,
    }, people, photo)
    return { ...poster, participantId: id }
  }))
}

function PosterActions({item, detail}: {item: Item, detail: boolean}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const [posters, setPosters] = useState<(PosterEntry & {participantId?: string})[]>([])
  useEffect(() => {
    if (!detail) return
    let live = true
    void winnerPosters(item).then(entries => { if (live) setPosters(entries) })
    return () => { live = false }
  }, [detail, item])
  async function save() {
    setSaving(true)
    setError(false)
    try {
      const entries = await winnerPosters(item)
      const name = item.event.code.replace(/[^\w-]+/g,'-')
      const ok = await downloadProgramPosters(entries, 'thanafus-'+name+'-gateway-'+(item.group.index+1)+'.png')
      setError(!ok)
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }
  return <>
    <button type="button" className="rpDownload" disabled={saving} onClick={save}
      aria-label={'Download '+item.event.title+' · '+item.group.gateway}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
      </svg>
      {saving?'Saving…':error?'Try again':'Download'}
    </button>
    {error && <p role="alert">Could not save the poster. Please try again.</p>}
    {detail && <div className="rpRow">{posters.map((p,i)=>
      <PosterThumb key={i} participantId={p.participantId} entry={p}/>)}</div>}
  </>
}

function GatewayCard({data,feed,position,detail,home}: {
  data: Festival, feed: Feed, position: number, detail: boolean, home: boolean
}) {
  const {index} = feed
  const {name, img} = data.gateways[index]
  const item = feed.items[position]
  const href = item && '#results/'+encodeURIComponent(item.event.id)+'/'+index
  const entries = item?.group.entries.filter(e => detail || item.group.matchesOnly ||
    places[(e.score.position ?? 0)-1]) ?? []
  const hasWinners = entries.some(e=>places[(e.score.position ?? 0)-1])
  return <article className="rpCard" data-region={index}>
    <h3>
      <a href={'#results/'+index}>
        <img src={'/festival/assets/'+img+'.webp'} width="48" height="48" alt="" />
        <span><small>Gateway {index+1}</small>{name}</span><span aria-hidden="true">↗</span>
      </a>
    </h3>
    {!item ? <p className="rpWaiting">No results published yet</p> :
      <div className="rpProgram">
        <div className="rpTitle">
          <span>{item.event.code}</span>
          <h4>{detail ? item.event.title : <a href={href}>{item.event.title}</a>}</h4>
        </div>
        {entries.length ? <ol>{entries.map(entry => {
          const {score, college} = entry
          const winner = winnerName(entry)
          return <li key={score.id} data-place={score.position}>
            <strong>{places[(score.position ?? 0)-1] || '–'}</strong>
            <div>
              <b>{winner || college?.name || score.codeLetter}</b>
              {winner && college && <small>{college.name}</small>}
              {!home && <small>{[score.codeLetter,score.grade && 'Grade '+score.grade].filter(Boolean).join(' · ')}</small>}
            </div>
            <span>{score.pointsAwarded} pts{!home && <small>Score {score.totalScore}</small>}</span>
          </li>
        })}</ol> : <p>Places have not been announced.</p>}
        {!detail && <a href={href} className="rpFull">Full result →</a>}
        {hasWinners && <PosterActions item={item} detail={detail}/>}
      </div>}
  </article>
}

interface Props { data: Festival; initialGateway?: number; home?: boolean; eventId?: string }

export function ResultsPostersPage({data,initialGateway=-1,home=false,eventId}: Props) {
  const [query,setQuery] = useState('')
  const [gateway,setGateway] = useState(initialGateway)
  const field = useRef<HTMLInputElement>(null)
  const detail = !!eventId
  const searching = !!query.trim()
  useEffect(() => {
    const dock = document.querySelector<HTMLElement>('.quickNav')
    if (field.current && dock) return attachSearchDock(field.current, dock)
  }, [])
  const results = detail ? data.results.filter(r=>r.event.id===eventId) : data.results
  const feeds = gatewayResults(results,gateway,query).filter(f=>f.items.length || (!searching && !detail))
  const latest = !detail && !searching && feeds.some(f=>f.items.length) && feeds.every(f=>!f.items.length || f.hasLatest)
  const title = latest ? 'Latest results' : searching ? 'Search results' : 'Gateway results'
  const card = (feed: Feed, position: number) =>
    <GatewayCard key={feed.index+':'+(feed.items[position]?.event.id || 'empty')} data={data}
      feed={feed} position={position} detail={detail} home={home}/>
  // Render the first result of every gateway before the second of any gateway.
  const archive = []
  if (!home) {
    const count = Math.max(0,...feeds.map(f=>f.items.length))
    for (let i=1; i<count; i++) {
      for (const feed of feeds) if (feed.items[i]) archive.push(card(feed,i))
    }
  }
  function changeGateway(index: number) {
    setGateway(index)
    history.replaceState(history.state,'','#results'+(index<0?'':'/'+index))
  }
  return <div className={'resultsPosters'+(detail?' rpDetail':'')}>
    {detail ? <a className="rpBack" href={'#results'+(gateway<0?'':'/'+gateway)}>← Back to results</a> :
      !home && <div className="rpControls">
        <label className="rpSearch resultSearch">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
          </svg>
          <input ref={field} type="search" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)}
            placeholder="Search program, candidate or college" aria-label="Search published results by program, code, candidate, chest number or college"/>
        </label>
        <div className="rpGateways" role="group" aria-label="Filter results by gateway">
          <button type="button" aria-pressed={gateway===-1} onClick={()=>changeGateway(-1)}>All<span> gateways</span></button>
          {data.gateways.map(({name},i)=><button type="button" key={name} aria-pressed={gateway===i}
            aria-label={'Gateway '+(i+1)+' · '+name} onClick={()=>changeGateway(i)}>
            <span>Gateway {i+1} · </span>{name}
          </button>)}
        </div>
      </div>}
    {data.status!=='ready' ? <p className="rpEmpty" role="status">{data.status==='loading'?'Loading festival results…':'The festival service is unavailable. Please try again.'}</p>
      : !feeds.length ? <div className="rpEmpty" role="status">
        <strong>{searching?'No matching published results':'No results published yet'}</strong>
        {searching && <button className="cta" onClick={()=>{setQuery('');field.current?.focus()}}>Clear search</button>}
      </div> : <>
        <section className="rpPanel">
          <div className="rpHead">
            <img src="/festival/assets/trophy.webp" alt="" width="42" height="38" />
            <h2>{title}</h2>
            {home && <a href="#results">All results →</a>}
          </div>
          <div className="rpGrid">{feeds.map(f=>card(f,0))}</div>
        </section>
        {!!archive.length && <section className="rpArchive">
          <h2>{latest?'Earlier results':'More results'}</h2><div className="rpGrid">{archive}</div>
        </section>}
      </>}
  </div>
}
