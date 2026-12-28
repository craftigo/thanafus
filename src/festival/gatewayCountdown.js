// The timetable is in IST, independent of the visitor's local time zone.
export function gatewayOpening(date, startMinute) {
  const midnight = Date.parse(date + 'T00:00:00+05:30')
  if (!Number.isFinite(midnight) || !Number.isInteger(startMinute) || startMinute < 0 || startMinute >= 1440) return null
  return midnight + startMinute * 60000
}

export function gatewayCountdown(now, opening) {
  if (opening == null || now >= opening) return { phase: 'finished' }
  const left = opening - now
  const seconds = Math.ceil(left / 1000)
  const parts = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
  return { phase: 'countdown', parts, delay: left % 1000 || 1000 }
}

export function mountGatewayCountdown(radio) {
  const display = radio.querySelector('.radioDisplay')
  const digits = [...display.querySelectorAll('b')]
  const date = radio.querySelector('time')
  const units = ['days', 'hours', 'minutes', 'seconds']
  let start, timer

  function update() {
    clearTimeout(timer)
    if (document.hidden) return
    const state = gatewayCountdown(Date.now(), start)
    if (state.phase === 'finished') {
      radio.hidden = true
      return
    }

    radio.hidden = false
    const remaining = state.parts.map((n, i) => n + ' ' + units[i]).join(', ')
    display.setAttribute('aria-label', 'Starts in ' + remaining)
    digits.forEach((digit, i) => {
      const value = String(state.parts[i]).padStart(2, '0')
      if (value === digit.textContent) return
      if (digit.textContent) digit.classList.toggle('ticked')
      digit.textContent = value
    })
    timer = setTimeout(update, state.delay)
  }

  // Read the current clock again after a suspended tab or a restored page.
  document.addEventListener('visibilitychange', update)
  window.addEventListener('pageshow', update)
  return (isoDate, startMinute) => {
    const updated = gatewayOpening(isoDate, startMinute)
    if (updated === start) return
    start = updated
    if (start != null) {
      const opening = new Date(start)
      const local = { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric' }
      date.dateTime = opening.toISOString()
      date.textContent = opening.toLocaleDateString('en-GB', { ...local, month: 'short' })
      date.title = opening.toLocaleString('en-GB', {
        ...local, month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
      }) + ' IST'
    }
    update()
  }
}
