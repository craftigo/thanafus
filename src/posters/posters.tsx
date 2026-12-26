import { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './posters.css'

/**
 * Prize posters for the General category.
 *
 * A plain public page: no login, no data fetch. The fifteen posters are static
 * files under /posters, made from the co-ordinator's own gold templates with
 * the program name and the winning names filled in. Each one opens full size
 * and can be downloaded or shared straight from a phone.
 */

type Entry = {
  place: 1 | 2 | 3
  slug: string
  college: string
  names: string[]
}

type Program = {
  code: string
  name: string
  entries: Entry[]
}

const PLACE_LABEL: Record<number, string> = { 1: 'First Prize', 2: 'Second Prize', 3: 'Third Prize' }
const PLACE_SHORT: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd' }

const PROGRAMS: Program[] = [
  {
    code: 'TF-22',
    name: 'Sanghaganam / Group Song',
    entries: [
      { place: 1, slug: 'tf-22-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['ZAINUL ABID T', 'Muhammed Imran N', 'Muhammed Shehroze Raoof'] },
      { place: 2, slug: 'tf-22-2', college: 'CH Memorial Thahfeelul Quran College Nadakkavu', names: ['HISHAM HASAN.K', 'MUHAMMED HADHI', 'MUHAMMAD FARHAN.KP'] },
      { place: 3, slug: 'tf-22-3', college: 'Al Ihsan Hifz College Karuvanpoyl', names: ['MUHAMMAD FADHIL P', 'MUHAMMAD MUFEED AK', 'MUHAMMAD SHAYAN EK'] },
    ],
  },
  {
    code: 'TF-23',
    name: 'Kathaprasangam',
    entries: [
      { place: 1, slug: 'tf-23-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['Muhammed Shehroze Raoof', 'Muhammed Imran N'] },
      { place: 2, slug: 'tf-23-2', college: 'Nurul Islam Hifz College Beenachi', names: ['Muhammed Fayiz', 'Muhammed Arshad'] },
      { place: 3, slug: 'tf-23-3', college: 'Al Ihsan Hifz College Karuvanpoyl', names: ['MUHAMMAD FADHIL P', 'MUHAMMAD SHAYAN EK'] },
    ],
  },
  {
    code: 'TF-24',
    name: 'Burda Alapanam',
    entries: [
      { place: 1, slug: 'tf-24-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['ZAINUL ABID T', 'Muhammed Shehroze Raoof', 'Muhammed Imran N', 'Muhammed Shezin PV', 'Muhammed Rayyan K'] },
      { place: 2, slug: 'tf-24-2', college: 'Al Ihsan Hifz College Karuvanpoyl', names: ['MUHAMMAD FADHIL P', 'MUHAMMAD SHAYAN EK', 'MUHAMMAD MUFEED AK', 'MUHAMMAD SAHAL TS', 'MUHAMMAD ZAYAN P'] },
      { place: 3, slug: 'tf-24-3', college: 'Thanveerul Islam Hifz College Villyapalli', names: ['Muhammed Zayan k', 'Muhammed Zayan pp', 'Muhammed Razin Ep', 'Muhammed Afnan Vt', 'Muhammed Muzammil'] },
    ],
  },
  {
    code: 'TF-25',
    name: 'Quran Talent / Quiz',
    entries: [
      { place: 1, slug: 'tf-25-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['UMAR ZAYAN C', 'Muhammed Zayan K C', 'Muhammed Uvais K V'] },
      { place: 2, slug: 'tf-25-2', college: 'Nusrathul Islam Thahfeezul Quran College Onjiyam', names: ['ATHIF ABDUL MUJEEB MK', 'THWAYYIB AHMED', 'MUHAMMED NADISH'] },
      { place: 3, slug: 'tf-25-3', college: 'Al Ihsan Hifz College Karuvanpoyl', names: ['ISHAN MUHAMMED KK', 'MUHAMMAD SHAYAN P', 'SHABEER CK'] },
    ],
  },
  {
    code: 'TF-26',
    name: 'Quran Vismaya Virunnu',
    entries: [
      { place: 1, slug: 'tf-26-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['ZAINUL ABID T', 'UMAR ZAYAN C', 'Muhammed Uvais K V'] },
      { place: 2, slug: 'tf-26-2', college: 'Nurul Islam Hifz College Beenachi', names: ['Muhammed Hamdan', 'Muhammed Fayiz', 'Muhammed swalih'] },
      { place: 3, slug: 'tf-26-3', college: 'Darurahma Hifz College-Mankadavu', names: ['RISHAL RAZAK CH', 'MUHAMMED WASEEM KP', 'MUHAMMED KP'] },
    ],
  },
  {
    code: 'TF-27',
    name: 'Muqaraa',
    entries: [
      { place: 1, slug: 'tf-27-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['Muhammed Jazal T', 'Muhammed Uvais K V', 'Muhammed Zayan K C'] },
      { place: 2, slug: 'tf-27-2', college: 'Thanveerul Islam Hifz College Villyapalli', names: ['Al Ameen Pm', 'Thameem Mp', 'Muhammed Jasim Ck'] },
      { place: 3, slug: 'tf-27-3', college: 'Al Ihsan Hifz College Karuvanpoyl', names: ['ISHAN MUHAMMED KK', 'RAYYAN V', 'MUHAMMAD SHAYAN P'] },
    ],
  },
  {
    code: 'TF-28',
    name: 'Rasmul Quran',
    entries: [
      { place: 1, slug: 'tf-28-1', college: 'Darul Furqan Islamic Academy Kakkad', names: ['Muhammed Imran N'] },
      { place: 2, slug: 'tf-28-2', college: 'Nusrathul Islam Thahfeezul Quran College Onjiyam', names: ['MUHAMMED NADISH'] },
      { place: 3, slug: 'tf-28-3', college: 'Nurul Islam Hifz College Beenachi', names: ['Muhammad Afnan'] },
    ],
  },
]

const flat = PROGRAMS.flatMap((program) =>
  program.entries.map((entry) => ({ program, entry })),
)

const fullSrc = (slug: string) => `/posters/${slug}.jpg`
const thumbSrc = (slug: string) => `/posters/${slug}-thumb.jpg`
const downloadName = (program: Program, entry: Entry) =>
  `Thanafus-${program.code}-${PLACE_LABEL[entry.place].replace(' ', '-')}.jpg`

function Lightbox({ index, onClose, onStep }: { index: number; onClose: () => void; onStep: (delta: number) => void }) {
  const item = flat[index]
  const { program, entry } = item

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      else if (event.key === 'ArrowRight') onStep(1)
      else if (event.key === 'ArrowLeft') onStep(-1)
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, onStep])

  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label={`${program.name} · ${PLACE_LABEL[entry.place]}`}>
      <button className="lbClose" type="button" onClick={onClose} aria-label="Close">✕</button>
      <button className="lbNav lbPrev" type="button" onClick={() => onStep(-1)} aria-label="Previous poster">‹</button>
      <figure className="lbStage">
        <img
          key={entry.slug}
          src={fullSrc(entry.slug)}
          alt={`${program.name} · ${PLACE_LABEL[entry.place]} · ${entry.names.join(', ')} · ${entry.college}`}
          width={1080}
          height={1440}
          decoding="async"
        />
      </figure>
      <button className="lbNav lbNext" type="button" onClick={() => onStep(1)} aria-label="Next poster">›</button>
      <div className="lbFoot">
        <b>{program.code} · {program.name}</b>
        <span>{PLACE_LABEL[entry.place]} — {entry.college}</span>
        <a className="lbDownload" href={fullSrc(entry.slug)} download={downloadName(program, entry)}>
          Download poster
        </a>
      </div>
    </div>
  )
}

function Page() {
  const [open, setOpen] = useState<number | null>(null)
  const step = useCallback((delta: number) => {
    setOpen((current) => (current === null ? null : (current + delta + flat.length) % flat.length))
  }, [])
  const close = useCallback(() => setOpen(null), [])
  const counts = useMemo(() => ({ programs: PROGRAMS.length, posters: flat.length }), [])

  return (
    <div className="postersPage">
      <header className="pbar">
        <a className="pbrand" href="/" aria-label="Thanafus 7.0 home">
          <img src="/festival/assets/brand-wordmark.webp" width={1131} height={581} alt="Thanafus 7.0" />
        </a>
        <span className="plabel">Prize Posters</span>
        <a className="pback" href="/">Site ↗</a>
      </header>

      <main>
        <section className="phero">
          <img className="pcrest" src="/festival/assets/festival-mark.webp" width={200} height={200} alt="" />
          <p className="peyebrow">CDIC INTER-COLLEGIATE FEST · GATE WAY 1</p>
          <h1>General Category<br /><em>Prize Posters</em></h1>
          <p className="plead">
            {counts.posters} posters across {counts.programs} General programs. Tap any poster to open it
            full size, then download or share it.
          </p>
        </section>

        {PROGRAMS.map((program) => (
          <section className="pgroup" key={program.code} aria-labelledby={`h-${program.code}`}>
            <div className="pgroupHead">
              <span className="pcode">{program.code}</span>
              <h2 id={`h-${program.code}`}>{program.name}</h2>
            </div>
            <div className="pgrid">
              {program.entries.map((entry) => {
                const index = flat.findIndex((f) => f.entry.slug === entry.slug)
                return (
                  <button
                    className="pcard"
                    type="button"
                    key={entry.slug}
                    onClick={() => setOpen(index)}
                    aria-label={`Open ${program.name} ${PLACE_LABEL[entry.place]} poster`}
                  >
                    <span className="pthumb">
                      <img src={thumbSrc(entry.slug)} alt="" width={360} height={480} loading="lazy" decoding="async" />
                      <span className={`pplace p${entry.place}`}>{PLACE_SHORT[entry.place]}</span>
                    </span>
                    <span className="pmeta">
                      <b>{PLACE_LABEL[entry.place]}</b>
                      <span>{entry.college}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </main>

      <footer className="pfoot">
        <span className="pfootMark">ThanaFus 7.0</span>
        <p>Jamia Darussalam Al Islamiyya<br />Nandi, Calicut</p>
        <p className="pfootLinks">
          <a href="mailto:dsanandi@gmail.com">dsanandi@gmail.com</a>
          <a href="tel:+914962690391">0496 2690391</a>
        </p>
        <p className="pcredits">Thanafus 7.0 ・ Inter-Collegiate Fest 2026–27 ・ Unlimited Data ・ 1G Support</p>
      </footer>

      {open !== null && <Lightbox index={open} onClose={close} onStep={step} />}
    </div>
  )
}

document.title = 'Thanafus 7.0 · General Prize Posters'
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'
document.body.style.overflow = 'auto'

createRoot(document.getElementById('root')!).render(<Page />)
