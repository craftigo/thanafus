// Each illustration is drawn in the same frame so the folder stays still as its art moves.
import './folderArt.css'

function scene(name, art) {
  return `<svg class="folderScene ${name}" viewBox="0 0 400 300" aria-hidden="true"
    fill="none" stroke="#231f20" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="200" cy="266" rx="146" ry="9" fill="#28397a" opacity=".1" stroke="none"/>
    ${art}
    <path d="M37 265H363M68 274H117M280 274H319" stroke-width="2.6"/>
  </svg>`
}

function preFinale() {
  return scene('instantScene', `
    <circle cx="200" cy="144" r="128" fill="#bceafb" stroke="none"/>
    <g class="snapPrint snapCoast">
      <rect x="-60" y="-124" width="120" height="136" rx="6" fill="#fffdf4"/>
      <rect x="-50" y="-114" width="100" height="102" rx="2" fill="#81daf0"/>
      <circle cx="13" cy="-87" r="15" fill="#fff0a7" stroke-width="2.5"/>
      <path d="M-50-56H50V-12H-50Z" fill="#4aabd0"/>
      <path d="M-50-34Q-25-50 20-29L50-23V-12H-50Z" fill="#ffd67b"/>
      <path d="M-38-37Q-25-59-23-80H-17Q-14-58-29-36Z" fill="#de8f44"/>
      <path d="M-21-77Q-36-72-46-61Q-48-80-30-81Q-39-89-48-87Q-36-100-23-89Q-24-100-14-107Q-7-96-14-86Q-3-93 10-78Q-1-80-9-76Q4-70 2-55Q-10-72-21-77Z" fill="#12b890" stroke-width="2.8"/>
    </g>
    <g class="snapPrint snapSail">
      <rect x="-60" y="-124" width="120" height="136" rx="6" fill="#fffdf4"/>
      <rect x="-50" y="-114" width="100" height="102" rx="2" fill="#ffbd82"/>
      <circle cx="25" cy="-89" r="17" fill="#fff2aa" stroke-width="2.5"/>
      <path d="M-50-52Q-25-58 0-52T50-52V-12H-50Z" fill="#50c5de"/>
      <path d="M-31-57L2-99V-57Z" fill="#fff"/>
      <path d="M9-91L35-57H9Z" fill="#ff5632"/>
      <path d="M-36-51H41L26-34H-20Z" fill="#2d408e"/>
      <path d="M-23-26H4M19-26H35" stroke="white"/>
    </g>
    <g class="snapPrint snapCampus">
      <rect x="-60" y="-138" width="120" height="150" rx="6" fill="#fffdf4"/>
      <rect x="-50" y="-128" width="100" height="112" rx="2" fill="#bce9ff"/>
      <path d="M-49-100H-29M29-88H49M0-113V-98" stroke-width="3"/>
      <path d="M4-122A8 8 0 1 0 11-110Q-1-110 4-122Z" fill="#ffbc1b" stroke-width="2.3"/>
      <path d="M-35-57Q-40-77-18-89L0-101L18-89Q40-77 35-57Z" fill="#ffbe28"/>
      <path d="M-13-57Q-18-77 0-101Q18-77 13-57" stroke-width="2.4"/>
      <path d="M-41-61H41V-16H-41Z" fill="#ffeca4"/>
      <path d="M-45-63H45V-55H-45Z" fill="#f86043"/>
      <path d="M-14-16V-32Q-14-41 0-48Q14-41 14-32V-16M-34-16V-36Q-30-48-25-36V-16M25-16V-36Q30-48 34-36V-16" fill="#31438f"/>
    </g>
    <rect class="snapButton" x="102" y="117" width="36" height="16" rx="6" fill="#ff573b"/>
    <rect x="75" y="129" width="250" height="135" rx="25" fill="#2d3d82" stroke-width="4"/>
    <rect x="75" y="129" width="250" height="124" rx="23" fill="#13b79c"/>
    <path d="M75 185V152Q75 129 98 129H302Q325 129 325 152V185Z" fill="#fff2cd"/>
    <path d="M258 131V183" stroke="#fa593b" stroke-width="10" stroke-linecap="butt"/>
    <path d="M268 131V183" stroke="#ffbe23" stroke-width="10" stroke-linecap="butt"/>
    <path d="M278 131V183" stroke="#389ac4" stroke-width="10" stroke-linecap="butt"/>
    <rect x="91" y="144" width="43" height="26" rx="6" fill="#ffe062"/>
    <path d="M102 151V163M112 151V163M122 151V163" stroke="#fff" stroke-width="4"/>
    <circle cx="112" cy="213" r="14" fill="#f95339"/>
    <circle cx="108" cy="208" r="4" fill="#fff" stroke="none"/>
    <path d="M274 214H304M274 225H304M274 236H304" stroke-width="4"/>
    <circle cx="200" cy="196" r="62" fill="#fff8df" stroke-width="4"/>
    <circle cx="200" cy="196" r="51" fill="#ffbb23"/>
    <circle cx="200" cy="196" r="42" fill="#273877"/>
    <circle cx="200" cy="196" r="31" fill="#409bce"/>
    <circle class="snapIris" cx="200" cy="196" r="21" fill="#202238"/>
    <path fill="#fff" stroke="none" d="M184 161Q186 179 201 181Q186 183 184 200Q181 183 166 181Q181 179 184 161Z"/>
    <circle cx="218" cy="210" r="6" fill="white" stroke="none"/>
    <path class="snapFlash" d="M112 116L119 146L149 157L119 164L112 191L105 164L78 157L105 146Z" fill="#fff" stroke="#ffb51e" opacity="0"/>
    <path class="snapSpark" d="M354 134Q357 155 374 158Q357 161 354 183Q350 161 334 158Q350 155 354 134Z" fill="#ffc52c" stroke-width="2.6"/>
    <path class="snapSpark" d="M43 175Q45 191 59 194Q45 196 43 214Q40 196 26 194Q40 191 43 175Z" fill="#ff694b" stroke-width="2.6"/>
  `)
}

function finale() {
  const confetti = Array.from({length:14},(_,i) => {
    const left = i % 2 === 0
    const x = [17,53,89,122,142,160,150][i>>1]
    return `<g transform="translate(${left ? 200-x : 200+x} ${[25,40,52,68,105,151,195][i>>1]}) rotate(${i*67})">
      <path class="prizeSpark" style="--spark-delay:-${i*.37}s" d="M-4-10H4V10H-4Z"
        stroke-width="2.2" fill="${['#ef593f','#ffc426','#3ba5c7','#23b88d'][i%4]}"/>
    </g>`
  }).join('')
  return scene('prizeScene', `
    <circle cx="200" cy="150" r="123" fill="#ffde92" stroke="none"/>
    ${confetti}
    <path fill="#ef5a40" d="M52 212H348L325 235L348 256H52L75 235Z"/>
    <path fill="#892e38" d="M96 200L122 214V264L96 255ZM304 200L278 214V264L304 255Z"/>
    <path fill="#2c438d" d="M95 226H305V265H95Z"/>
    <path fill="#4cb3d4" d="M95 226L122 209H278L305 226Z"/>
    <g class="awardLift">
      <path d="M136 92H80C82 141 108 159 162 163M264 92H320C318 141 292 159 238 163" stroke-width="23"/>
      <path d="M136 92H80C82 141 108 159 162 163M264 92H320C318 141 292 159 238 163" stroke="#ffbd16" stroke-width="16"/>
      <path d="M183 162H217Q208 198 241 205H159Q192 198 183 162Z" fill="#f4a120"/>
      <path d="M120 71H280C280 148 243 184 200 184S120 148 120 71Z" fill="#ffc324"/>
      <path d="M139 80Q142 153 189 177Q155 137 155 80" fill="#fff2b3" stroke="none"/>
      <path d="M230 170Q263 140 265 83H247Q251 126 230 170" fill="#ed8d1a" stroke="none"/>
      <rect x="112" y="56" width="176" height="23" rx="9" fill="#ffdc57"/>
      <path d="M126 65H164" stroke="white" stroke-width="5"/>
      <path class="prizeShine" fill="#fff" d="M200 86Q205 115 235 120Q205 125 200 155Q195 125 165 120Q195 115 200 86Z"/>
      <rect x="149" y="203" width="102" height="16" rx="4" fill="#ed573d"/>
    </g>
    <g fill="#ffdf67" stroke-width="2.4">
      <path d="M200 230L212 245L200 260L188 245Z"/>
      <path d="M164 236L172 245L164 254L156 245ZM236 236L244 245L236 254L228 245Z"/>
    </g>
  `)
}

function lantern(x, y) {
  return `<g transform="translate(${x} 0)">
    <g class="hifzLamp">
      <path d="M0 6V${y}"/>
      <g transform="translate(0 ${y})">
        <path d="M-17 17L0 0L17 17L12 49H-12Z" fill="#ffaf22"/>
        <path class="lampGlass" d="M-8 17L-5 49H5L8 17Z" fill="#fff7ad" stroke-width="2.5"/>
        <path d="M-18 17H18M-14 50H14M0 50V57" stroke-width="5"/>
        <path fill="#fc613f" d="M0 55L6 63L0 71L-6 63Z"/>
      </g>
    </g>
  </g>`
}

function hifz() {
  const page = `<path fill="#fff9df" d="M200 219Q261 184 334 194V89Q261 82 200 119Z"/>
    <path d="M217 129Q261 106 317 108M217 148Q261 125 317 127M217 167Q261 144 317 146M217 186Q254 166 300 165" stroke-width="3" stroke="#745131"/>`
  return scene('hifzScene', `
    <path fill="#2b438a" d="M92 188V114C92 62 166 44 200 11C234 44 308 62 308 114V188Z"/>
    <path d="M106 155V115C106 75 160 63 200 29C240 63 294 75 294 115V155" stroke="#ffc84c" stroke-width="5"/>
    <path fill="#ffdb64" stroke="none" d="M191 53A23 23 0 1 0 222 80A19 19 0 0 1 191 53M221 48L225 58L235 62L225 66L221 76L217 66L207 62L217 58Z"/>
    ${lantern(38,49)}${lantern(362,27)}
    <path fill="#b66339" d="M101 201L264 266H308L165 198ZM299 201L136 266H92L235 198Z"/>
    <path d="M143 252L249 205M215 234L259 252" stroke="#ffbc5a" stroke-width="5"/>
    <path fill="#079c86" d="M53 103Q138 91 200 134Q262 91 347 103V222Q263 206 200 242Q137 206 53 222Z"/>
    <path fill="#ffcc44" d="M64 103Q138 95 200 128Q262 95 336 103V208Q263 196 200 231Q137 196 64 208Z"/>
    <g transform="translate(400 0) scale(-1 1)">${page}</g>
    ${page}
    <path d="M103 88L123 90V163L113 153L103 161Z" fill="#eb5738"/>
    <g class="turnLeaf">${page}</g>
  `)
}

function dawa() {
  const bars = [19,46,75,38,58,31].map((height,i) =>
    `<rect class="voiceLevel" style="--tone:${i}" x="${18+19*i}" y="${197-height/2}"
      width="11" height="${height}" rx="5.5" fill="${['#4ab6ce','#ffbd27','#f25943'][i%3]}" stroke-width="2.4"/>`
  ).join('')
  const sound = `${bars}<g stroke="#31428e" stroke-width="7">
    <path class="soundRipple" d="M118 92Q93 118 118 144"/>
    <path class="soundRipple" d="M96 72Q49 118 96 164"/>
    <path class="soundRipple" d="M74 53Q9 118 74 183"/>
  </g>`
  return scene('dawaScene', `
    <circle cx="200" cy="145" r="122" fill="#ffdf92" stroke="none"/>
    ${sound}<g transform="translate(400 0) scale(-1 1)">${sound}</g>
    <path d="M190 182H210V250H190Z" fill="#389fc7"/>
    <rect x="135" y="247" width="130" height="18" rx="8" fill="#e95838"/>
    <path d="M185 241H215" stroke-width="11"/>
    <path d="M133 117V145C133 229 267 229 267 145V117" stroke-width="21"/>
    <path d="M133 117V145C133 229 267 229 267 145V117" stroke="#fc613c" stroke-width="13"/>
    <g class="micSwing">
      <rect x="148" y="23" width="104" height="159" rx="52" fill="#24b59e"/>
      <rect x="156" y="33" width="88" height="138" rx="44" fill="#fff4d4"/>
      ${[56,73,90,107,124].map((y,i) => `<path d="M${i===0 ? 172 : 163} ${y}H187M213 ${y}H${i===0 ? 228 : 237}" stroke-width="8"/>`).join('')}
      <rect x="193" y="27" width="14" height="113" rx="7" fill="#ffbd1c"/>
      <path fill="#f9533c" d="M200 133L214 147L200 161L186 147Z"/>
    </g>
    <g fill="#ffc438"><circle cx="133" cy="120" r="13"/><circle cx="267" cy="120" r="13"/></g>
  `)
}

export const folderIllustrations = {
  'pre-finale': preFinale,
  'finale': finale,
  'hifz-finale': hifz,
  'dawa-finale': dawa,
}
