import React, { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Gavel,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import { adminListCredentials } from '@/lib/supabaseAuth'
import { GATEWAYS, collegeGateway } from '@/utils/gateways'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

const VAULT_PASSCODE = (import.meta.env.VITE_VAULT_PASSCODE as string | undefined) ?? ''

type CredFilter = 'all' | 'college' | 'judge' | 'staff'

interface CredentialRow {
  id: string
  category: 'college' | 'judge' | 'staff'
  roleLabel: string
  name: string
  subtitle: string
  gateway?: string
  username: string
  password: string
}

export const AdminPasswordsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const judges = useFestStore((s) => s.judges)
  const users = useFestStore((s) => s.users)
  const passwordResetRequests = useFestStore((s) => s.passwordResetRequests)
  const approvePasswordReset = useFestStore((s) => s.approvePasswordReset)
  const dismissPasswordReset = useFestStore((s) => s.dismissPasswordReset)
  const showToast = useFestStore((s) => s.showToast)

  const [vaultUnlocked, setVaultUnlocked] = useState(false)
  const [credentialPasswords, setCredentialPasswords] = useState<Record<string, string>>({})
  const [showVaultPrompt, setShowVaultPrompt] = useState(false)
  const [vaultInput, setVaultInput] = useState('')
  const [vaultError, setVaultError] = useState<string | null>(null)

  const [credFilter, setCredFilter] = useState<CredFilter>('all')
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    if (!vaultUnlocked) return
    let cancelled = false
    void adminListCredentials().then((map) => {
      if (!cancelled) setCredentialPasswords(map)
    })
    return () => {
      cancelled = true
    }
  }, [vaultUnlocked])

  const pendingResets = passwordResetRequests.filter((r) => r.status === 'pending')
  const historyResets = passwordResetRequests.filter((r) => r.status !== 'pending')

  const allCredentials = useMemo<CredentialRow[]>(() => {
    const mergedColleges = colleges.length > 0 ? colleges : INITIAL_COLLEGES
    const collegeRows: CredentialRow[] = mergedColleges.map((c) => ({
      id: `col-${c.id}`,
      category: 'college',
      roleLabel: 'College Leader',
      name: c.name,
      subtitle: `${c.code} • ${c.city}`,
      gateway: collegeGateway(c),
      username: c.username || c.code,
      password: credentialPasswords[c.id] || '—',
    }))

    const judgeRows: CredentialRow[] = judges.map((j) => ({
      id: `jdg-${j.id}`,
      category: 'judge',
      roleLabel: 'Judge',
      name: j.name,
      subtitle: j.phone || 'Official Jury',
      username: j.email || 'Not set',
      password: j.password || 'Set by admin',
    }))

    const staffRows: CredentialRow[] = [
      {
        id: 'staff-admin',
        category: 'staff',
        roleLabel: 'Super Admin',
        name: 'Official Super Admin',
        subtitle: 'Full Control Portal',
        username: 'admin',
        password: 'Managed in Supabase Auth',
      },
      ...users.map((u) => ({
        id: `usr-${u.id}`,
        category: 'staff' as const,
        roleLabel: u.role.replace('_', ' '),
        name: u.name,
        subtitle: `${u.status.toUpperCase()} • ${u.lastActive}`,
        username: u.email,
        password: 'Managed via role session',
      })),
    ]

    return [...collegeRows, ...judgeRows, ...staffRows]
  }, [colleges, judges, users, credentialPasswords])

  const filteredCredentials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allCredentials.filter((row) => {
      if (credFilter !== 'all' && row.category !== credFilter) return false
      if (credFilter === 'college' && gatewayFilter !== 'all' && row.gateway !== gatewayFilter) {
        return false
      }
      if (q) {
        const hay = `${row.name} ${row.subtitle} ${row.username} ${row.roleLabel} ${row.gateway ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allCredentials, credFilter, gatewayFilter, searchQuery])

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!VAULT_PASSCODE || vaultInput === VAULT_PASSCODE) {
      setVaultUnlocked(true)
      setShowVaultPrompt(false)
      setVaultInput('')
      setVaultError(null)
      showToast('Credential Vault unlocked')
    } else {
      setVaultError('Incorrect vault password.')
    }
  }

  const handleCopy = (row: CredentialRow) => {
    const text = `${row.name}\nUsername: ${row.username}\nPassword: ${row.password}`
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedId(row.id)
    showToast(`Copied credentials for ${row.username}`)
    setTimeout(() => setCopiedId((prev) => (prev === row.id ? null : prev)), 1500)
  }

  return (
    <div className="space-y-6">
      {/* Header with single side button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">
            {vaultUnlocked ? 'All Portal Credentials' : 'Password Reset Approvals'}
          </h1>
          <p className="text-xs opacity-70 mt-1">
            {vaultUnlocked
              ? 'Search and filter usernames & passwords for all College Leaders, Judges, and Admin accounts.'
              : 'Approve or dismiss password reset requests submitted from the Login page.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (vaultUnlocked) {
              setVaultUnlocked(false)
            } else {
              setVaultInput('')
              setVaultError(null)
              setShowVaultPrompt(true)
            }
          }}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold cursor-pointer transition border',
            vaultUnlocked
              ? 'bg-white/10 border-white/20 text-white hover:bg-white/15'
              : 'bg-[#F5A623] border-[#F5A623] text-[#090D1F] hover:brightness-110'
          )}
        >
          {vaultUnlocked ? <Lock className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
          <span>{vaultUnlocked ? 'Lock & Back to Approvals' : 'All Credentials'}</span>
        </button>
      </div>

      {!vaultUnlocked ? (
        /* Default View: Password Change / Reset Approvals */
        <div className="space-y-5">
          <div
            className={cn(
              'rounded-2xl border p-5 space-y-4',
              light ? 'bg-white border-slate-200' : 'bg-[#0B1430] border-[#38BDF8]/20'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F5A623]" />
                Pending Requests ({pendingResets.length})
              </h2>
              <span className="text-[11px] opacity-65">
                Approving updates the password &amp; notifies the requesting device
              </span>
            </div>

            {pendingResets.length === 0 ? (
              <p className="text-xs opacity-65 py-6 text-center">
                No pending password reset requests right now.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pendingResets.map((req) => (
                  <div
                    key={req.id}
                    className={cn(
                      'rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3',
                      light ? 'bg-amber-50/70 border-amber-200' : 'bg-[#090F24] border-[#F5A623]/30'
                    )}
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8]">
                          {req.username}
                        </span>
                        <span className="font-heading font-bold text-sm">{req.displayName}</span>
                        <StatusBadge label="Pending" variant="gold" />
                      </div>
                      <p className="opacity-75">
                        Requested New Password:{' '}
                        <span className="font-mono font-bold text-[#F5A623]">{req.requestedPassword}</span>
                        {req.phone ? ` • Phone: ${req.phone}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => approvePasswordReset(req.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3.5 py-2 text-xs font-bold cursor-pointer hover:bg-emerald-500/30"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissPasswordReset(req.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 text-rose-400 px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-rose-500/25"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {historyResets.length > 0 && (
            <div
              className={cn(
                'rounded-2xl border p-5 space-y-3',
                light ? 'bg-white border-slate-200' : 'bg-[#0B1430] border-white/10'
              )}
            >
              <h2 className="font-heading text-sm font-bold opacity-85">
                Recent Approval Results ({historyResets.length})
              </h2>
              <div className="space-y-2">
                {historyResets.map((req) => (
                  <div
                    key={req.id}
                    className={cn(
                      'rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs',
                      light ? 'bg-slate-50 border-slate-200' : 'bg-[#090F24] border-white/10'
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#38BDF8]">{req.username}</span>
                      <span className="font-semibold">{req.displayName}</span>
                    </div>
                    <StatusBadge
                      label={req.status === 'approved' ? 'Approved' : 'Dismissed'}
                      variant={req.status === 'approved' ? 'green' : 'danger'}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Unlocked View: All Usernames & Passwords */
        <div className="space-y-4">
          {/* Category Filter Buttons */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all' as const, label: `All Accounts (${allCredentials.length})`, icon: ShieldCheck },
              {
                id: 'college' as const,
                label: `College Leaders (${allCredentials.filter((r) => r.category === 'college').length})`,
                icon: Building2,
              },
              {
                id: 'judge' as const,
                label: `Judges (${allCredentials.filter((r) => r.category === 'judge').length})`,
                icon: Gavel,
              },
              {
                id: 'staff' as const,
                label: `Admin & Staff (${allCredentials.filter((r) => r.category === 'staff').length})`,
                icon: Unlock,
              },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCredFilter(tab.id)
                    setGatewayFilter('all')
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition',
                    credFilter === tab.id
                      ? 'bg-[#38BDF8] text-[#090D1F]'
                      : light
                        ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* Gateway sub-filter when viewing College Leaders */}
          {credFilter === 'college' && (
            <div className="flex flex-wrap gap-2">
              {['all', ...GATEWAYS].map((gw) => (
                <button
                  key={gw}
                  type="button"
                  onClick={() => setGatewayFilter(gw)}
                  className={cn(
                    'px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition',
                    gatewayFilter === gw
                      ? 'bg-[#F5A623] text-[#090D1F]'
                      : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  )}
                >
                  {gw === 'all' ? 'All Gateways' : gw}
                </button>
              ))}
            </div>
          )}

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by college name, DSAHFZ code, judge name, username, or email..."
              className={cn(
                'w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs outline-none',
                light ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0B1430] border-white/15 text-white'
              )}
            />
          </div>

          {/* Credentials List */}
          <div className="space-y-2.5">
            {filteredCredentials.length === 0 ? (
              <div
                className={cn(
                  'rounded-2xl border p-8 text-center text-xs opacity-70',
                  light ? 'bg-white border-slate-200' : 'bg-[#0B1430] border-white/10'
                )}
              >
                No matching accounts found.
              </div>
            ) : (
              filteredCredentials.map((row) => (
                <div
                  key={row.id}
                  className={cn(
                    'rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4',
                    light ? 'bg-white border-slate-200' : 'bg-[#0B1430] border-white/10'
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={row.roleLabel}
                        variant={
                          row.category === 'college'
                            ? 'green'
                            : row.category === 'judge'
                              ? 'gold'
                              : 'terracotta'
                        }
                      />
                      {row.gateway && (
                        <span className="text-[11px] opacity-70">{row.gateway}</span>
                      )}
                    </div>
                    <p className="font-heading font-bold text-sm">{row.name}</p>
                    <p className="text-[11px] opacity-65">{row.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-xl border border-current/15 px-3 py-1.5 text-xs">
                      <span className="opacity-60 mr-1.5">User:</span>
                      <span className="font-mono font-bold text-[#38BDF8]">{row.username}</span>
                    </div>
                    <div className="rounded-xl border border-current/15 px-3 py-1.5 text-xs">
                      <span className="opacity-60 mr-1.5">Pass:</span>
                      <span className="font-mono font-bold text-[#F5A623]">{row.password}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(row)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 px-3 py-2 text-xs font-bold cursor-pointer"
                    >
                      {copiedId === row.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === row.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Password Prompt Modal */}
      <Modal
        open={showVaultPrompt}
        onClose={() => setShowVaultPrompt(false)}
        title="Unlock Credential Vault"
        subtitle="Enter the master vault password to view all usernames and passwords."
        light={light}
      >
        <form onSubmit={handleUnlockSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold block mb-1.5">Vault Password</label>
            <input
              type="password"
              autoFocus
              required
              value={vaultInput}
              onChange={(e) => {
                setVaultInput(e.target.value)
                if (vaultError) setVaultError(null)
              }}
              placeholder="Enter vault password..."
              className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2.5 text-sm font-mono outline-none"
            />
          </div>
          {vaultError && <p className="text-xs font-semibold text-rose-400">{vaultError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowVaultPrompt(false)}
              className="rounded-xl border border-current/15 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#F5A623] text-[#090D1F] px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              Unlock Vault
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
