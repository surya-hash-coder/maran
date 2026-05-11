'use client'

import { useState } from 'react'

interface PaymentData {
    bookingCount: number
    cash: number
    online: number
    total: number
}

interface MonthlyPaymentResponse {
    month: number
    year: number
    currentMonthPayments: PaymentData
    advancePaidPreviously: PaymentData
    futureAdvanceCollected: PaymentData
}

const months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' }
]

const fmt = (n: number) =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(n)

// ── icons ──────────────────────────────────────────────────────────────────────
const IconCalendar = () => (
    <svg className='w-4 h-4' fill='none' stroke='currentColor' strokeWidth={1.8} viewBox='0 0 24 24'>
        <rect x='3' y='4' width='18' height='18' rx='2' />
        <path d='M16 2v4M8 2v4M3 10h18' strokeLinecap='round' />
    </svg>
)
const IconCash = () => (
    <svg className='w-5 h-5' fill='none' stroke='currentColor' strokeWidth={1.8} viewBox='0 0 24 24'>
        <rect x='2' y='6' width='20' height='12' rx='2' />
        <circle cx='12' cy='12' r='3' />
        <path d='M6 12h.01M18 12h.01' strokeLinecap='round' />
    </svg>
)
const IconOnline = () => (
    <svg className='w-5 h-5' fill='none' stroke='currentColor' strokeWidth={1.8} viewBox='0 0 24 24'>
        <path d='M3 12h18M3 6l9-3 9 3M3 18l9 3 9-3' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
)
const IconBooking = () => (
    <svg className='w-4 h-4' fill='none' stroke='currentColor' strokeWidth={1.8} viewBox='0 0 24 24'>
        <path d='M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M5 7h14l-1 13H6L5 7z' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
)
const IconSpinner = () => (
    <svg className='w-4 h-4 animate-spin' fill='none' viewBox='0 0 24 24'>
        <circle className='opacity-25' cx='12' cy='12' r='10' stroke='currentColor' strokeWidth='4' />
        <path className='opacity-75' fill='currentColor' d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z' />
    </svg>
)

// ── stat card ──────────────────────────────────────────────────────────────────
function StatCard({
    label,
    bookingCount,
    cash,
    online,
    total,
    accent,
    index
}: {
    label: string
    bookingCount: number
    cash: number
    online: number
    total: number
    accent: { bg: string; border: string; badge: string; badgeText: string; dot: string }
    index: number
}) {
    return (
        <div
            className={`relative rounded-2xl border ${accent.border} ${accent.bg} p-5 flex flex-col gap-4 shadow-sm`}
            style={{ animationDelay: `${index * 80}ms` }}
        >
            {/* label + booking count */}
            <div className='flex items-start justify-between gap-2'>
                <p className='text-sm font-semibold text-slate-700 leading-tight'>{label}</p>
                <span
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${accent.badge} ${accent.badgeText} shrink-0`}
                >
                    <IconBooking />
                    {bookingCount}
                </span>
            </div>

            {/* cash / online row */}
            <div className='grid grid-cols-2 gap-3'>
                <div className='rounded-xl bg-white/70 border border-slate-100 px-3 py-2.5'>
                    <div className='flex items-center gap-1.5 mb-1'>
                        <span className={`w-2 h-2 rounded-full bg-emerald-500`} />
                        <span className='text-[10px] font-semibold text-slate-400 uppercase tracking-wider'>Cash</span>
                    </div>
                    <p className='text-base font-bold text-slate-800 tabular-nums'>{fmt(cash)}</p>
                </div>
                <div className='rounded-xl bg-white/70 border border-slate-100 px-3 py-2.5'>
                    <div className='flex items-center gap-1.5 mb-1'>
                        <span className={`w-2 h-2 rounded-full bg-blue-500`} />
                        <span className='text-[10px] font-semibold text-slate-400 uppercase tracking-wider'>Online</span>
                    </div>
                    <p className='text-base font-bold text-slate-800 tabular-nums'>{fmt(online)}</p>
                </div>
            </div>

            {/* total */}
            <div className='flex items-center justify-between pt-1 border-t border-slate-200/60'>
                <span className='text-xs text-slate-500 font-medium'>Total</span>
                <span className='text-sm font-bold text-slate-900 tabular-nums'>{fmt(total)}</span>
            </div>
        </div>
    )
}

// ── main component ─────────────────────────────────────────────────────────────
export default function MonthlyPaymentReport() {
    const currentYear = new Date().getFullYear()
    const years = Array.from({ length: currentYear - 2024 }, (_, i) => 2025 + i).reverse()

    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
    const [selectedYear, setSelectedYear] = useState(currentYear)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [reportData, setReportData] = useState<MonthlyPaymentResponse | null>(null)

    const fetchReport = async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch(`/api/reports/monthly/payment?month=${selectedMonth}&year=${selectedYear}`)
            if (!res.ok) throw new Error('Failed to fetch report data')
            const data = await res.json()
            console.log('Report data:', data)
            setReportData(data)
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An error occurred')
        } finally {
            setLoading(false)
        }
    }

    const monthLabel = months.find(m => m.value === selectedMonth)?.label ?? ''

    // derived totals
    const net = reportData
        ? {
            bookingCount: reportData.currentMonthPayments.bookingCount,
            cash: reportData.currentMonthPayments.cash,
            online: reportData.currentMonthPayments.online,
            total: reportData.currentMonthPayments.total
        }
        : null

    const grand = reportData
        ? {
            cash: reportData.currentMonthPayments.cash + reportData.futureAdvanceCollected.cash,
            online: reportData.currentMonthPayments.online + reportData.futureAdvanceCollected.online,
            total: reportData.currentMonthPayments.total + reportData.futureAdvanceCollected.total
        }
        : null

    return (
        <>
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        .report-root { font-family: 'DM Sans', sans-serif; }
        .mono { font-family: 'DM Mono', monospace; }
        .fade-in { animation: fadeUp .35s ease both; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
        .shimmer { background: linear-gradient(90deg,#f1f5f9 25%,#e2e8f0 50%,#f1f5f9 75%); background-size:200% 100%; animation: shimmer 1.4s infinite; }
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
      `}</style>

            <div className='report-root min-h-screen bg-slate-50/70 px-4 py-6 sm:px-6 lg:px-8'>
                <div className='max-w-7xl mx-auto space-y-6'>
                    {/* ── PAGE HEADER ─────────────────────────────────────────────────── */}
                    <div className='flex items-center justify-between'>
                        <div>
                            <h1 className='text-2xl font-bold text-slate-900 tracking-tight'>Payment Report</h1>
                            <p className='text-sm text-slate-500 mt-0.5'>Monthly collection summary across all booking types</p>
                        </div>
                        {reportData && (
                            <span className='hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-sm'>
                                <IconCalendar />
                                {monthLabel} {selectedYear}
                            </span>
                        )}
                    </div>

                    {/* ── FILTER CARD ─────────────────────────────────────────────────── */}
                    <div className='bg-white rounded-2xl border border-slate-200 shadow-sm p-5'>
                        <p className='text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4'>Select Period</p>
                        <div className='flex flex-wrap items-end gap-3'>
                            {/* Month */}
                            <div className='flex flex-col gap-1 min-w-[160px]'>
                                <label className='text-xs font-medium text-slate-500'>Month</label>
                                <div className='relative'>
                                    <select
                                        className='w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 text-sm font-medium rounded-xl px-3 py-2.5 pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition cursor-pointer'
                                        value={selectedMonth}
                                        onChange={e => setSelectedMonth(+e.target.value)}
                                    >
                                        {months.map(m => (
                                            <option key={m.value} value={m.value}>
                                                {m.label}
                                            </option>
                                        ))}
                                    </select>
                                    <span className='pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400'>
                                        <svg className='w-4 h-4' fill='none' stroke='currentColor' strokeWidth={2} viewBox='0 0 24 24'>
                                            <path d='M6 9l6 6 6-6' strokeLinecap='round' strokeLinejoin='round' />
                                        </svg>
                                    </span>
                                </div>
                            </div>

                            {/* Year */}
                            <div className='flex flex-col gap-1 min-w-[120px]'>
                                <label className='text-xs font-medium text-slate-500'>Year</label>
                                <div className='relative'>
                                    <select
                                        className='w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 text-sm font-medium rounded-xl px-3 py-2.5 pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition cursor-pointer'
                                        value={selectedYear}
                                        onChange={e => setSelectedYear(+e.target.value)}
                                    >
                                        {years.map(y => (
                                            <option key={y} value={y}>
                                                {' '}
                                                {y}{' '}
                                            </option>
                                        ))}
                                    </select>
                                    <span className='pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400'>
                                        <svg className='w-4 h-4' fill='none' stroke='currentColor' strokeWidth={2} viewBox='0 0 24 24'>
                                            <path d='M6 9l6 6 6-6' strokeLinecap='round' strokeLinejoin='round' />
                                        </svg>
                                    </span>
                                </div>
                            </div>

                            {/* Submit */}
                            <button
                                onClick={fetchReport}
                                disabled={loading}
                                className='inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-sm transition focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-1'
                            >
                                {loading ? (
                                    <>
                                        <IconSpinner />
                                        Generating…
                                    </>
                                ) : (
                                    <>
                                        <svg className='w-4 h-4' fill='none' stroke='currentColor' strokeWidth={2} viewBox='0 0 24 24'>
                                            <path d='M5 12h14M12 5l7 7-7 7' strokeLinecap='round' strokeLinejoin='round' />
                                        </svg>
                                        Generate
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* ── ERROR ───────────────────────────────────────────────────────── */}
                    {error && (
                        <div className='flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 rounded-2xl px-4 py-3 text-sm'>
                            <svg
                                className='w-5 h-5 shrink-0 mt-0.5'
                                fill='none'
                                stroke='currentColor'
                                strokeWidth={2}
                                viewBox='0 0 24 24'
                            >
                                <circle cx='12' cy='12' r='10' />
                                <path d='M12 8v4m0 4h.01' strokeLinecap='round' />
                            </svg>
                            {error}
                        </div>
                    )}

                    {/* ── LOADING SKELETON ────────────────────────────────────────────── */}
                    {loading && (
                        <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                            {[0, 1, 2].map(i => (
                                <div key={i} className='rounded-2xl border border-slate-200 p-5 space-y-3'>
                                    <div className='shimmer h-4 rounded-lg w-3/4' />
                                    <div className='grid grid-cols-2 gap-3'>
                                        <div className='shimmer h-16 rounded-xl' />
                                        <div className='shimmer h-16 rounded-xl' />
                                    </div>
                                    <div className='shimmer h-4 rounded-lg w-1/2' />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ── REPORT ──────────────────────────────────────────────────────── */}
                    {reportData && !loading && (
                        <div className='space-y-6 fade-in'>
                            {/* Period heading */}
                            <div className='flex items-center gap-3'>
                                <div className='h-px flex-1 bg-slate-200' />
                                <span className='text-xs font-semibold text-slate-400 uppercase tracking-widest px-2'>
                                    {monthLabel} {selectedYear}
                                </span>
                                <div className='h-px flex-1 bg-slate-200' />
                            </div>

                            {/* ── THREE CARDS ─────────────────────────────────────────────── */}
                            <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                                <StatCard
                                    index={0}
                                    label={`${monthLabel} Check-ins`}
                                    {...reportData.currentMonthPayments}
                                    accent={{
                                        bg: 'bg-blue-50/60',
                                        border: 'border-blue-200',
                                        badge: 'bg-blue-100',
                                        badgeText: 'text-blue-700',
                                        dot: 'bg-blue-500'
                                    }}
                                />
                                <StatCard
                                    index={1}
                                    label='Advance Paid Previously'
                                    {...reportData.advancePaidPreviously}
                                    accent={{
                                        bg: 'bg-amber-50/60',
                                        border: 'border-amber-200',
                                        badge: 'bg-amber-100',
                                        badgeText: 'text-amber-700',
                                        dot: 'bg-amber-500'
                                    }}
                                />
                                <StatCard
                                    index={2}
                                    label='Future Advance Collected'
                                    {...reportData.futureAdvanceCollected}
                                    accent={{
                                        bg: 'bg-violet-50/60',
                                        border: 'border-violet-200',
                                        badge: 'bg-violet-100',
                                        badgeText: 'text-violet-700',
                                        dot: 'bg-violet-500'
                                    }}
                                />
                            </div>

                            {/* ── SUMMARY TABLE ───────────────────────────────────────────── */}
                            <div className='bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden'>
                                <div className='px-5 py-3.5 border-b border-slate-100 bg-slate-50/80'>
                                    <p className='text-xs font-semibold text-slate-400 uppercase tracking-widest'>
                                        Calculation Breakdown
                                    </p>
                                </div>

                                <table className='w-full text-sm'>
                                    <thead>
                                        <tr className='border-b border-slate-100'>
                                            <th className='text-left px-5 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider w-2/5'>
                                                Description
                                            </th>
                                            <th className='text-right px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider'>
                                                Cash
                                            </th>
                                            <th className='text-right px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider'>
                                                Online
                                            </th>
                                            <th className='text-right px-5 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider w-1/5'>
                                                Total
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {/* Row 1 – current month */}
                                        <tr className='border-b border-slate-100 hover:bg-slate-50 transition-colors'>
                                            <td className='px-5 py-3 text-slate-700 font-medium'>
                                                <div className='flex items-center gap-2'>
                                                    <span className='w-1.5 h-1.5 rounded-full bg-blue-500'></span>
                                                    {monthLabel} Collections
                                                </div>
                                                <span className='ml-5 text-xs font-normal text-slate-400'>
                                                    ({reportData.currentMonthPayments.bookingCount} bookings)
                                                </span>
                                            </td>
                                            <td className='px-4 py-3 text-right mono text-slate-800 font-medium'>
                                                {fmt(reportData.currentMonthPayments.cash)}
                                            </td>
                                            <td className='px-4 py-3 text-right mono text-slate-800 font-medium'>
                                                {fmt(reportData.currentMonthPayments.online)}
                                            </td>
                                            <td className='px-5 py-3 text-right mono text-slate-900 font-bold bg-slate-50/50'>
                                                {fmt(reportData.currentMonthPayments.total)}
                                            </td>
                                        </tr>

                                        {/* Row 2 – future advance */}
                                        <tr className='border-b border-slate-100 hover:bg-slate-50 transition-colors'>
                                            <td className='px-5 py-3 text-slate-700 font-medium'>
                                                <div className='flex items-center gap-2'>
                                                    <span className='w-1.5 h-1.5 rounded-full bg-violet-500'></span>
                                                    <span className='inline-flex items-center gap-1'>
                                                        <span className='text-violet-500 font-bold text-sm'>+</span>
                                                        Future Advance
                                                    </span>
                                                </div>
                                                <span className='ml-5 text-xs font-normal text-slate-400'>
                                                    ({reportData.futureAdvanceCollected.bookingCount} bookings)
                                                </span>
                                            </td>
                                            <td className='px-4 py-3 text-right mono text-violet-600'>
                                                {fmt(reportData.futureAdvanceCollected.cash)}
                                            </td>
                                            <td className='px-4 py-3 text-right mono text-violet-600'>
                                                {fmt(reportData.futureAdvanceCollected.online)}
                                            </td>
                                            <td className='px-5 py-3 text-right mono text-violet-700 font-bold bg-violet-50/30'>
                                                {fmt(reportData.futureAdvanceCollected.total)}
                                            </td>
                                        </tr>

                                        {/* Grand total */}
                                        {grand && (
                                            <tr className='bg-gradient-to-r from-teal-700 to-teal-600 text-white font-bold'>
                                                <td className='px-5 py-4 rounded-bl-2xl'>
                                                    <div className='flex items-center gap-2'>
                                                        <span className='inline-flex items-center justify-center w-6 h-6 rounded-lg bg-white/20'>
                                                            <svg
                                                                className='w-3.5 h-3.5'
                                                                fill='none'
                                                                stroke='currentColor'
                                                                strokeWidth={2.5}
                                                                viewBox='0 0 24 24'
                                                            >
                                                                <path
                                                                    d='M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z'
                                                                    strokeLinecap='round'
                                                                    strokeLinejoin='round'
                                                                />
                                                            </svg>
                                                        </span>
                                                        <span>Grand Total</span>
                                                    </div>
                                                </td>
                                                <td className='px-4 py-4 text-right mono text-emerald-200'>{fmt(grand.cash)}</td>
                                                <td className='px-4 py-4 text-right mono text-sky-200'>{fmt(grand.online)}</td>
                                                <td className='px-5 py-4 text-right mono text-white font-extrabold rounded-br-2xl bg-white/10'>
                                                    {fmt(grand.total)}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>

                                {/* Bottom summary strip */}
                                {grand && (
                                    <div className='px-5 py-3 bg-teal-50 border-t border-teal-100 flex flex-wrap items-center justify-end gap-4'>
                                        <div className='flex items-center gap-2 text-sm'>
                                            <span className='w-2.5 h-2.5 rounded-full bg-emerald-500' />
                                            <span className='text-teal-700'>Cash</span>
                                            <span className='font-semibold text-teal-800 mono'>{fmt(grand.cash)}</span>
                                        </div>
                                        <div className='flex items-center gap-2 text-sm'>
                                            <span className='w-2.5 h-2.5 rounded-full bg-sky-500' />
                                            <span className='text-teal-700'>Online</span>
                                            <span className='font-semibold text-teal-800 mono'>{fmt(grand.online)}</span>
                                        </div>
                                        <div className='h-4 w-px bg-teal-200' />
                                        <div className='flex items-center gap-2 text-sm'>
                                            <span className='font-semibold text-teal-600 uppercase tracking-wide text-xs'>Total</span>
                                            <span className='font-bold text-teal-800 text-base mono'>{fmt(grand.total)}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── EMPTY STATE ─────────────────────────────────────────────────── */}
                    {!reportData && !loading && !error && (
                        <div className='bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center'>
                            <div className='inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-100 mb-4'>
                                <svg
                                    className='w-7 h-7 text-slate-400'
                                    fill='none'
                                    stroke='currentColor'
                                    strokeWidth={1.5}
                                    viewBox='0 0 24 24'
                                >
                                    <path
                                        d='M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
                                        strokeLinecap='round'
                                        strokeLinejoin='round'
                                    />
                                </svg>
                            </div>
                            <p className='text-sm font-semibold text-slate-700'>No report generated yet</p>
                            <p className='text-sm text-slate-400 mt-1'>Choose a month and year above, then click Generate.</p>
                        </div>
                    )}
                </div>
            </div>
        </>
    )
}
