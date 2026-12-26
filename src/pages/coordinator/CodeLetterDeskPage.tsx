import React, { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, QrCode, Search } from 'lucide-react'
import { supabase } from '@/utils/supabase'
import { useCoordinatorSession } from '@/store/coordinatorSession'
import { cn } from '@/utils/cn'

/**
 * The code-letter desk for one gateway.
 *
 * A coordinator signs in with an email and a password and lands here: the students of
 * their own gateway, grouped by college, with the letter each one currently carries.
 * They can set or change that letter and nothing else - the page has no other control,
 * and every other route in the app refuses this account.
 *
 * The letter is saved by one database function that writes it to the student record,
 * to every entry that student is in, and to the score rows of those entries, so the
 * judge sheet and the student can never disagree.
 */

interface DeskStudent {
  id: string
  fullName: string
  chestNumber: string
  hfzCode: string
  codeLetter: string
  collegeId: string
}

interface DeskCollege {
  id: string
  name: string
  shortName: string
  code: string
}

interface DeskSnapshot {
  gateway: string
  colleges: DeskCollege[]
  participants: DeskStudent[]
}

interface DeskProps {
  /**
   * 'own' - the separate code-letter account: the database pins it to its gateway.
   * 'staff' - the Coordinator panel in the dashboard: the desk asks which gateway.
   */
  mode?: 'own' | 'staff'
}

const GATEWAYS = ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode'] as const

export const CodeLetterDeskPage: React.FC<DeskProps> = ({ mode = 'own' }) => {
  const session = useCoordinatorSession((s) => s.session)
  const [toast, setToast] = useState<string | null>(null)
  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 6000)
  }

  const [snapshot, setSnapshot] = useState<DeskSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [saved, setSaved] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')
  const [openCollege, setOpenCollege] = useState<string | null>(null)
  const [gateway, setGateway] = useState<string>(GATEWAYS[0])

  useEffect(() => {
    let live = true
    const load = async () => {
      if (!supabase) {
        setError('The festival service is not configured.')
        setLoading(false)
        return
      }
      const { data, error: rpcError } = await supabase.rpc('code_letter_snapshot', {
        p_gateway: mode === 'staff' ? gateway : null,
      })
      if (!live) return
      if (rpcError || !data) {
        setError(rpcError?.message || 'Could not load the students of your gateway.')
        setLoading(false)
        return
      }
      const next = data as DeskSnapshot
      setSnapshot(next)
      setLoading(false)
      setOpenCollege((current) => current ?? next.colleges[0]?.id ?? null)
    }
    void load()
    return () => {
      live = false
    }
  }, [gateway, mode])

  const byCollege = useMemo(() => {
    if (!snapshot) return []
    const q = query.trim().toLowerCase()
    return snapshot.colleges
      .map((college) => {
        const students = snapshot.participants.filter((person) => {
          if (person.collegeId !== college.id) return false
          if (!q) return true
          return (
            (person.fullName || '').toLowerCase().includes(q) ||
            (person.chestNumber || '').toLowerCase().includes(q) ||
            (person.hfzCode || '').toLowerCase().includes(q) ||
            (person.codeLetter || '').toLowerCase().includes(q)
          )
        })
        return { college, students }
      })
      .filter((group) => group.students.length > 0)
  }, [snapshot, query])

  const total = snapshot?.participants.length ?? 0
  const withLetter = snapshot?.participants.filter((person) => (person.codeLetter || '').trim()).length ?? 0

  const letterFor = (person: DeskStudent) =>
    drafts[person.id] ?? saved[person.id] ?? person.codeLetter ?? ''

  const save = async (person: DeskStudent) => {
    if (!supabase || saving) return
    const letter = (drafts[person.id] ?? person.codeLetter ?? '').trim().toUpperCase()
    setSaving(person.id)
    try {
      const { data, error: rpcError } = await supabase.rpc('set_student_code_letter', {
        p_participant_id: person.id,
        p_code_letter: letter,
        p_gateway: mode === 'staff' ? gateway : null,
      })
      if (rpcError) {
        showToast(`Not saved: ${rpcError.message}`)
        return
      }
      const result = data as { entries?: number; scores?: number } | null
      setSaved((current) => ({ ...current, [person.id]: letter }))
      setDrafts((current) => {
        const next = { ...current }
        delete next[person.id]
        return next
      })
      setSnapshot((current) =>
        current
          ? {
              ...current,
              participants: current.participants.map((each) =>
                each.id === person.id ? { ...each, codeLetter: letter } : each
              ),
            }
          : current
      )
      showToast(
        letter
          ? `${person.fullName || person.chestNumber}: letter ${letter} saved to the student, ${result?.entries ?? 0} entr${(result?.entries ?? 0) === 1 ? 'y' : 'ies'} and ${result?.scores ?? 0} score row${(result?.scores ?? 0) === 1 ? '' : 's'}`
          : `${person.fullName || person.chestNumber}: letter cleared`
      )
    } finally {
      setSaving(null)
    }
  }

  if (loading) {
    return (
      <div className="p-10 text-sm opacity-70 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading your gateway…
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-10">
        <h1 className="font-heading text-2xl font-bold">Code Letters</h1>
        <p className="mt-3 text-sm opacity-80">{error}</p>
        <p className="mt-2 text-xs opacity-60">
          If this says you are not a coordinator, the account needs the coordinator table from the database
          setup. Ask the festival admin to run it.
        </p>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Code Letters</h1>
          <p className="text-xs opacity-70 mt-1">
            {snapshot?.gateway || session?.gateway} · {session?.name || 'Coordinator'}
          </p>
        </div>
        {mode === 'staff' && (
          <select
            value={gateway}
            onChange={(event) => {
              setGateway(event.target.value)
              setSnapshot(null)
              setLoading(true)
              setError(null)
            }}
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs font-semibold"
          >
            {GATEWAYS.map((each) => (
              <option key={each} value={each} className="text-black">
                {each}
              </option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10">
            {total} student{total === 1 ? '' : 's'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10">
            {withLetter} with a letter
          </span>
        </div>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 max-w-md">
        <Search className="w-4 h-4 opacity-60" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a name, chest number or letter…"
          className="bg-transparent outline-none text-sm w-full placeholder:opacity-50"
        />
      </label>

      {byCollege.length === 0 && (
        <p className="text-sm opacity-70">No students match that search.</p>
      )}

      {byCollege.map(({ college, students }) => {
        const open = openCollege === college.id || Boolean(query.trim())
        return (
          <section
            key={college.id}
            className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenCollege(open && !query.trim() ? null : college.id)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.03]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <QrCode className="w-4 h-4 opacity-70 shrink-0" />
                <span className="font-semibold text-sm truncate">{college.shortName || college.name}</span>
                <span className="text-[11px] opacity-50 truncate">{college.code}</span>
              </span>
              <span className="text-[11px] opacity-70 shrink-0">
                {students.length} student{students.length === 1 ? '' : 's'}
              </span>
            </button>

            {open && (
              <div className="overflow-x-auto border-t border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-[10px] uppercase tracking-wider opacity-70">
                    <tr>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Chest number</th>
                      <th className="px-4 py-2.5">HFZ code</th>
                      <th className="px-4 py-2.5">Code letter</th>
                      <th className="px-4 py-2.5 text-right">Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {students.map((person) => {
                      const value = letterFor(person)
                      const dirty = (drafts[person.id] ?? person.codeLetter ?? '') !== (person.codeLetter ?? '')
                      return (
                        <tr key={person.id} className="hover:bg-white/[0.03]">
                          <td className="px-4 py-2.5 font-semibold">{person.fullName || '—'}</td>
                          <td className="px-4 py-2.5 font-mono opacity-80">{person.chestNumber || '—'}</td>
                          <td className="px-4 py-2.5 font-mono text-[#F5A623]">{person.hfzCode || '—'}</td>
                          <td className="px-4 py-2.5">
                            <input
                              value={value}
                              onChange={(event) =>
                                setDrafts((current) => ({
                                  ...current,
                                  [person.id]: event.target.value.toUpperCase().slice(0, 4),
                                }))
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') void save(person)
                              }}
                              placeholder="—"
                              className="w-20 rounded-lg border border-white/15 bg-black/20 px-2 py-1.5 text-center font-mono font-bold uppercase tracking-wider outline-none focus:border-[#38BDF8]"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => void save(person)}
                              disabled={saving === person.id || !dirty}
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold',
                                dirty
                                  ? 'bg-gradient-to-r from-[#1E2A78] to-[#1D9FD8] text-white'
                                  : 'bg-white/[0.06] text-white/40'
                              )}
                            >
                              {saving === person.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              Save
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      })}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1E2A78] px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  )
}
