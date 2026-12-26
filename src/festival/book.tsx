import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPortal } from 'react-dom'
import { fetchParticipantPhoto } from '@/lib/participantPhotos'
import {
  generateQrDataUrl, generateIdCardDataUrl, generateWinnerPosterDataUrl,
  generateCertificateDataUrl, triggerPngDownload,
} from '@/utils/candidateDownloads'
import { generateGatewayIdCardDataUrl } from '@/utils/gatewayCard'
import type { Participant } from '@/types'
import type { Festival, candidateDetails } from './data'
import { scoreSummary } from './scores'

type Details = Awaited<ReturnType<typeof candidateDetails>>
const decimal = (value: number | null) => value == null ? '—' : Number(value.toFixed(1)).toString()
/** The card prints Junior or Senior; anything else prints nothing. */
const JUNIOR_CATEGORIES = new Set(['kids','sub_junior','junior'])
const cardCategory = (value: string) => JUNIOR_CATEGORIES.has(value) ? 'Junior' : value === 'senior' ? 'Senior' : ''

function RecordPages({ left, data, person, request, reset }: {
  left: HTMLElement, data: Festival, person: Participant, request: Promise<Details>, reset: () => void
}) {
  const [details,setDetails] = useState<Details>()
  useEffect(()=>{
    let current=true
    void request.then(value=>{ if(current)setDetails(value) })
    return ()=>{current=false}
  },[request])
  const [qr,setQr] = useState('')
  const [photo,setPhoto] = useState(person.photoUrl)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [selectedPage,setPage] = useState(0)
  const college = data.colleges.find(c=>c.id===person.collegeId)
  const base = {chestNumber:person.chestNumber, fullName:person.fullName, collegeName:college?.name ?? '',
    ageCategory:person.ageCategory || '', course:person.course || '',
    profileUrl: location.origin+'/candidate/'+encodeURIComponent(person.chestNumber)}
  useEffect(()=>{
    let cancelled=false
    void generateQrDataUrl(base.profileUrl,'#231F20').then(url=>{if(!cancelled)setQr(url)})
      .catch(()=>{if(!cancelled)setError('Unable to create the QR code.')})
    if(person.photoUrl)setPhoto(person.photoUrl)
    else void fetchParticipantPhoto(person.id).then(url=>{if(!cancelled && url)setPhoto(url)})
    return ()=>{cancelled=true}
  },[person.id,person.photoUrl,base.profileUrl])
  const summary = scoreSummary(details?.registrations || [],data.events,data.scores,data.slots,college?.district)
  // The Item field on the ID card: every program the student is entered in, once each.
  const programItems = [...new Set(summary.lines.map(line=>line.event.title))].join(', ')
  // The card's Category: the student's own category, else what their items say.
  const cardCategoryOf = () => {
    const own = cardCategory(person.ageCategory || '')
    if (own) return own
    const cats = summary.lines.flatMap(line=>line.event.ageCategories || [])
    if (cats.some(c=>c==='senior')) return 'Senior'
    if (cats.length && cats.every(c=>JUNIOR_CATEGORIES.has(c))) return 'Junior'
    return ''
  }
  // Keep totals for the entire record. Each sheet has room for one award or two entries.
  const perPage = summary.count ? 1 : 2
  const sheets = Array.from({length:Math.ceil(summary.lines.length/perPage)}, (_, i) =>
    summary.lines.slice(i*perPage,(i+1)*perPage))
  const page = Math.min(selectedPage,Math.max(0,sheets.length-1))
  async function download(kind: 'ID'|'Certificate'|'Poster',line?: typeof summary.lines[number]){
    if(busy)return
    setBusy(true)
    setError('')
    try {
      const filename='THANAFUS-'+kind+'-'+person.chestNumber
      if (!line?.score) {
        // The official Gateway card the admin prints, drawn for this student; the older
        // navy card stays as the fallback when the artwork cannot be loaded.
        const card = await generateGatewayIdCardDataUrl({
          fullName:person.fullName,
          category:cardCategoryOf(),
          codeLetter:person.codeLetter || '',
          chestNumber:person.chestNumber,
          collegeShort:college?.shortName || '',
          collegeName:college?.name || '',
          items:programItems,
          photoUrl:photo || null,
        })
        triggerPngDownload(card ?? await generateIdCardDataUrl(base),filename+'.png')
      } else {
        const {score,event}=line
        const asset={...base,eventCode:event.code,eventTitle:event.title,position:score.position,grade:score.grade,
          pointsAwarded:score.pointsAwarded,totalScore:score.totalScore,verificationCode:'TF7-'+person.chestNumber+'-'+event.code}
        const file=kind==='Poster'?await generateWinnerPosterDataUrl(asset):await generateCertificateDataUrl(asset)
        triggerPngDownload(file,filename+'-'+event.code+'.png')
      }
    } catch { setError('Download unavailable. Please try again.') }
    finally { setBusy(false) }
  }
  const identity = <div className="bookIdentity">
    <small>THANAFUS 7.0</small>
    <div className="bookPhotos">
      {photo ? <img src={photo} alt={person.fullName} className="portrait" /> :
        <span className="portrait" aria-label="No photo uploaded">{person.fullName?.slice(0,1)}</span>}
      {qr && <a href={qr} download={'THANAFUS-QR-'+person.chestNumber+'.png'} aria-label="Download candidate QR">
        <img src={qr} alt="Candidate QR" /></a>}
    </div>
    <h3>{person.fullName}</h3>
    <a href={'#colleges/'+encodeURIComponent(person.collegeId)}>{college?.name}</a>
    <small>{college?.district}</small>
    <strong className="candidateNo">Candidate No. <span>{person.chestNumber}</span></strong>
    <div className="bookActions">
      {qr && <a href={qr} download={'THANAFUS-QR-'+person.chestNumber+'.png'}>Download QR</a>}
      <button disabled={busy} onClick={()=>download('ID')}>ID Card</button>
      <button onClick={()=>window.print()}>Print</button>
    </div>
  </div>
  const programs = [
    ['Total programs',summary.totalPrograms], ['Completed',summary.completed], ['Pending',summary.pending],
  ]
  const stats = [['Total marks', summary.count ? decimal(summary.total) : '—'],
    ['Average score',decimal(summary.average)],['Points',summary.count ? decimal(summary.points) : '—'],
    ['Percentage',summary.percentage===null?'—':decimal(summary.percentage)+'%']]
  return <>
    {createPortal(identity,left)}
    <div className="bookScores">
      <div className="programCounts">
        {programs.map(([label,value])=><div key={label}><small>{label}</small><strong>{details ? value : '—'}</strong></div>)}
      </div>
      <div className="bookStats">
        {stats.map(([name,value])=><div key={name}><small>{name}</small><strong>{value}</strong></div>)}
      </div>
      {details===undefined ? <p role="status">Loading programs…</p> :
      !details ? <p role="status">Program details unavailable. Please check with the festival desk.</p> :
      <>
        <p>{summary.count ? summary.count+' published · '+(summary.max?decimal(summary.total)+' / '+summary.max+' possible':'Maximum unavailable') : summary.totalPrograms ? 'No results published yet.' : 'No approved programs.'}</p>
        {sheets.length>0 && <div className="scoreSheets" aria-live="polite">
          {sheets.map((lines,i)=><ul key={i} aria-hidden={page!==i}>{lines.map(line=>{
            const {event,score,reg,max,completed}=line
            return <li key={reg.id}>
              <span>{event.code} · {score ? (score.position ? 'Place '+score.position+' · ' : '')+(score.grade?'Grade '+score.grade:'Published') : completed ? 'Completed · Awaiting result' : 'Pending'}</span>
              {event.title}
              {score && <><span>Score {score.totalScore}{max?' / '+max:''} · {score.pointsAwarded} pts</span>
                {(score.position||score.grade)&&<div className="bookActions">
                  <button disabled={busy} onClick={()=>download('Poster',line)}>Poster</button>
                  <button disabled={busy} onClick={()=>download('Certificate',line)}>Certificate</button></div>}</>}
            </li>
          })}</ul>)}
        </div>}
        {sheets.length>1 && <div className="scorePaging" role="group" aria-label="Program pages">
          <button type="button" aria-label="Previous program page" disabled={page===0} onClick={()=>setPage(page-1)}>← Prev</button>
          <span aria-live="polite">{page+1} / {sheets.length}</span>
          <button type="button" aria-label="Next program page" disabled={page===sheets.length-1} onClick={()=>setPage(page+1)}>Next →</button>
        </div>}
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
    <button type="button" className="chestPrimary" onClick={reset}>Search again</button>
  </>
}

export function mountBook(left: HTMLElement, right: HTMLElement, reset: () => void) {
  const root = createRoot(right)
  return {
    show(data: Festival, person: Participant, request: Promise<Details>) {
      root.render(<RecordPages key={person.id} {...{left,data,person,request,reset}} />)
    },
    destroy: () => root.unmount(),
  }
}
