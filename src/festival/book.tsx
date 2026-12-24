import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPortal } from 'react-dom'
import { fetchParticipantPhoto } from '@/lib/participantPhotos'
import {
  generateQrDataUrl, generateIdCardDataUrl, generateWinnerPosterDataUrl,
  generateCertificateDataUrl, triggerPngDownload,
} from '@/utils/candidateDownloads'
import type { Participant } from '@/types'
import type { Festival, candidateDetails } from './data'
import { scoreSummary } from './scores'
export { chestNumber } from './scores'

type Details = Awaited<ReturnType<typeof candidateDetails>>
const decimal = (value: number | null) => value == null ? '—' : Number(value.toFixed(1)).toString()

function RecordPages({ left, data, person, details, reset }: {
  left: HTMLElement, data: Festival, person: Participant, details: Details, reset: () => void
}) {
  const [qr,setQr] = useState('')
  const [photo,setPhoto] = useState(person.photoUrl)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [page,setPage] = useState(0)
  const [showScores,setShowScores] = useState(false)
  const college = data.colleges.find(c=>c.id===person.collegeId)
  const base = {chestNumber:person.chestNumber, fullName:person.fullName, collegeName:college?.name ?? '',
    ageCategory:person.ageCategory || '', course:person.course || '',
    profileUrl: location.origin+'/candidate/'+encodeURIComponent(person.chestNumber)}
  useEffect(()=>{
    let cancelled=false
    void generateQrDataUrl(base.profileUrl,'#231F20').then(url=>{if(!cancelled)setQr(url)})
      .catch(()=>{if(!cancelled)setError('Unable to create the QR code.')})
    if(!person.photoUrl) void fetchParticipantPhoto(person.id).then(url=>{if(!cancelled && url)setPhoto(url)})
    return ()=>{cancelled=true}
  },[person.id,person.photoUrl,base.profileUrl])
  const summary = scoreSummary(details?.registrations || [],data.events,data.scores)
  // Keep totals for the entire record. Each sheet has room for one award or three entries.
  const perPage = summary.count ? 1 : 3
  const sheets = Array.from({length:Math.ceil(summary.lines.length/perPage)}, (_, i) =>
    summary.lines.slice(i*perPage,(i+1)*perPage))
  async function download(kind: 'ID'|'Certificate'|'Poster',line?: typeof summary.lines[number]){
    if(busy)return
    setBusy(true)
    setError('')
    try {
      const filename='THANAFUS-'+kind+'-'+person.chestNumber
      if (!line?.score) {
        triggerPngDownload(await generateIdCardDataUrl(base),filename+'.png')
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
    <strong className="candidateNo">Candidate No. {person.chestNumber}</strong>
    <div className="bookActions">
      {qr && <a href={qr} download={'THANAFUS-QR-'+person.chestNumber+'.png'}>Download QR</a>}
      <button disabled={busy} onClick={()=>download('ID')}>ID Card</button>
      <button onClick={()=>window.print()}>Print</button>
    </div>
  </div>
  const stats = [['Total score', decimal(summary.total)],['Average score',decimal(summary.average)],
    ['Points',decimal(summary.points)],['Percentage',summary.percentage===null?'—':decimal(summary.percentage)+'%']]
  return <>
    {createPortal(identity,left)}
    <div className="bookTabs" role="group" aria-label="Candidate book pages">
      <button type="button" aria-pressed={!showScores} onClick={()=>setShowScores(false)}>Profile</button>
      <button type="button" aria-pressed={showScores} onClick={()=>setShowScores(true)}>Scores</button>
    </div>
    <div className="mobileIdentity">{identity}</div>
    <div className="bookScores">
      <b>{person.fullName}</b>
      {!details ? <p role="status">{data.scores.length?'Individual scores are unavailable. Please check with the festival desk.':'No results published yet.'} Registration details unavailable.</p> :
      <>
        {!!summary.count && <div className="bookStats">
          {stats.map(([name,value])=><div key={name}><small>{name}</small><strong>{value}</strong></div>)}
        </div>}
        <p>{summary.count ? summary.count+' published · '+(summary.max?decimal(summary.total)+' / '+summary.max+' possible':'Maximum unavailable') : 'No results published yet.'}</p>
        {sheets.length>0 && <div className="scoreSheets" aria-live="polite">
          {sheets.map((lines,i)=><ul key={i} aria-hidden={page!==i}>{lines.map(line=>{
            const {event,score,reg,max}=line
            return <li key={reg.id}>
              <span>{event.code} · {score ? (score.position ? 'Place '+score.position+' · ' : '')+(score.grade?'Grade '+score.grade:'Published') : 'Registered'}</span>
              {event.title}
              {score && <><span>Score {score.totalScore}{max?' / '+max:''} · {score.pointsAwarded} pts</span>
                {(score.position||score.grade)&&<div className="bookActions">
                  <button disabled={busy} onClick={()=>download('Poster',line)}>Poster</button>
                  <button disabled={busy} onClick={()=>download('Certificate',line)}>Certificate</button></div>}</>}
            </li>
          })}</ul>)}
        </div>}
        {sheets.length>1 && <div className="scorePaging" role="group" aria-label="Program pages">
          <button type="button" disabled={page===0} onClick={()=>setPage(page-1)}>← Prev</button>
          <span aria-live="polite">{page+1} / {sheets.length}</span>
          <button type="button" disabled={page===sheets.length-1} onClick={()=>setPage(page+1)}>Next →</button>
        </div>}
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
    <button type="button" className="chestPrimary" onClick={reset}>Search again →</button>
  </>
}

export function mountBook(left: HTMLElement, right: HTMLElement, data: Festival, person: Participant, details: Details, reset: () => void) {
  const root = createRoot(right)
  root.render(<RecordPages {...{left,data,person,details,reset}} />)
  return ()=>root.unmount()
}
