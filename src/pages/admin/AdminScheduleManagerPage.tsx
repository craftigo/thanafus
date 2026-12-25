import React, { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Pencil,
  Plus,
  Search,
  RotateCcw,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { Modal } from '@/components/ui/Modal'
import { ScheduleWizard } from './ScheduleWizard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import {
  UNIT_MINUTES,
  dateLabelOf,
  defaultContestantsFor,
  minutesOf,
  detectProgramConflicts,
  contestantsFor,
  defaultVenueFor,
  hasEntries,
  gatewayDay,
  minutesPerContestantOf,
  normaliseSettings,
  programMinutes,
  stageLoad,
  stageTimes,
  timesForPrograms,
  venueOptions,
  DEFAULT_MINUTES_PER_CONTESTANT,
  type ScheduleSettings,
  type UnscheduledProgram,
  type VenueSetting,
} from '@/lib/scheduleEngine'
import { downloadCsv, columnIndex, parseCsv } from '@/lib/csv'
import {
  GATEWAY_SHEET_COLORS,
  buildScheduleSheetPdf,
  downloadSheet,
  type SheetRow,
  type SheetStage,
} from '@/utils/scheduleSheetPdf'
import { contestantCounts, entriesByProgram, entryGroupsByProgram } from '@/utils/contestants'
import { programIdentity } from '@/data/mock/schedulePrograms'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { FestProgram, ProgramCategoryGroup, ProgramStatus, ProgramType } from '@/types'

const CATEGORY_GROUPS: ProgramCategoryGroup[] = ['Juniors', 'Seniors', 'General']
const PROGRAM_TYPES: ProgramType[] = ['Gateway', 'Individual', 'Group', 'Custom']

export const AdminScheduleManagerPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()

  const programs = useFestStore((s) => s.programs)
  const registrations = useFestStore((s) => s.registrations)
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const settings = useFestStore((s) => s.scheduleSettings)
  const setScheduleSettings = useFestStore((s) => s.setScheduleSettings)
  const autoSchedulePrograms = useFestStore((s) => s.autoSchedulePrograms)
  const copyGatewayPrograms = useFestStore((s) => s.copyGatewayPrograms)
  const tidyProgramList = useFestStore((s) => s.tidyProgramList)
  const moveProgram = useFestStore((s) => s.moveProgram)
  const updateProgram = useFestStore((s) => s.updateProgram)
  const deleteProgram = useFestStore((s) => s.deleteProgram)
  const addProgram = useFestStore((s) => s.addProgram)
  const setGatewayProgramStatus = useFestStore((s) => s.setGatewayProgramStatus)
  const restoreSeedPrograms = useFestStore((s) => s.restoreSeedPrograms)
  const applyCircularEventTimes = useFestStore((s) => s.applyCircularEventTimes)
  const applyCircularStages = useFestStore((s) => s.applyCircularStages)

  const [gateway, setGateway] = useState<string>(GATEWAYS[0])
  const [collegeFilter, setCollegeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProgramCategoryGroup>('all')
  const [search, setSearch] = useState('')

  const [addingOpen, setAddingOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCollege, setNewCollege] = useState('')
  const [newGroup, setNewGroup] = useState<ProgramCategoryGroup>('General')
  const [newType, setNewType] = useState<ProgramType>('Custom')
  const [newDuration, setNewDuration] = useState(1)
  const [newMinutesEach, setNewMinutesEach] = useState(DEFAULT_MINUTES_PER_CONTESTANT)
  // When set, the Add a program modal is editing this program instead.
  const [editingId, setEditingId] = useState<string | null>(null)

  const [publishOpen, setPublishOpen] = useState(false)
  const [lastRun, setLastRun] = useState<UnscheduledProgram[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [draft, setDraft] = useState<ScheduleSettings>(settings)
  const [importNote, setImportNote] = useState('')
  const [copyOpen, setCopyOpen] = useState(false)
  useEffect(() => {
    tidyProgramList()
    // The circular's event times go onto the saved programs, not just the screen.
    applyCircularEventTimes()
    // And the stage each item runs on, so a program opens with its stage already
    // set. The dropdown still changes it one program at a time.
    applyCircularStages()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openSettings = () => {
    setDraft({
      ...normaliseSettings(settings),
      gatewayDates: { ...settings.gatewayDates },
      venues: settings.venues.map((venue) => ({ ...venue })),
    })
    setSettingsOpen(true)
  }

  const setDraftDate = (each: string, isoDate: string) =>
    setDraft((current) => ({
      ...current,
      gatewayDates: {
        ...current.gatewayDates,
        [each]: { isoDate, dateLabel: isoDate ? dateLabelOf(isoDate) : 'Day' },
      },
    }))

  const setDraftDay = (gateway: string, patch: Partial<{ dayStart: string; dayEnd: string }>) =>
    setDraft((current) => ({
      ...current,
      gatewayDates: {
        ...current.gatewayDates,
        [gateway]: {
          ...(current.gatewayDates[gateway] ?? { dateLabel: 'Day', isoDate: '' }),
          ...patch,
        },
      },
    }))

  const setDraftVenue = (venueId: string, patch: Partial<VenueSetting>) =>
    setDraft((current) => ({
      ...current,
      venues: current.venues.map((venue) => (venue.id === venueId ? { ...venue, ...patch } : venue)),
    }))

  const addDraftVenue = () =>
    setDraft((current) => ({
      ...current,
      venues: [
        ...current.venues,
        { id: `venue-${Date.now()}`, name: 'New stage', gateways: [] },
      ],
    }))

  const removeDraftVenue = (venueId: string) =>
    setDraft((current) => ({
      ...current,
      venues: current.venues.filter((venue) => venue.id !== venueId),
    }))

  const saveSettings = () => {
    const kept = new Set(draft.venues.map((venue) => venue.id))
    for (const program of programs) {
      if (program.placement && !kept.has(program.placement.venueId)) {
        updateProgram(program.id, { placement: null, isLocked: false })
      }
    }
    setScheduleSettings(draft)
    setSettingsOpen(false)
  }

  const day = gatewayDay(settings, gateway)
  const gatewayVenues = useMemo(() => venueOptions(settings, gateway), [settings, gateway])
  const counts = useMemo(
    () => contestantCounts(programs, registrations, colleges),
    [programs, registrations, colleges],
  )
  const entries = useMemo(
    () => entriesByProgram(programs, registrations, colleges),
    [programs, registrations, colleges],
  )
  // The teams behind each program, kept apart: a group item's teams take the stage one
  // after another, so the clash check has to know which team is on when.
  const entryGroups = useMemo(
    () => entryGroupsByProgram(programs, registrations, colleges),
    [programs, registrations, colleges],
  )
  const gatewayPrograms = useMemo(
    () =>
      programs
        .filter((program) => program.gateway === gateway)
        .map((program) => ({
          ...program,
          registeredContestants: counts.get(program.id),
          registeredParticipants: entries.get(program.id) ?? program.registeredParticipants,
        })),
    [programs, gateway, counts, entries],
  )

  const venueName = (venueId: string) =>
    settings.venues.find((venue) => venue.id === venueId)?.name ?? venueId
  const personName = (id: string) =>
    participants.find((person) => person.id === id)?.fullName ?? id
  const conflicts = useMemo(
    () =>
      detectProgramConflicts(gatewayPrograms, settings, venueName, personName, (programId) =>
        entryGroups.get(programId),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gatewayPrograms, settings, entryGroups],
  )

  const collegeNames = useMemo(
    () => Array.from(new Set(gatewayPrograms.map((program) => program.collegeName))).sort(),
    [gatewayPrograms],
  )

  const matchesFilters = (program: FestProgram) => {
    if (collegeFilter !== 'all' && program.collegeName !== collegeFilter) return false
    if (categoryFilter !== 'all' && program.categoryGroup !== categoryFilter) return false
    const needle = search.trim().toLowerCase()
    if (needle) {
      const haystack = `${program.title} ${program.collegeName} ${program.type}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  }

  const placed = gatewayPrograms.filter((program) => program.placement !== null)
  const locked = gatewayPrograms.filter((program) => program.isLocked && program.placement !== null)
  const autoScheduled = placed.filter((program) => !program.isLocked)
  const clashCount = Array.from(conflicts.values())
    .flat()
    .filter((conflict) => conflict.severity === 'clash').length
  const published = gatewayPrograms.filter((program) => program.status === 'Published')
  const unplaced = gatewayPrograms.filter((program) => program.placement === null)

  const panel = light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
  const muted = light ? 'text-[#5B5B54]' : 'text-[#8E8E86]'
  const field = light
    ? 'rounded-lg border border-[#0D0D0D]/15 bg-white px-3 py-2 text-sm'
    : 'rounded-lg border border-[#38BDF8]/25 bg-[#131216] px-3 py-2 text-sm'

  /**
   * Put a program on a stage from its own dropdown: the stage and nothing else.
   * No time is set here, so the day's running order lays the times out; a time
   * the program already had (from the wizard or an import) is kept as it is.
   */
  const setProgramStage = (program: FestProgram, venueId: string) => {
    if (!venueId) {
      updateProgram(program.id, { placement: null, isLocked: false })
      return
    }
    const startTime = program.placement?.startTime
    moveProgram(program.id, startTime ? { venueId, startTime } : { venueId }, false)
  }

  /**
   * The minutes for this program, typed by hand where the circular gives no time.
   * For an individual program this is one contestant's minutes, so the length is
   * this times the contestants; a group or general item takes it as its own length.
   */
  const renderMinutesField = (program: FestProgram) => {
    const scales = !program.runsAtOnce && !(program.fixedMinutes && program.fixedMinutes > 0)
    return (
    <label className="inline-flex items-center gap-1.5">
      <span className={cn('text-[10px] font-semibold uppercase tracking-wide', muted)}>
        {scales ? 'Min each' : 'Minutes'}
      </span>
      <input
        type="number"
        min={1}
        inputMode="numeric"
        value={program.manualMinutes ?? ''}
        placeholder={String(scales ? minutesPerContestantOf(program) : programMinutes(program, settings))}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10)
          updateProgram(program.id, {
            manualMinutes: Number.isFinite(next) && next > 0 ? next : undefined,
          })
        }}
        aria-label={`Minutes for ${program.title}`}
        className={cn(field, 'w-16 py-1 text-[11px]')}
      />
    </label>
    )
  }

  /** How many take part, typed by hand; the gateway's full house is the placeholder. */
  const renderContestantsField = (program: FestProgram) => (
    <label className="inline-flex items-center gap-1.5">
      <span className={cn('text-[10px] font-semibold uppercase tracking-wide', muted)}>Contestants</span>
      <input
        type="number"
        min={1}
        inputMode="numeric"
        value={program.manualContestants ?? ''}
        placeholder={String(
          (program.registeredContestants ?? 0) > 0
            ? program.registeredContestants
            : defaultContestantsFor(program.gateway),
        )}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10)
          updateProgram(program.id, {
            manualContestants: Number.isFinite(next) && next > 0 ? next : undefined,
          })
        }}
        aria-label={`Contestants for ${program.title}`}
        className={cn(field, 'w-16 py-1 text-[11px]')}
      />
    </label>
  )

  /**
   * The plain Stage dropdown every program carries in the list. A program with no
   * stage of its own shows the stage the circular gives its item, so the default is
   * visible before the day is run; picking one writes it onto the program.
   */
  const renderStagePicker = (program: FestProgram) => {
    const fallback = program.placement
      ? null
      : defaultVenueFor(settings, program.gateway, program.eventId)
    return (
    <label className="inline-flex items-center gap-1.5">
      <span className={cn('text-[10px] font-semibold uppercase tracking-wide', muted)}>Stage</span>
      <select
        value={program.placement?.venueId ?? ''}
        onChange={(event) => setProgramStage(program, event.target.value)}
        aria-label={`Stage for ${program.title}`}
        className={cn(field, 'py-1 text-[11px]')}
      >
        <option value="">{fallback ? `Default · ${venueName(fallback)}` : 'Not set'}</option>
        {gatewayVenues.map((venue) => (
          <option key={venue.id} value={venue.id}>
            {venue.name}
          </option>
        ))}
      </select>
    </label>
    )
  }

  /** The day's programs as a CSV he can edit and bring back with Import. */
  const exportSchedule = () => {
    const times = timesForPrograms(
      gatewayPrograms.filter((program) => program.placement !== null),
      settings,
    )
    const rows: Array<Array<string | number>> = [
      ['Program', 'College', 'Category', 'Type', 'Minutes', 'Stage', 'Start', 'Locked', 'Status'],
      ...[...gatewayPrograms]
        .sort((a, b) => (times.get(a.id)?.start ?? '99:99').localeCompare(times.get(b.id)?.start ?? '99:99'))
        .map((program) => [
          program.title,
          program.collegeName,
          program.categoryGroup,
          program.type,
          program.durationMinutes ?? program.durationSlots * 30,
          program.placement ? venueName(program.placement.venueId) : '',
          times.get(program.id)?.start ?? '',
          program.isLocked ? 'yes' : 'no',
          program.status,
        ]),
    ]
    downloadCsv(`thanafus-${gatewayShort(gateway).replace(/\s+/g, '-').toLowerCase()}-schedule.csv`, rows)
  }

  /** The real logo as a flattened JPEG, so the printed sheet carries the artwork. */
  const sheetLogo = async (): Promise<string | undefined> => {
    try {
      const image = new Image()
      image.src = '/thanafus-logo.png'
      await image.decode()
      const scale = 3
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth * scale
      canvas.height = image.naturalHeight * scale
      const context = canvas.getContext('2d')
      if (!context) return undefined
      context.fillStyle = '#FFFFFF'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/jpeg', 0.95)
    } catch {
      return undefined
    }
  }

  /** "13:30" as "01:30 PM", the way the printed sheet shows a time. */
  const clock12 = (clock: string): string => {
    if (!clock) return ''
    const total = minutesOf(clock)
    const hour24 = Math.floor(total / 60) % 24
    const suffix = hour24 >= 12 ? 'PM' : 'AM'
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
    return `${String(hour12).padStart(2, '0')}:${String(total % 60).padStart(2, '0')} ${suffix}`
  }

  /**
   * The day's schedule as the printed sheet: four stage blocks in two columns, a time
   * chip and the program on every line, the lunch and prayer break in each stage, the
   * gateway's own colour, and the fest logo. One page per gateway day.
   */
  const exportSchedulePdf = async () => {
    const placedPrograms = gatewayPrograms.filter((program) => program.placement !== null)
    const times = timesForPrograms(placedPrograms, settings)
    const codeById = new Map(colleges.map((college) => [college.id, college.code ?? '']))
    const codeByName = new Map(colleges.map((college) => [college.shortName, college.code ?? '']))
    const letterOf = new Map(
      participants.map((person) => [person.id, (person.codeLetter || person.chestNumber || '').trim()]),
    )
    const rowOf = (program: FestProgram): SheetRow => {
      const time = times.get(program.id)
      const letters = program.registeredParticipants
        .map((id) => letterOf.get(id) ?? '')
        .filter(Boolean)
      return {
        start: clock12(time?.start ?? ''),
        end: clock12(time?.end ?? ''),
        title: program.title,
        group:
          program.categoryGroup === 'Juniors'
            ? 'Junior'
            : program.categoryGroup === 'Seniors'
              ? 'Senior'
              : 'General',
        collegeCode: codeById.get(program.collegeId ?? '') ?? codeByName.get(program.collegeName) ?? '',
        chestLetters: letters.join(', '),
      }
    }

    const lunchStart = minutesOf('12:30')
    const lunchEnd = minutesOf('13:30')
    const stages: SheetStage[] = gatewayVenues.map((venue) => {
      const onStage = placedPrograms
        .filter((program) => program.placement?.venueId === venue.id)
        .sort((a, b) =>
          (times.get(a.id)?.start ?? '99:99').localeCompare(times.get(b.id)?.start ?? '99:99'),
        )
      const ends = (program: FestProgram) => minutesOf(times.get(program.id)?.end ?? '00:00')
      const starts = (program: FestProgram) => minutesOf(times.get(program.id)?.start ?? '00:00')
      const morning = onStage.filter((program) => ends(program) <= lunchStart || starts(program) < lunchEnd)
      const afternoon = onStage.filter((program) => starts(program) >= lunchEnd)
      return {
        name: venue.name,
        note: `${onStage.length} program${onStage.length === 1 ? '' : 's'}`,
        morning: morning.map(rowOf),
        afternoon: afternoon.map(rowOf),
      }
    })

    const isoDate = day.isoDate
    const date = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date()
    const gatewayNumber = gatewayShort(gateway).replace(/\D/g, '')
    const accent = GATEWAY_SHEET_COLORS[gatewayShort(gateway)] ?? GATEWAY_SHEET_COLORS['Gateway 1']
    const blob = buildScheduleSheetPdf({
      gatewayTitle: `Gateway ${gatewayNumber.padStart(2, '0')}`,
      place: gateway.split('\u00b7')[1]?.trim() || gatewayShort(gateway),
      venue: gatewayShort(gateway),
      dateDay: String(date.getDate()).padStart(2, '0'),
      dateMonth: `${date.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()} ${date.getFullYear()}`,
      weekday: date.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase(),
      windowLabel: `${clock12(day.dayStart ?? settings.dayStart)} - ${clock12(day.dayEnd ?? settings.dayEnd)}`,
      accent,
      stages,
      programCount: gatewayPrograms.length,
      collegeCount: colleges.filter((college) => college.district === gateway).length,
      unplacedCount: gatewayPrograms.filter((program) => program.placement === null).length,
      logoJpeg: await sheetLogo(),
      printedOn: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    })
    downloadSheet(
      blob,
      `thanafus-${gatewayShort(gateway).replace(/\s+/g, '-').toLowerCase()}-${day.dateLabel.replace(/\s+/g, '-').toLowerCase()}.pdf`,
    )
  }

  /** Read a CSV of programs into this gateway's day. */
  const importSchedule = async (file: File) => {
    const rows = parseCsv(await file.text())
    if (rows.length === 0) {
      setImportNote('That file is empty.')
      return
    }
    const header = rows[0].map((cell) => cell.trim().toLowerCase())
    const at = (...names: string[]) => columnIndex(header, names)
    const titleCol = at('program', 'title', 'program name', 'item', 'name')
    if (titleCol === -1) {
      setImportNote(
        'No Program column found. The first row must name its columns, for example: Program, College, Category, Type, Minutes, Stage, Start.',
      )
      return
    }
    const collegeCol = at('college', 'college name')
    const categoryCol = at('category', 'group')
    const typeCol = at('type')
    const minutesCol = at('minutes', 'duration', 'mins', 'length')
    const stageCol = at('stage', 'venue', 'stage name')
    const startCol = at('start', 'start time', 'time')
    const lockedCol = at('locked', 'lock')

    const groups: ProgramCategoryGroup[] = ['Juniors', 'Seniors', 'General']
    const types: ProgramType[] = ['Gateway', 'Individual', 'Group', 'Custom']
    const read = (row: string[], index: number) => (index >= 0 ? (row[index] ?? '').trim() : '')

    let added = 0
    let placedCount = 0
    // Importing a file that is already on the board must not add a second copy.
    const existingKeys = new Set(
      gatewayPrograms.map(
        (program) =>
          `${program.title.trim().toLowerCase()}|${(program.collegeName ?? '').trim().toLowerCase()}`,
      ),
    )
    let skipped = 0
    rows.slice(1).forEach((row, index) => {
      const title = read(row, titleCol)
      if (!title) return
      const collegeName = read(row, collegeCol) || 'All colleges'
      const rowKey = `${title.trim().toLowerCase()}|${collegeName.trim().toLowerCase()}`
      if (existingKeys.has(rowKey)) {
        skipped += 1
        return
      }
      existingKeys.add(rowKey)
      const minutes = Math.max(5, Number(read(row, minutesCol)) || 30)
      const categoryCell = read(row, categoryCol)
      const categoryGroup =
        groups.find((each) => each.toLowerCase() === categoryCell.toLowerCase()) ?? 'General'
      const typeCell = read(row, typeCol)
      const type = types.find((each) => each.toLowerCase() === typeCell.toLowerCase()) ?? 'Individual'
      const stageCell = read(row, stageCol)
      const venue = gatewayVenues.find(
        (each) => each.name.toLowerCase() === stageCell.toLowerCase(),
      )
      const start = read(row, startCol)
      const placed = Boolean(venue && /^\d{1,2}:\d{2}$/.test(start))
      addProgram({
        id: `prog-import-${Date.now()}-${index}`,
        title,
        gateway,
        categoryGroup,
        type,
        collegeName,
        registeredParticipants: [],
        durationMinutes: minutes,
        durationSlots: Math.max(1, Math.ceil(minutes / UNIT_MINUTES)),
        placement: placed && venue ? { venueId: venue.id, startTime: start } : null,
        pinnedSlot: null,
        isLocked: placed && read(row, lockedCol).toLowerCase() !== 'no',
        sequence: index + 1,
        status: 'Draft' as ProgramStatus,
      })
      added += 1
      if (placed) placedCount += 1
    })
    setImportNote(
      added === 0
        ? skipped > 0
          ? `Nothing imported: all ${skipped} row${skipped === 1 ? '' : 's'} are already on ${gatewayShort(gateway)}.`
          : 'No rows with a program name were found.'
        : `${added} program${added === 1 ? '' : 's'} imported into ${gatewayShort(gateway)}: ${placedCount} placed on a stage and locked, ${added - placedCount} in the queue.${
            skipped > 0 ? ` ${skipped} row${skipped === 1 ? '' : 's'} skipped as already on the board.` : ''
          } A stage name that does not belong to this gateway leaves its row in the queue.`,
    )
  }

  const runAutoSchedule = () => {
    const result = autoSchedulePrograms(gateway)
    setLastRun(result.unscheduled)
  }

  const openAdd = () => {
    setEditingId(null)
    setNewTitle('')
    setNewCollege(collegeNames[0] ?? '')
    setNewGroup('General')
    setNewType('Custom')
    setNewDuration(1)
    setNewMinutesEach(DEFAULT_MINUTES_PER_CONTESTANT)
    setAddingOpen(true)
  }

  const openEdit = (program: FestProgram) => {
    setEditingId(program.id)
    setNewTitle(program.title)
    setNewCollege(program.collegeName)
    setNewGroup(program.categoryGroup)
    setNewType(program.type)
    setNewDuration(program.durationSlots || 1)
    setNewMinutesEach(minutesPerContestantOf(program))
    setAddingOpen(true)
  }

  const closeEditor = () => {
    setAddingOpen(false)
    setEditingId(null)
  }

  const saveNewProgram = () => {
    const title = newTitle.trim()
    if (!title) return
    if (editingId) {
      updateProgram(editingId, {
        title,
        collegeName: newCollege.trim() || 'All colleges',
        categoryGroup: newGroup,
        type: newType,
        durationSlots: newDuration,
        durationMinutes: newDuration * UNIT_MINUTES,
        minutesPerContestant: Math.max(1, newMinutesEach || DEFAULT_MINUTES_PER_CONTESTANT),
      })
      closeEditor()
      return
    }
    addProgram({
      id: `prog-custom-${Date.now()}`,
      title,
      gateway,
      categoryGroup: newGroup,
      type: newType,
      collegeName: newCollege.trim() || 'All colleges',
      registeredParticipants: [],
      durationSlots: newDuration,
      durationMinutes: newDuration * UNIT_MINUTES,
      minutesPerContestant: Math.max(1, newMinutesEach || DEFAULT_MINUTES_PER_CONTESTANT),
      placement: null,
      pinnedSlot: null,
      isLocked: false,
      status: 'Draft',
    })
    setAddingOpen(false)
  }

  const renderCard = (
    program: FestProgram,
    time?: { start: string; end: string; position: number },
  ) => {
    const programConflicts = conflicts.get(program.id) ?? []
    const clash = programConflicts.find((conflict) => conflict.severity === 'clash')
    const warning = programConflicts.find((conflict) => conflict.severity === 'warning')
    return (
      <div
        key={program.id}
        className={cn(
          'rounded-xl border p-3 space-y-1.5',
          light ? 'bg-[#FBFAF6] border-[#0D0D0D]/12' : 'bg-[#131216] border-[#38BDF8]/15',
          clash && 'border-[#FF4D2E]/60',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {time && (
              <p className={cn('text-[10px] font-mono uppercase tracking-wide', muted)}>
                #{time.position} · {time.start}–{time.end}
              </p>
            )}
            <p className="text-sm font-semibold leading-snug">{program.title}</p>
          </div>
          {program.status === 'Published' ? (
            <StatusBadge label="Published" variant="green" />
          ) : (
            <StatusBadge label="Draft" variant="muted" />
          )}
        </div>
        <p className={cn('text-[11px]', muted)}>
          {program.collegeName} · {program.categoryGroup} · {program.type}
        </p>
        <div
          className={cn(
            'inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-2 py-1 text-[10px] font-semibold',
            light ? 'border-[#0D0D0D]/12 bg-[#F2F1EA]' : 'border-white/10 bg-white/[0.03]',
          )}
        >
          <span>{programMinutes(program, settings)} min</span>
          <span className="opacity-40">·</span>
          <span>
            {contestantsFor(program, settings)} contestant
            {contestantsFor(program, settings) === 1 ? '' : 's'}
          </span>
          <span className="opacity-40">·</span>
          <span className={muted}>{minutesPerContestantOf(program)} min each</span>
        </div>
        {!hasEntries(program) && (
          <p className="text-[10px] opacity-60">Entries have not come in yet.</p>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {program.type === 'Custom' && <StatusBadge label="Custom" variant="gold" />}
          {program.isLocked && <StatusBadge label="Locked" variant="gold" />}
          {clash && (
            <span
              className="inline-flex items-center gap-1 rounded-md border border-[#FF4D2E] bg-[#FF4D2E]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF4D2E]"
              title={programConflicts.map((conflict) => conflict.message).join(' · ')}
            >
              <AlertTriangle className="h-3 w-3" /> Clash
            </span>
          )}
          {!clash && warning && (
            <span
              className="inline-flex items-center gap-1 rounded-md border border-[#F4A629] bg-[#F4A629]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#F4A629]"
              title={programConflicts.map((conflict) => conflict.message).join(' · ')}
            >
              <AlertTriangle className="h-3 w-3" /> Check
            </span>
          )}
          {program.registeredParticipants.length > 0 && (
            <span className={cn('inline-flex items-center gap-1 text-[10px]', muted)}>
              <Users className="h-3 w-3" /> {program.registeredParticipants.length}
            </span>
          )}
        </div>
        {clash && (
          <p className="rounded-lg border border-[#FF4D2E]/50 bg-[#FF4D2E]/10 px-2 py-1 text-[11px] font-semibold text-[#FF4D2E]">
            {clash.message}
          </p>
        )}
        {!clash && warning && <p className="text-[11px] text-[#F4A629]">{warning.message}</p>}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => openEdit(program)}
            className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[11px] font-semibold cursor-pointer hover:border-current/50"
            aria-label={`Edit ${program.title}`}
          >
            <Pencil className="h-3 w-3" /> Edit
          </button>
          {renderStagePicker(program)}
          {renderMinutesField(program)}
          {renderContestantsField(program)}
          <button
            type="button"
            onClick={() => deleteProgram(program.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#FF4D2E]/40 px-2 py-1 text-[11px] text-[#FF4D2E] cursor-pointer hover:border-[#FF4D2E]"
            aria-label={`Delete ${program.title}`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={cn('text-xs uppercase tracking-[0.25em]', light ? 'text-[#0D0D0D]/50' : 'text-[#38BDF8]')}>
            Gateway Scheduling
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">Schedule Manager</h1>
          <p className={cn('mt-1 text-sm', muted)}>
            Place the first-run items, auto-fill the rest of the day, then publish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Manual scheduling
          </button>
          <button
            type="button"
            onClick={openSettings}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
              light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
            )}
          >
            <Settings className="h-4 w-4" /> Settings
          </button>
          <button
            type="button"
            onClick={runAutoSchedule}
            className="inline-flex items-center gap-2 rounded-full bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#111015] cursor-pointer"
          >
            <CalendarClock className="h-4 w-4" /> Auto-Schedule Day
          </button>
          <button
            type="button"
            onClick={() => setGatewayProgramStatus(gateway, 'Draft')}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
              light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
            )}
          >
            <Clock className="h-4 w-4" /> Save Draft
          </button>
          <button
            type="button"
            onClick={() => setPublishOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" /> Publish Schedule
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {GATEWAYS.map((each) => {
          const meta = gatewayDay(settings, each)
          const count = programs.filter((program) => program.gateway === each).length
          const active = each === gateway
          return (
            <button
              key={each}
              type="button"
              onClick={() => {
                setGateway(each)
                setCollegeFilter('all')
                setLastRun([])
              }}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-semibold cursor-pointer',
                active
                  ? 'bg-[#38BDF8] text-[#111015]'
                  : light
                    ? 'border border-[#0D0D0D]/15 text-[#0D0D0D]/70'
                    : 'border border-[#38BDF8]/25 text-[#8E8E86]',
              )}
            >
              {gatewayShort(each)} · {meta.dateLabel} ({count})
            </button>
          )
        })}
      </div>

      <div className={cn('grid grid-cols-2 gap-3 rounded-2xl border p-4 sm:grid-cols-3 lg:grid-cols-6', panel)}>
        {[
          { label: 'Total', value: gatewayPrograms.length },
          { label: 'Locked', value: locked.length },
          { label: 'Auto-scheduled', value: autoScheduled.length },
          { label: 'Conflicts', value: clashCount },
          { label: 'Draft', value: gatewayPrograms.length - published.length },
          { label: 'Published', value: published.length },
        ].map((item) => (
          <div key={item.label}>
            <p className={cn('text-[10px] uppercase tracking-[0.18em]', muted)}>{item.label}</p>
            <p
              className={cn(
                'font-heading text-2xl font-bold',
                item.label === 'Conflicts' && item.value > 0 && 'text-[#FF4D2E]',
              )}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={collegeFilter}
          onChange={(event) => setCollegeFilter(event.target.value)}
          aria-label="Filter by college"
          className={field}
        >
          <option value="all">All colleges ({collegeNames.length})</option>
          {collegeNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value as 'all' | ProgramCategoryGroup)}
          aria-label="Filter by category"
          className={field}
        >
          <option value="all">All categories</option>
          {CATEGORY_GROUPS.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
        <div className="relative min-w-[180px] flex-1">
          <Search className={cn('absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2', muted)} />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search program or college"
            className={cn(field, 'w-full pl-9')}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            const count = applyCircularStages(gateway)
            setImportNote(
              count > 0
                ? `${count} program${count === 1 ? '' : 's'} on ${gatewayShort(gateway)} took the stage the circular gives its item.`
                : `Nothing to change on ${gatewayShort(gateway)}: each program has its stage already, or its stage is not one of this day's venues.`,
            )
          }}
          aria-label={`Give the programs on ${gatewayShort(gateway)} the stage the circular gives them`}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <RotateCcw className="h-4 w-4" /> Circular stages
        </button>
        <button
          type="button"
          onClick={exportSchedule}
          aria-label={`Export ${gatewayShort(gateway)} programs`}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <ArrowRight className="h-4 w-4 rotate-90" /> Export
        </button>
        <button
          type="button"
          onClick={exportSchedulePdf}
          aria-label={`Export ${gatewayShort(gateway)} schedule as PDF`}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <FileText className="h-4 w-4" /> Export PDF
        </button>
        <label
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <Upload className="h-4 w-4" /> Import
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importSchedule(file)
              event.target.value = ''
            }}
          />
        </label>
        <button
          type="button"
          onClick={openAdd}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <Plus className="h-4 w-4" /> Add program
        </button>
        <button
          type="button"
          onClick={() => setCopyOpen(true)}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <ArrowRight className="h-4 w-4" /> Copy day to
        </button>
      </div>

      {importNote && (
        <p
          className={cn(
            'rounded-2xl border p-3 text-xs',
            light ? 'border-[#0D0D0D]/15' : 'border-[#38BDF8]/25',
          )}
        >
          {importNote}
        </p>
      )}

      {gatewayPrograms.length === 0 && (
        <div className={cn('rounded-2xl border p-4 space-y-2', panel)}>
          <h2 className="font-heading text-base font-bold">No programs on this day</h2>
          <p className={cn('text-xs', muted)}>
            This browser has no programs for {gatewayShort(gateway)}. Restore the standard list
            (28 for Gateway 1, 14 for Gateway 2, 12 for Gateway 3) or bring your own file in with
            Import. Placements are not part of the restore; Auto-Schedule Day rebuilds them.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const count = restoreSeedPrograms()
                setImportNote(
                  count > 0
                    ? `${count} programs restored. Press Auto-Schedule Day to place them.`
                    : 'The standard program list is already there.',
                )
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" /> Restore the standard list
            </button>
          </div>
        </div>
      )}

      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}
      >
        {gatewayVenues.map((venue) => {
          const onStage = gatewayPrograms.filter(
            (program) => program.placement?.venueId === venue.id && matchesFilters(program),
          )
          const times = stageTimes(onStage, settings)
          const cards = [...onStage].sort(
            (a, b) => (times.get(a.id)?.position ?? 0) - (times.get(b.id)?.position ?? 0),
          )
          const load = stageLoad(cards, settings)
          const opens = times.get(cards[0]?.id ?? '')?.start
          const lastEnd = cards
            .map((program) => times.get(program.id)?.end ?? '')
            .sort()
            .pop()
          return (
            <div key={venue.id} className={cn('rounded-2xl border p-4 space-y-3', panel)}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-heading text-base font-bold">{venue.name}</h2>
                <span className={cn('text-[10px] font-mono', muted)}>
                  {cards.length} · {Math.floor(load / 60)}h{String(load % 60).padStart(2, '0')}
                </span>
              </div>
              <p className={cn('text-[10px] uppercase tracking-wide', muted)}>
                {cards.length === 0 ? 'Free all day' : `${opens} – ${lastEnd}`}
              </p>
              {cards.length === 0 ? (
                <p className={cn('text-[11px]', muted)}>Nothing on this stage yet</p>
              ) : (
                cards.map((program) => renderCard(program, times.get(program.id)))
              )}
            </div>
          )
        })}
      </div>

      <div className={cn('rounded-2xl border p-4 space-y-3', panel)}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold">Unscheduled / clash queue</h2>
          <div className="flex items-center gap-2">
            <span className={cn('text-[11px]', muted)}>{unplaced.length} not placed</span>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/40 px-2.5 py-1 text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add program
            </button>
          </div>
        </div>
        {unplaced.length === 0 && lastRun.length === 0 ? (
          <p className={cn('text-xs', muted)}>Every program in this gateway has a stage and a time.</p>
        ) : (
          <div className="space-y-2">
            {unplaced.map((program) => {
              const noEntries = !hasEntries(program)
              const reason = noEntries
                ? 'No entries yet, so it has no length to place.'
                : (lastRun.find((entry) => entry.programId === program.id)?.reason ??
                  'Not placed yet: give it a stage and a time, or run Auto-Schedule Day')
              return (
                <div
                  key={program.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F4A629]/40 bg-[#F4A629]/10 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{program.title}</p>
                    <p className={cn('text-[11px]', muted)}>
                      {program.collegeName} · {program.categoryGroup} · {program.type}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#F4A629]">{reason}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {renderStagePicker(program)}
                    {renderMinutesField(program)}
                    {renderContestantsField(program)}
                    <button
                      type="button"
                      onClick={() => openEdit(program)}
                      className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[11px] font-semibold cursor-pointer hover:border-current/50"
                      aria-label={`Edit ${program.title}`}
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProgram(program.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FF4D2E]/40 px-2 py-1 text-[11px] font-semibold text-[#FF4D2E] cursor-pointer hover:border-[#FF4D2E]"
                      aria-label={`Delete ${program.title}`}
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </div>
              )
            })}
            {unplaced.length === 0 &&
              lastRun.map((entry) => (
                <div key={entry.programId} className="rounded-xl border border-[#F4A629]/30 p-3">
                  <p className="text-sm font-semibold">{entry.title}</p>
                  <p className="text-[11px] text-[#F4A629]">{entry.reason}</p>
                </div>
              ))}
          </div>
        )}
      </div>

      <Modal
        open={addingOpen}
        onClose={closeEditor}
        title={editingId ? 'Edit program' : 'Add a program'}
        subtitle={`${gatewayShort(gateway)} · ${day.dateLabel}`}
        light={light}
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveNewProgram}
              className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#111015] cursor-pointer"
            >
              {editingId ? 'Save changes' : 'Add program'}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-title">
              Title
            </label>
            <input
              id="program-title"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="e.g. Qiraath (Junior) final round"
              className={cn(field, 'w-full')}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-college">
              College
            </label>
            <input
              id="program-college"
              value={newCollege}
              onChange={(event) => setNewCollege(event.target.value)}
              placeholder="College name"
              className={cn(field, 'w-full')}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-group">
                Category
              </label>
              <select
                id="program-group"
                value={newGroup}
                onChange={(event) => setNewGroup(event.target.value as ProgramCategoryGroup)}
                className={cn(field, 'w-full')}
              >
                {CATEGORY_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-type">
                Type
              </label>
              <select
                id="program-type"
                value={newType}
                onChange={(event) => setNewType(event.target.value as ProgramType)}
                className={cn(field, 'w-full')}
              >
                {PROGRAM_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-duration">
                Slots
              </label>
              <select
                id="program-duration"
                value={newDuration}
                onChange={(event) => setNewDuration(Number(event.target.value))}
                className={cn(field, 'w-full')}
              >
                {[1, 2, 3].map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-minutes-each">
                Minutes per contestant
              </label>
              <input
                id="program-minutes-each"
                type="number"
                min={1}
                value={newMinutesEach}
                onChange={(event) => setNewMinutesEach(Number(event.target.value))}
                className={cn(field, 'w-full')}
              />
              <p className={cn('text-[10px]', muted)}>
                Length is this times the contestants entered.
              </p>
            </div>
          </div>
        </div>
      </Modal>

      {wizardOpen && (
        <ScheduleWizard
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          light={light}
          initialGateway={gateway}
        />
      )}

      <Modal
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        title={`Copy ${gatewayShort(gateway)} items to another day`}
        subtitle="Only the items missing on the other day are added; nothing is duplicated and nothing is scheduled."
        light={light}
      >
        <div className="space-y-3">
          {GATEWAYS.filter((each) => each !== gateway).map((each) => {
            const target = programs.filter((program) => program.gateway === each)
            const have = new Set(target.map(programIdentity))
            const missing = gatewayPrograms.filter((program) => !have.has(programIdentity(program))).length
            const collegesHere = colleges.filter((college) => (college.district ?? '') === each).length
            return (
              <div key={each} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 p-3">
                <div>
                  <p className="text-sm font-semibold">{gatewayShort(each)}</p>
                  <p className="text-[11px] opacity-65">
                    {target.length} programs · {collegesHere} colleges · {missing} to add
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const added = copyGatewayPrograms(gateway, each)
                    setCopyOpen(false)
                    if (added > 0) setImportNote(`${added} items copied to ${gatewayShort(each)}. Place them with Auto-Schedule Day.`)
                  }}
                  disabled={missing === 0}
                  className="rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-bold text-[#111015] cursor-pointer disabled:opacity-40"
                >
                  {missing === 0 ? 'Already complete' : `Add ${missing}`}
                </button>
              </div>
            )
          })}
        </div>
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Schedule settings"
        subtitle="Each gateway day's date and window, and the stages the timetable can use"
        light={light}
        maxWidth="max-w-3xl"
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveSettings}
              className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#111015] cursor-pointer"
            >
              Save settings
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide">Gateway days</p>
            <p className={cn('text-[11px]', muted)}>
              Each day has its own date and window. A program's length is its minutes per
              contestant (set on Events &amp; Items) times its contestants, and those contestants
              are the entries colleges send in. A program with no entries has no length yet.
            </p>
            {GATEWAYS.map((each) => (
              <div key={each} className="flex flex-wrap items-center gap-2">
                <span className="w-20 text-sm font-semibold">{gatewayShort(each)}</span>
                <input
                  type="date"
                  value={draft.gatewayDates[each]?.isoDate ?? ''}
                  onChange={(event) => setDraftDate(each, event.target.value)}
                  aria-label={`${gatewayShort(each)} date`}
                  className={field}
                />
                <span className={cn('w-14 text-[11px]', muted)}>
                  {draft.gatewayDates[each]?.dateLabel ?? 'Day'}
                </span>
                <input
                  type="time"
                  value={draft.gatewayDates[each]?.dayStart ?? draft.dayStart}
                  onChange={(event) => setDraftDay(each, { dayStart: event.target.value })}
                  aria-label={`${gatewayShort(each)} starts at`}
                  className={field}
                />
                <span className={cn('text-xs', muted)}>to</span>
                <input
                  type="time"
                  value={draft.gatewayDates[each]?.dayEnd ?? draft.dayEnd}
                  onChange={(event) => setDraftDay(each, { dayEnd: event.target.value })}
                  aria-label={`${gatewayShort(each)} ends at`}
                  className={field}
                />
                <span
                  className={cn(
                    'rounded-lg border border-current/15 px-2 py-1 text-[11px] font-semibold',
                    muted,
                  )}
                  title="Colleges whose gateway is this day. Set on each college in Colleges."
                >
                  {colleges.filter((college) => (college.district ?? '') === each).length} colleges
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide">Venues &amp; stages</p>
              <button
                type="button"
                onClick={addDraftVenue}
                className="inline-flex items-center gap-1 rounded-lg border border-current/25 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add venue
              </button>
            </div>
            {draft.venues.map((venue) => (
              <div key={venue.id} className="flex flex-wrap items-center gap-2">
                <input
                  value={venue.name}
                  onChange={(event) => setDraftVenue(venue.id, { name: event.target.value })}
                  aria-label={`Venue name ${venue.id}`}
                  className={cn(field, 'min-w-[180px] flex-1')}
                />
                <select
                  value={venue.gateways[0] ?? 'all'}
                  onChange={(event) =>
                    setDraftVenue(venue.id, {
                      gateways: event.target.value === 'all' ? [] : [event.target.value],
                    })
                  }
                  aria-label={`Venue gateway ${venue.id}`}
                  className={field}
                >
                  <option value="all">Shared by all gateways</option>
                  {GATEWAYS.map((each) => (
                    <option key={each} value={each}>
                      {gatewayShort(each)}
                    </option>
                  ))}
                </select>
                <span className={cn('text-[11px]', muted)}>
                  {programs.filter((program) => program.placement?.venueId === venue.id).length} placed
                </span>
                <button
                  type="button"
                  onClick={() => removeDraftVenue(venue.id)}
                  aria-label={`Remove ${venue.name}`}
                  className="rounded-lg border border-[#FF4D2E]/40 p-1.5 text-[#FF4D2E] cursor-pointer hover:border-[#FF4D2E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={`Publish ${gatewayShort(gateway)} schedule?`}
        subtitle={`${day.dateLabel} · ${placed.length} placed programs`}
        light={light}
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPublishOpen(false)}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setGatewayProgramStatus(gateway, 'Published')
                setPublishOpen(false)
              }}
              className="rounded-lg bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
            >
              Publish {placed.length} programs
            </button>
          </div>
        }
      >
        <div className="space-y-2 text-sm">
          <p>
            {placed.length} programs go live on the public schedule page. {unplaced.length} unplaced
            program{unplaced.length === 1 ? '' : 's'} stay off it.
          </p>
          {clashCount > 0 && (
            <p className="text-[#FF4D2E]">
              {clashCount} clash{clashCount === 1 ? '' : 'es'} are still on the board. You can publish
              anyway, or fix them first.
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}
