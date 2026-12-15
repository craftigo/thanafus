import QRCode from 'qrcode'

export interface CandidateAssetPayload {
  chestNumber: string
  fullName: string
  collegeName: string
  ageCategory: string
  course?: string
  profileUrl: string
}

export interface AchievementAssetPayload extends CandidateAssetPayload {
  eventCode: string
  eventTitle: string
  position?: 1 | 2 | 3
  grade?: 'A' | 'B' | 'C'
  pointsAwarded: number
  totalScore: number
  verificationCode: string
}

export async function generateQrDataUrl(text: string, darkColor = '#091229'): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 420,
    margin: 2,
    color: {
      dark: darkColor,
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  })
}

export function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = 'center'
): number {
  ctx.textAlign = align
  const words = text.split(' ')
  let line = ''
  let currentY = y

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY)
      line = words[i]
      currentY += lineHeight
    } else {
      line = testLine
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY)
    currentY += lineHeight
  }
  return currentY
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export async function generateIdCardDataUrl(payload: CandidateAssetPayload): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1320
  const ctx = canvas.getContext('2d')!

  // Deep Navy Background
  const bgGrad = ctx.createLinearGradient(0, 0, 900, 1320)
  bgGrad.addColorStop(0, '#070D1F')
  bgGrad.addColorStop(0.55, '#0F1B42')
  bgGrad.addColorStop(1, '#191E52')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, 900, 1320)

  // Accent blobs
  const blueGlow = ctx.createRadialGradient(140, 180, 10, 140, 180, 420)
  blueGlow.addColorStop(0, 'rgba(37, 166, 205, 0.28)')
  blueGlow.addColorStop(1, 'rgba(37, 166, 205, 0)')
  ctx.fillStyle = blueGlow
  ctx.fillRect(0, 0, 900, 1320)

  const orangeGlow = ctx.createRadialGradient(780, 1140, 10, 780, 1140, 380)
  orangeGlow.addColorStop(0, 'rgba(228, 82, 49, 0.25)')
  orangeGlow.addColorStop(1, 'rgba(228, 82, 49, 0)')
  ctx.fillStyle = orangeGlow
  ctx.fillRect(0, 0, 900, 1320)

  // Outer border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 3
  roundRectPath(ctx, 36, 36, 828, 1248, 36)
  ctx.stroke()

  // Top Header Strip
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, 72, 72, 756, 156, 24)
  ctx.fill()

  const logo = await loadImage('/thanafus-logo.png')
  if (logo) {
    const logoH = 92
    const logoW = (logo.width / logo.height) * logoH
    ctx.drawImage(logo, 104, 104, logoW, logoH)
  } else {
    ctx.fillStyle = '#33359B'
    ctx.font = 'bold 42px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('THANAFUS 7.0', 104, 162)
  }

  ctx.fillStyle = '#E45231'
  ctx.font = 'bold 22px sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText('OFFICIAL PASS', 796, 140)
  ctx.fillStyle = '#33359B'
  ctx.font = 'bold 18px sans-serif'
  ctx.fillText('2026 – 2027', 796, 174)

  // Chest Number Hero Pill
  const pillGrad = ctx.createLinearGradient(250, 270, 650, 350)
  pillGrad.addColorStop(0, '#E45231')
  pillGrad.addColorStop(1, '#F4A629')
  ctx.fillStyle = pillGrad
  roundRectPath(ctx, 250, 272, 400, 84, 42)
  ctx.fill()

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 42px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(payload.chestNumber, 450, 329)

  // Candidate Avatar Monogram Circle
  ctx.fillStyle = 'rgba(37, 166, 205, 0.16)'
  ctx.beginPath()
  ctx.arc(450, 480, 92, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#25A6CD'
  ctx.lineWidth = 4
  ctx.stroke()

  const initials = payload.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('')
  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 64px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(initials || 'TF', 450, 502)

  // Candidate Name
  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 44px sans-serif'
  const afterNameY = wrapText(ctx, payload.fullName, 450, 636, 740, 54, 'center')

  // Category Badge
  ctx.fillStyle = 'rgba(37, 166, 205, 0.2)'
  roundRectPath(ctx, 330, afterNameY + 6, 240, 44, 22)
  ctx.fill()
  ctx.fillStyle = '#38BDF8'
  ctx.font = 'bold 22px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(payload.ageCategory.toUpperCase(), 450, afterNameY + 36)

  // College Name
  ctx.fillStyle = '#CBD5E1'
  ctx.font = '600 26px sans-serif'
  wrapText(ctx, payload.collegeName, 450, afterNameY + 102, 720, 34, 'center')

  // QR Container
  const qrDataUrl = await generateQrDataUrl(payload.profileUrl, '#091229')
  const qrImg = await loadImage(qrDataUrl)
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, 290, 865, 320, 320, 28)
  ctx.fill()
  if (qrImg) {
    ctx.drawImage(qrImg, 315, 890, 270, 270)
  }

  ctx.fillStyle = '#94A3B8'
  ctx.font = '600 18px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('SCAN TO VERIFY CANDIDATE & LIVE RESULTS', 450, 1234)

  ctx.fillStyle = '#F4A629'
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText('CO-ORDINATION OF DARUSSALAM ISLAMIC COLLEGES (CDIC)', 450, 1265)

  return canvas.toDataURL('image/png')
}

export async function generateWinnerPosterDataUrl(payload: AchievementAssetPayload): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')!

  // Rich Editorial Fest Background
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350)
  bg.addColorStop(0, '#070D1F')
  bg.addColorStop(0.45, '#171C4B')
  bg.addColorStop(1, '#091229')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1350)

  // Gold & Orange atmospheric glows
  const goldGlow = ctx.createRadialGradient(540, 420, 20, 540, 420, 520)
  goldGlow.addColorStop(0, 'rgba(244, 166, 41, 0.25)')
  goldGlow.addColorStop(1, 'rgba(244, 166, 41, 0)')
  ctx.fillStyle = goldGlow
  ctx.fillRect(0, 0, 1080, 1350)

  const cyanGlow = ctx.createRadialGradient(160, 1180, 20, 160, 1180, 420)
  cyanGlow.addColorStop(0, 'rgba(37, 166, 205, 0.22)')
  cyanGlow.addColorStop(1, 'rgba(37, 166, 205, 0)')
  ctx.fillStyle = cyanGlow
  ctx.fillRect(0, 0, 1080, 1350)

  // Decorative Double Border
  ctx.strokeStyle = '#F4A629'
  ctx.lineWidth = 4
  roundRectPath(ctx, 40, 40, 1000, 1270, 36)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  roundRectPath(ctx, 56, 56, 968, 1238, 28)
  ctx.stroke()

  // Top White Logo Pill
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, 340, 86, 400, 118, 24)
  ctx.fill()
  const logo = await loadImage('/thanafus-logo.png')
  if (logo) {
    const h = 84
    const w = (logo.width / logo.height) * h
    ctx.drawImage(logo, 540 - w / 2, 103, w, h)
  }

  // CONGRATULATIONS Ribbon
  ctx.fillStyle = '#25A6CD'
  ctx.font = 'bold 24px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('THANAFUS 7.0  •  INTER-COLLEGIATE FEST 2026–27', 540, 260)

  // Place / Prize Hero Badge
  const placeLabel =
    payload.position === 1
      ? 'FIRST PLACE WINNER'
      : payload.position === 2
        ? 'SECOND PLACE WINNER'
        : payload.position === 3
          ? 'THIRD PLACE WINNER'
          : payload.grade
            ? `GRADE ${payload.grade} ACHIEVER`
            : 'OFFICIAL MERIT WINNER'

  const badgeColors: Record<number, [string, string]> = {
    1: ['#F4A629', '#E45231'],
    2: ['#94A3B8', '#475569'],
    3: ['#D97706', '#92400E'],
  }
  const [c1, c2] = payload.position ? badgeColors[payload.position] : ['#25A6CD', '#33359B']
  const badgeGrad = ctx.createLinearGradient(220, 300, 860, 410)
  badgeGrad.addColorStop(0, c1)
  badgeGrad.addColorStop(1, c2)
  ctx.fillStyle = badgeGrad
  roundRectPath(ctx, 210, 296, 660, 104, 52)
  ctx.fill()

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 42px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(placeLabel, 540, 363)

  // Program Title
  ctx.fillStyle = '#F4A629'
  ctx.font = 'bold 26px monospace'
  ctx.fillText(payload.eventCode, 540, 468)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 46px sans-serif'
  const afterEventY = wrapText(ctx, payload.eventTitle, 540, 530, 880, 56, 'center')

  // Divider line
  ctx.strokeStyle = 'rgba(244, 166, 41, 0.4)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(290, afterEventY + 18)
  ctx.lineTo(790, afterEventY + 18)
  ctx.stroke()

  // Winner Name Card
  const cardTop = afterEventY + 56
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)'
  roundRectPath(ctx, 110, cardTop, 860, 300, 28)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = '#38BDF8'
  ctx.font = 'bold 24px monospace'
  ctx.fillText(`CHEST NO: ${payload.chestNumber}  •  ${payload.ageCategory.toUpperCase()}`, 540, cardTop + 58)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 54px sans-serif'
  wrapText(ctx, payload.fullName.toUpperCase(), 540, cardTop + 132, 780, 62, 'center')

  ctx.fillStyle = '#CBD5E1'
  ctx.font = '600 28px sans-serif'
  wrapText(ctx, payload.collegeName, 540, cardTop + 236, 780, 36, 'center')

  // Stats + QR Footer
  const footerY = 1090
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  roundRectPath(ctx, 110, footerY, 560, 150, 24)
  ctx.fill()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#94A3B8'
  ctx.font = 'bold 20px sans-serif'
  ctx.fillText('GRADE', 155, footerY + 52)
  ctx.fillText('POINTS EARNED', 340, footerY + 52)

  ctx.fillStyle = '#F4A629'
  ctx.font = 'bold 46px sans-serif'
  ctx.fillText(payload.grade ? `Grade ${payload.grade}` : 'Merit', 155, footerY + 110)
  ctx.fillStyle = '#38BDF8'
  ctx.fillText(`+${payload.pointsAwarded} pts`, 340, footerY + 110)

  const qrDataUrl = await generateQrDataUrl(payload.profileUrl, '#091229')
  const qrImg = await loadImage(qrDataUrl)
  ctx.fillStyle = '#FFFFFF'
  roundRectPath(ctx, 730, footerY - 12, 174, 174, 20)
  ctx.fill()
  if (qrImg) {
    ctx.drawImage(qrImg, 742, footerY, 150, 150)
  }

  ctx.fillStyle = '#94A3B8'
  ctx.font = '600 18px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('UNLIMITED DATA : 1G SUPPORT  •  CDIC OFFICIAL RESULT', 540, 1286)

  return canvas.toDataURL('image/png')
}

export async function generateCertificateDataUrl(payload: AchievementAssetPayload): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 1131
  const ctx = canvas.getContext('2d')!

  // Cream / Ivory Executive Certificate Paper
  ctx.fillStyle = '#FAF7F0'
  ctx.fillRect(0, 0, 1600, 1131)

  // Subtle corner accents
  ctx.fillStyle = '#33359B'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(240, 0)
  ctx.lineTo(0, 240)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#E45231'
  ctx.beginPath()
  ctx.moveTo(1600, 1131)
  ctx.lineTo(1360, 1131)
  ctx.lineTo(1600, 891)
  ctx.closePath()
  ctx.fill()

  // Ornate Double Frame
  ctx.strokeStyle = '#33359B'
  ctx.lineWidth = 8
  ctx.strokeRect(48, 48, 1504, 1035)
  ctx.strokeStyle = '#F4A629'
  ctx.lineWidth = 3
  ctx.strokeRect(66, 66, 1468, 999)

  // Logo
  const logo = await loadImage('/thanafus-logo.png')
  if (logo) {
    const h = 104
    const w = (logo.width / logo.height) * h
    ctx.drawImage(logo, 800 - w / 2, 108, w, h)
  }

  ctx.fillStyle = '#33359B'
  ctx.font = 'bold 22px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('CO-ORDINATION OF DARUSSALAM ISLAMIC COLLEGES (CDIC)', 800, 248)

  ctx.fillStyle = '#231F20'
  ctx.font = 'bold 62px Georgia, serif'
  ctx.fillText('CERTIFICATE OF MERIT', 800, 336)

  ctx.fillStyle = '#E45231'
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('THANAFUS 7.0  •  INTER-COLLEGIATE FEST 2026–27', 800, 380)

  ctx.fillStyle = '#475569'
  ctx.font = 'italic 28px Georgia, serif'
  ctx.fillText('This is proudly presented to', 800, 456)

  // Candidate Name
  ctx.fillStyle = '#091229'
  ctx.font = 'bold 58px Georgia, serif'
  ctx.fillText(payload.fullName, 800, 534)

  // Underline
  ctx.strokeStyle = '#F4A629'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(420, 554)
  ctx.lineTo(1180, 554)
  ctx.stroke()

  ctx.fillStyle = '#334155'
  ctx.font = '600 28px sans-serif'
  ctx.fillText(`Chest No: ${payload.chestNumber}  •  ${payload.collegeName}`, 800, 608)

  const achievementText =
    payload.position === 1
      ? 'First Place'
      : payload.position === 2
        ? 'Second Place'
        : payload.position === 3
          ? 'Third Place'
          : payload.grade
            ? `Grade ${payload.grade}`
            : 'Meritorious Participation'

  ctx.fillStyle = '#475569'
  ctx.font = '28px Georgia, serif'
  ctx.fillText(
    `for achieving ${achievementText}${payload.grade && payload.position ? ` (Grade ${payload.grade})` : ''} in`,
    800,
    678
  )

  ctx.fillStyle = '#33359B'
  ctx.font = 'bold 40px sans-serif'
  wrapText(ctx, `${payload.eventCode} — ${payload.eventTitle}`, 800, 744, 1280, 48, 'center')

  // Footer Signatures & QR
  ctx.strokeStyle = '#94A3B8'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(180, 940)
  ctx.lineTo(480, 940)
  ctx.moveTo(1120, 940)
  ctx.lineTo(1420, 940)
  ctx.stroke()

  ctx.fillStyle = '#231F20'
  ctx.font = 'bold 20px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('FESTIVAL CONVENOR', 330, 976)
  ctx.fillText('CDIC CONTROLLER OF EXAMS', 1270, 976)

  const qrDataUrl = await generateQrDataUrl(payload.profileUrl, '#091229')
  const qrImg = await loadImage(qrDataUrl)
  if (qrImg) {
    ctx.drawImage(qrImg, 730, 845, 140, 140)
  }

  ctx.fillStyle = '#64748B'
  ctx.font = 'bold 16px monospace'
  ctx.fillText(`VERIFY CODE: ${payload.verificationCode}`, 800, 1018)

  return canvas.toDataURL('image/png')
}
