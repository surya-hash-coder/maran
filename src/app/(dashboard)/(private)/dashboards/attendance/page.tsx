'use client'

import { useState, useEffect, useCallback } from 'react'
import { toast } from 'react-toastify'
import {
  Download,
  Calendar,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  Eye,
  Clock,
  LogIn,
  LogOut,
  Timer,
  ImageOff,
  CheckCircle2
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'

// ── Types ─────────────────────────────────────────────────────────────────────

interface DayDetail {
  checkInTime: string | null
  checkOutTime: string | null
  checkInPhoto: string | null
  checkOutPhoto: string | null
  checkInLat: number | null
  checkInLng: number | null
  checkOutLat: number | null
  checkOutLng: number | null
}

interface AttendanceReport {
  employeeId: number
  employeeName: string
  employeePhone: string
  presentDays: number
  absentDays: number
  halfDays: number
  totalWorkingHours: number | string
  attendanceRate: number | string
  dailyStatus: { [day: string]: 'present' | 'absent' | 'half-day' | 'none' }
  dailyDetails: { [day: string]: DayDetail } // ← NEW: keyed by day number string
  monthlySalary: number
  deduction: number
  payableSalary: number
}

type AttendanceRecord = {
  id: number | string
  employeeId: number
  employeeName: string
  checkinTime: string | null
  checkoutTime: string | null
  checkinPhoto?: string | null // Add this
  checkoutPhoto?: string | null
}

interface DayModalState {
  open: boolean
  employeeName: string
  day: number
  month: string
  year: string
  detail: DayDetail | null
  status: 'present' | 'absent' | 'half-day' | 'none'
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  })
}

function formatDate(day: number, month: string, year: string): string {
  const d = new Date(`${year}-${month}-${String(day).padStart(2, '0')}`)
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function calcDuration(checkIn: string | null, checkOut: string | null): string {
  if (!checkIn || !checkOut) return '—'
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  if (ms <= 0) return '—'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const s = Math.floor((ms % 60_000) / 1_000)
  return `${h}h ${m}m ${s}s`
}

function formatNumber(v: number | string, dec = 1): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return isNaN(n) ? '0' : n.toFixed(dec)
}

function isLeapYear(y: number) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

const MONTHS = [
  { value: '01', label: 'January', days: 31 },
  { value: '02', label: 'February', days: 28 },
  { value: '03', label: 'March', days: 31 },
  { value: '04', label: 'April', days: 30 },
  { value: '05', label: 'May', days: 31 },
  { value: '06', label: 'June', days: 30 },
  { value: '07', label: 'July', days: 31 },
  { value: '08', label: 'August', days: 31 },
  { value: '09', label: 'September', days: 30 },
  { value: '10', label: 'October', days: 31 },
  { value: '11', label: 'November', days: 30 },
  { value: '12', label: 'December', days: 31 }
]

function getDaysInMonth(month: string, year: string): number {
  const m = parseInt(month)
  const y = parseInt(year)
  if (month === '02' && isLeapYear(y)) return 29
  return MONTHS[m - 1]?.days ?? 31
}

// ── Status cell config ────────────────────────────────────────────────────────

function getStatusDisplay(status: string, day: number) {
  switch (status) {
    case 'present':
      return {
        label: 'P',
        text: 'text-emerald-700',
        bg: 'bg-emerald-100 hover:bg-emerald-200',
        border: 'border-emerald-300',
        tooltip: `Day ${day} — Present`,
        clickable: true
      }
    case 'half-day':
      return {
        label: 'H',
        text: 'text-amber-700',
        bg: 'bg-amber-100 hover:bg-amber-200',
        border: 'border-amber-300',
        tooltip: `Day ${day} — Half Day`,
        clickable: true
      }
    case 'absent':
      return {
        label: 'A',
        text: 'text-red-700',
        bg: 'bg-red-50',
        border: 'border-red-200',
        tooltip: `Day ${day} — Absent`,
        clickable: true
      }
    default:
      return {
        label: '—',
        text: 'text-gray-400',
        bg: 'bg-gray-50',
        border: 'border-gray-200',
        tooltip: `Day ${day} — No data`,
        clickable: false
      }
  }
}

// ── Photo component ───────────────────────────────────────────────────────────

function AttendancePhoto({ src, label }: { src: string | null; label: string }) {
  const [errored, setErrored] = useState(false)

  useEffect(() => {
    setErrored(false)
  }, [src])

  if (!src || errored) {
    return (
      <div className='flex flex-col items-center justify-center w-full h-48 rounded-xl bg-gray-100 border-2 border-dashed border-gray-200 text-gray-400 gap-2'>
        <ImageOff className='w-8 h-8' />
        <span className='text-xs font-medium'>{label} photo unavailable</span>
      </div>
    )
  }

  return (
    <div className='relative w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-900'>
      <p className='absolute top-2 left-2 z-10 text-[10px] font-semibold uppercase tracking-wider bg-black/60 text-white px-2 py-0.5 rounded-full'>
        {label}
      </p>
      <img src={src} alt={`${label} photo`} className='w-full h-48 object-cover' onError={() => setErrored(true)} />
    </div>
  )
}

// ── Day Detail Modal ──────────────────────────────────────────────────────────

function DayDetailModal({ state, onClose }: { state: DayModalState; onClose: () => void }) {
  if (!state.open) return null

  const { employeeName, day, month, year, detail, status } = state
  const duration = detail ? calcDuration(detail.checkInTime, detail.checkOutTime) : '—'
  const dateLabel = formatDate(day, month, year)

  const statusCfg = getStatusDisplay(status, day)

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center p-4' onClick={onClose}>
      <div className='absolute inset-0 bg-black/50 backdrop-blur-sm' />

      <div
        className='relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto'
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className='sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-4 flex items-start justify-between rounded-t-2xl'>
          <div>
            <h2 className='text-base font-semibold text-gray-900'>{employeeName}</h2>
            <p className='text-xs text-gray-500 mt-0.5'>{dateLabel}</p>
          </div>
          <div className='flex items-center gap-3'>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
            >
              <CheckCircle2 className='w-3 h-3' />
              {status === 'half-day' ? 'Half Day' : status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
            <button
              onClick={onClose}
              className='p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition'
            >
              <X className='w-4 h-4' />
            </button>
          </div>
        </div>

        <div className='px-6 py-5 space-y-5'>
          {/* Time cards */}
          <div className='grid grid-cols-3 gap-3'>
            {/* Check-in */}
            <div className='col-span-1 bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-center'>
              <div className='flex items-center justify-center gap-1 text-emerald-600 mb-1'>
                <LogIn className='w-3.5 h-3.5' />
                <span className='text-[10px] font-semibold uppercase tracking-wider'>Check In</span>
              </div>
              <p className='text-sm font-bold text-emerald-800'>
                {detail?.checkInTime ? formatTime(detail.checkInTime) : '—'}
              </p>
            </div>

            {/* Duration */}
            <div className='col-span-1 bg-blue-50 border border-blue-100 rounded-xl p-3 text-center'>
              <div className='flex items-center justify-center gap-1 text-blue-600 mb-1'>
                <Timer className='w-3.5 h-3.5' />
                <span className='text-[10px] font-semibold uppercase tracking-wider'>Duration</span>
              </div>
              <p className='text-sm font-bold text-blue-800'>{duration}</p>
            </div>

            {/* Check-out */}
            <div className='col-span-1 bg-orange-50 border border-orange-100 rounded-xl p-3 text-center'>
              <div className='flex items-center justify-center gap-1 text-orange-600 mb-1'>
                <LogOut className='w-3.5 h-3.5' />
                <span className='text-[10px] font-semibold uppercase tracking-wider'>Check Out</span>
              </div>
              <p className='text-sm font-bold text-orange-800'>
                {detail?.checkOutTime ? formatTime(detail.checkOutTime) : '—'}
              </p>
            </div>
          </div>

          {/* Photos */}
          <div className='space-y-3'>
            <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider'>Attendance Photos</p>
            <div className='grid grid-cols-2 gap-3'>
              <AttendancePhoto src={detail?.checkInPhoto ?? null} label='Check-in' />
              <AttendancePhoto src={detail?.checkOutPhoto ?? null} label='Check-out' />
            </div>
          </div>

          {/* Location (if available) */}
          {(detail?.checkInLat || detail?.checkOutLat) && (
            <div className='space-y-2'>
              <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider'>Location</p>
              <div className='grid grid-cols-2 gap-3 text-xs text-gray-600'>
                {detail?.checkInLat && detail?.checkInLng && (
                  <div className='bg-gray-50 rounded-lg p-2.5 border border-gray-100'>
                    <p className='font-medium text-gray-700 mb-1'>Check-in</p>
                    <p>
                      {detail.checkInLat.toFixed(5)}, {detail.checkInLng.toFixed(5)}
                    </p>
                  </div>
                )}
                {detail?.checkOutLat && detail?.checkOutLng && (
                  <div className='bg-gray-50 rounded-lg p-2.5 border border-gray-100'>
                    <p className='font-medium text-gray-700 mb-1'>Check-out</p>
                    <p>
                      {detail.checkOutLat.toFixed(5)}, {detail.checkOutLng.toFixed(5)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

const Attendance = () => {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [selectedMonth, setSelectedMonth] = useState('')
  const [selectedYear, setSelectedYear] = useState('')
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [reportData, setReportData] = useState<AttendanceReport[]>([])
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([])
  const [attendanceLoading, setAttendanceLoading] = useState(false)
  const [deleteModal, setDeleteModal] = useState<AttendanceRecord | null>(null)

  // Image modal for today's table
  const [imageModal, setImageModal] = useState<{ open: boolean; record: AttendanceRecord | null }>({
    open: false,
    record: null
  })
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [candidateIndex, setCandidateIndex] = useState(0)

  // Day detail modal for the report grid
  const [dayModal, setDayModal] = useState<DayModalState>({
    open: false,
    employeeName: '',
    day: 0,
    month: '',
    year: '',
    detail: null,
    status: 'none'
  })

  const [absentModal, setAbsentModal] = useState<{
    open: boolean
    employeeId: number | null
    employeeName: string
    day: number
    month: string
    year: string
  }>({
    open: false,
    employeeId: null,
    employeeName: '',
    day: 0,
    month: '',
    year: ''
  })

  const [manualCheckIn, setManualCheckIn] = useState('')
  const [manualCheckOut, setManualCheckOut] = useState('')
  const [manualLoading, setManualLoading] = useState(false)

  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 2024 }, (_, i) => 2025 + i)

  const daysInMonth = selectedMonth && selectedYear ? getDaysInMonth(selectedMonth, selectedYear) : 31
  const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1)
  const monthLabel = MONTHS.find(m => m.value === selectedMonth)?.label ?? ''

  // ── Today's attendance ────────────────────────────────────────────────────

  const fetchAttendanceData = useCallback(async () => {
    setAttendanceLoading(true)
    try {
      const res = await fetch(`/api/attendance/today?month=${selectedMonth}&year=${selectedYear}`)
      if (!res.ok) throw new Error('Failed to fetch attendance data')
      const data = await res.json()
      setAttendanceList(data.attendanceData || [])
    } catch (err) {
      console.error(err)
      toast.error('Failed to fetch attendance data')
    } finally {
      setAttendanceLoading(false)
    }
  }, [selectedMonth, selectedYear])

  useEffect(() => {
    fetchAttendanceData()
  }, [])

  // ── Monthly report ────────────────────────────────────────────────────────

  const fetchReport = async () => {
    if (!selectedMonth || !selectedYear) {
      toast.error('Please select month and year')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/attendance/report?month=${selectedMonth}&year=${selectedYear}`)
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.message || 'Failed to fetch report')
      }
      const data: AttendanceReport[] = await res.json()
      setReportData(data)
      data.length === 0
        ? toast.info('No attendance records found for this period')
        : toast.success(`Found ${data.length} employee records`)
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch report data')
    } finally {
      setLoading(false)
    }
  }

  // ── Delete checkout ───────────────────────────────────────────────────────

  const handleDeleteCheckout = async () => {
    if (!deleteModal) return
    try {
      const res = await fetch(`/api/attendance/${deleteModal.id}/checkout`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to delete checkout time')
      setAttendanceList(prev => prev.map(r => (r.id === deleteModal.id ? { ...r, checkoutTime: null } : r)))
      toast.success(`Checkout removed for ${deleteModal.employeeName}`)
      await fetchAttendanceData()
      setDeleteModal(null)
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete checkout time')
    }
  }

  // ── Image modal (today's table) ───────────────────────────────────────────

  // Replace the getAttendanceImageCandidates function with this:
  const getAttendanceImageCandidates = (record: AttendanceRecord): string[] => {
    const candidates: string[] = []

    // Use the actual paths from database
    if (record.checkinPhoto) {
      // Ensure the path starts with /uploads/
      const photoPath = record.checkinPhoto.startsWith('/') ? record.checkinPhoto : `/${record.checkinPhoto}`
      candidates.push(photoPath)
    }

    if (record.checkoutPhoto) {
      const photoPath = record.checkoutPhoto.startsWith('/') ? record.checkoutPhoto : `/${record.checkoutPhoto}`
      candidates.push(photoPath)
    }

    return candidates
  }
  useEffect(() => {
    if (imageModal.open && imageModal.record) {
      const cands = getAttendanceImageCandidates(imageModal.record)
      setCandidateIndex(0)
      setImageSrc(cands.length > 0 ? cands[0] : null)
    }
  }, [imageModal])

  // ── Download Excel ────────────────────────────────────────────────────────

  const downloadExcel = async () => {
    if (reportData.length === 0) {
      toast.error('No data to download')
      return
    }
    setDownloading(true)
    try {
      const res = await fetch(`/api/attendance/download?month=${selectedMonth}&year=${selectedYear}`)
      if (!res.ok) throw new Error('Failed to download report')
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `attendance-report-${selectedYear}-${selectedMonth}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('Report downloaded successfully')
    } catch {
      toast.error('Failed to download report')
    } finally {
      setDownloading(false)
    }
  }

  // ── Open day detail modal ─────────────────────────────────────────────────

  const handleDayClick = (employee: AttendanceReport, day: number) => {
    const key = day.toString()
    const status = (employee.dailyStatus[key] ?? 'none') as DayModalState['status']
    const detail = employee.dailyDetails?.[key] ?? null

    if (status === 'present' || status === 'half-day') {
      setDayModal({
        open: true,
        employeeName: employee.employeeName,
        day,
        month: selectedMonth,
        year: selectedYear,
        detail,
        status
      })
      return
    }

    // Only admin can add manual entry
    if (status === 'absent') {
      setAbsentModal({
        open: true,
        employeeId: employee.employeeId,
        employeeName: employee.employeeName,
        day,
        month: selectedMonth,
        year: selectedYear
      })
      setManualCheckIn('')
      setManualCheckOut('')
    }
  }

  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (imageModal.open && imageModal.record) {
      const candidates = getAttendanceImageCandidates(imageModal.record)

      setCandidateIndex(0)
      setImageSrc(candidates.length > 0 ? candidates[0] : null)
    }
  }, [imageModal])

  return (
    <div className='p-6 bg-gray-100 min-h-screen'>
      {/* ── Today's Attendance Table ── */}
      <div className='bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6'>
        <div className='px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between'>
          <h3 className='text-sm font-semibold text-gray-700'>
            Today's Attendance &nbsp;·&nbsp;
            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
          </h3>
        </div>

        {attendanceLoading && (
          <div className='p-8 text-center text-gray-500 flex items-center justify-center gap-2'>
            <Loader2 className='w-4 h-4 animate-spin' /> Loading…
          </div>
        )}
        {!attendanceLoading && attendanceList.length === 0 && (
          <div className='p-8 text-center text-gray-400 text-sm'>No attendance records for today</div>
        )}
        {!attendanceLoading && attendanceList.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='min-w-full'>
              <thead className='bg-gray-50 border-b border-gray-100'>
                <tr>
                  {['Sl.No', 'Employee Name', 'Check-in Time', 'Check-out Time'].map(h => (
                    <th
                      key={h}
                      className='px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider'
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className='divide-y divide-gray-50'>
                {attendanceList.map((record, index) => (
                  <tr key={record.id} className='hover:bg-gray-50 transition-colors'>
                    <td className='px-6 py-4 text-sm text-gray-500'>{index + 1}</td>
                    <td className='px-6 py-4 text-sm font-medium text-gray-900'>{record.employeeName}</td>
                    <td className='px-6 py-4 text-sm text-gray-600'>
                      <div className='flex items-center gap-2'>
                        <span className={!record.checkinTime ? 'text-amber-600' : ''}>
                          {record.checkinTime
                            ? new Date(record.checkinTime).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true
                              })
                            : 'Not checked in'}
                        </span>
                        {record.checkinTime && (
                          <button
                            onClick={() => setImageModal({ open: true, record })}
                            className='text-blue-500 hover:text-blue-700 transition'
                            title='View photo'
                          >
                            <Eye className='w-4 h-4' />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className='px-6 py-4 text-sm text-gray-600'>
                      <div className='flex items-center gap-2'>
                        <span className={!record.checkoutTime ? 'text-amber-600' : ''}>
                          {record.checkoutTime
                            ? new Date(record.checkoutTime).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true
                              })
                            : 'Not checked out'}
                        </span>
                        {record.checkinTime && record.checkoutTime && (
                          <button
                            onClick={() => setImageModal({ open: true, record })}
                            className='text-blue-500 hover:text-blue-700 transition'
                            title='View photo'
                          >
                            <Eye className='w-4 h-4' />
                          </button>
                        )}
                        {/* {record.checkoutTime && (
                          <button
                            onClick={e => { e.stopPropagation(); setDeleteModal(record) }}
                            disabled={!isAdmin}
                            className={`flex items-center gap-1 text-xs font-medium transition ${!isAdmin ? 'text-gray-300 cursor-not-allowed' : 'text-red-500 hover:text-red-700'}`}
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Delete
                          </button>
                        )} */}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Filters ── */}
      <div className='bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6'>
        <div className='grid grid-cols-1 md:grid-cols-4 gap-4'>
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider'>
              Month <span className='text-red-500'>*</span>
            </label>
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              className='w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none'
            >
              <option value=''>Select month…</option>
              {MONTHS.map(m => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider'>
              Year <span className='text-red-500'>*</span>
            </label>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              className='w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none'
            >
              <option value=''>Select year…</option>
              {years.map(y => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className='flex items-end'>
            <button
              onClick={fetchReport}
              disabled={loading || !selectedMonth || !selectedYear}
              className='w-full px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition'
            >
              {loading ? (
                <>
                  <Loader2 className='w-4 h-4 animate-spin' /> Loading…
                </>
              ) : (
                'Generate Report'
              )}
            </button>
          </div>

          {reportData.length > 0 && (
            <div className='flex items-end'>
              <button
                onClick={downloadExcel}
                disabled={downloading}
                className='w-full px-5 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition'
              >
                {downloading ? (
                  <>
                    <Loader2 className='w-4 h-4 animate-spin' /> Downloading…
                  </>
                ) : (
                  <>
                    <Download className='w-4 h-4' /> Download Excel
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Report Grid ── */}
      {reportData.length > 0 && (
        <div className='bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden'>
          {/* Legend */}
          <div className='px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center gap-5 text-xs text-gray-500 flex-wrap'>
            <span className='font-semibold text-gray-600'>Legend:</span>
            {[
              { label: 'P = Present', bg: 'bg-emerald-100', text: 'text-emerald-700' },
              { label: 'H = Half Day', bg: 'bg-amber-100', text: 'text-amber-700' },
              { label: 'A = Absent', bg: 'bg-red-50', text: 'text-red-600' },
              { label: '— = No data', bg: 'bg-gray-100', text: 'text-gray-400' }
            ].map(({ label, bg, text }) => (
              <span
                key={label}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded ${bg} ${text} font-medium`}
              >
                {label}
              </span>
            ))}
            <span className='ml-auto text-gray-400 italic'>Click P or H to view attendance details</span>
          </div>

          <div className='overflow-x-auto'>
            <table className='min-w-max border-collapse text-sm'>
              <thead className='bg-gray-50 sticky top-0 z-10'>
                <tr className='border-b border-gray-200'>
                  <th
                    className='px-4 py-3 text-left font-semibold text-gray-600 border-r border-gray-200 left-0 bg-gray-50 z-20 text-xs uppercase tracking-wider'
                    style={{ minWidth: 52 }}
                  >
                    #
                  </th>
                  <th
                    className='px-4 py-3 text-left font-semibold text-gray-600 border-r border-gray-200 left-[52px] bg-gray-50 z-20 text-xs uppercase tracking-wider'
                    style={{ minWidth: 160 }}
                  >
                    Employee
                  </th>
                  <th
                    className='px-4 py-3 text-left font-semibold text-gray-600 border-r border-gray-200 text-xs uppercase tracking-wider'
                    style={{ minWidth: 120 }}
                  >
                    Phone
                  </th>
                  {dayNumbers.map(d => (
                    <th
                      key={d}
                      className='px-1 py-3 text-center font-semibold text-gray-500 border-r border-gray-200 text-xs'
                      style={{ minWidth: 40 }}
                    >
                      {d}
                    </th>
                  ))}
                  {[
                    { label: 'Present', w: 72 },
                    { label: 'Absent', w: 72 },
                    { label: 'Half', w: 60 },
                    { label: 'Hours', w: 80 },
                    { label: 'Rate', w: 80 },
                    { label: 'Salary', w: 110 },
                    { label: 'Deduction', w: 110 },
                    { label: 'Payable', w: 120 }
                  ].map(({ label, w }) => (
                    <th
                      key={label}
                      className='px-3 py-3 text-center font-semibold text-gray-600 border-r last:border-r-0 border-gray-200 text-xs uppercase tracking-wider'
                      style={{ minWidth: w }}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {reportData.map((emp, idx) => {
                  const hours = formatNumber(emp.totalWorkingHours, 1)
                  const rate = formatNumber(emp.attendanceRate, 1)
                  const even = idx % 2 === 0

                  return (
                    <tr
                      key={emp.employeeId}
                      className={`border-b border-gray-100 ${even ? 'bg-white' : 'bg-gray-50/40'} hover:bg-blue-50/40 transition-colors`}
                    >
                      <td
                        className='px-4 py-2.5 text-gray-400 text-xs border-r border-gray-100 left-0 bg-inherit font-medium'
                        style={{ minWidth: 52 }}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className='px-4 py-2.5 font-medium text-gray-900 border-r border-gray-100 left-[52px] bg-inherit text-sm'
                        style={{ minWidth: 160 }}
                      >
                        {emp.employeeName}
                      </td>
                      <td
                        className='px-4 py-2.5 text-gray-500 border-r border-gray-100 text-xs'
                        style={{ minWidth: 120 }}
                      >
                        {emp.employeePhone}
                      </td>

                      {dayNumbers.map(day => {
                        const key = day.toString()
                        const status = emp.dailyStatus[key] ?? 'none'
                        const display = getStatusDisplay(status, day)

                        return (
                          <td
                            key={`${emp.employeeId}-${day}`}
                            className='px-1 py-2.5 text-center border-r border-gray-100'
                            style={{ minWidth: 40 }}
                          >
                            <button
                              onClick={() => handleDayClick(emp, day)}
                              disabled={!display.clickable}
                              title={display.tooltip}
                              className={`
                                w-7 h-7 rounded text-xs font-bold border transition-all duration-150
                                ${display.bg} ${display.text} ${display.border}
                                ${
                                  display.clickable
                                    ? 'cursor-pointer hover:scale-110 hover:shadow-sm active:scale-95'
                                    : 'cursor-default'
                                }
                              `}
                            >
                              {display.label}
                            </button>
                          </td>
                        )
                      })}

                      <td className='px-3 py-2.5 text-center font-semibold text-emerald-700 border-r border-gray-100 text-sm'>
                        {emp.presentDays}
                      </td>
                      <td className='px-3 py-2.5 text-center font-semibold text-red-600 border-r border-gray-100 text-sm'>
                        {emp.absentDays}
                      </td>
                      <td className='px-3 py-2.5 text-center font-semibold text-amber-600 border-r border-gray-100 text-sm'>
                        {emp.halfDays}
                      </td>
                      <td className='px-3 py-2.5 text-center text-gray-600 border-r border-gray-100 text-sm'>
                        {hours}h
                      </td>
                      <td className='px-3 py-2.5 text-center'>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${
                            parseFloat(rate) >= 75
                              ? 'bg-emerald-100 text-emerald-800'
                              : parseFloat(rate) >= 50
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {rate}%
                        </span>
                      </td>
                      <td className='px-3 py-2.5 text-center text-sm text-gray-700 border-r border-gray-100'>
                        ₹{formatNumber(emp.monthlySalary, 2)}
                      </td>

                      <td className='px-3 py-2.5 text-center text-sm text-red-600 border-r border-gray-100'>
                        ₹{formatNumber(emp.deduction, 2)}
                      </td>

                      <td className='px-3 py-2.5 text-center text-sm font-semibold text-gray-900'>
                        ₹{formatNumber(emp.payableSalary, 2)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>

              {/* Summary footer */}
              <tfoot className='bg-gray-100 border-t-2 border-gray-300'>
                <tr>
                  <td
                    colSpan={3}
                    className='px-4 py-2.5 text-xs font-bold text-gray-600 border-r border-gray-300 left-0 bg-gray-100 uppercase tracking-wider'
                  >
                    Summary
                  </td>
                  {dayNumbers.map(d => (
                    <td
                      key={`s-${d}`}
                      className='px-1 py-2.5 text-center text-xs text-gray-400 border-r border-gray-200'
                    >
                      —
                    </td>
                  ))}
                  <td className='px-3 py-2.5 text-center text-sm font-bold text-emerald-700 border-r border-gray-200'>
                    {reportData.reduce((s, e) => s + e.presentDays, 0)}
                  </td>
                  <td className='px-3 py-2.5 text-center text-sm font-bold text-red-600 border-r border-gray-200'>
                    {reportData.reduce((s, e) => s + e.absentDays, 0)}
                  </td>
                  <td className='px-3 py-2.5 text-center text-sm font-bold text-amber-600 border-r border-gray-200'>
                    {reportData.reduce((s, e) => s + e.halfDays, 0)}
                  </td>
                  <td className='px-3 py-2.5 text-center text-sm font-bold text-gray-700 border-r border-gray-200'>
                    {formatNumber(
                      reportData.reduce((s, e) => s + parseFloat(formatNumber(e.totalWorkingHours)), 0),
                      1
                    )}
                    h
                  </td>
                  <td className='px-3 py-2.5 text-center text-sm font-bold text-gray-700'>
                    {formatNumber(
                      reportData.reduce((s, e) => s + parseFloat(formatNumber(e.attendanceRate)), 0) /
                        reportData.length,
                      1
                    )}
                    %
                  </td>
                  <td className='px-3 py-2.5 text-center text-sm font-bold text-gray-700 border-r border-gray-200'>
                    ₹
                    {formatNumber(
                      reportData.reduce((s, e) => s + (e.monthlySalary || 0), 0),
                      2
                    )}
                  </td>

                  <td className='px-3 py-2.5 text-center text-sm font-bold text-red-600 border-r border-gray-200'>
                    ₹
                    {formatNumber(
                      reportData.reduce((s, e) => s + (e.deduction || 0), 0),
                      2
                    )}
                  </td>

                  <td className='px-3 py-2.5 text-center text-sm font-bold text-gray-900'>
                    ₹
                    {formatNumber(
                      reportData.reduce((s, e) => s + (e.payableSalary || 0), 0),
                      2
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className='bg-gray-50 px-5 py-2.5 text-xs text-gray-400 border-t border-gray-100 flex items-center justify-between flex-wrap gap-2'>
            <span className='font-medium text-gray-500'>{reportData.length} employees</span>
            <span className='flex items-center gap-1.5'>
              <ChevronLeft className='w-3 h-3' />
              Scroll horizontally to view all days
              <ChevronRight className='w-3 h-3' />
            </span>
            <span>
              {daysInMonth} days · {monthLabel} {selectedYear}
            </span>
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {!loading && reportData.length === 0 && selectedMonth && selectedYear && (
        <div className='bg-white rounded-xl shadow-sm border border-gray-200 p-16 text-center'>
          <Calendar className='w-14 h-14 text-gray-200 mx-auto mb-4' />
          <h3 className='text-base font-semibold text-gray-700 mb-1'>No Data Found</h3>
          <p className='text-sm text-gray-400'>
            No attendance records for {monthLabel} {selectedYear}
          </p>
        </div>
      )}

      {/* ── Day Detail Modal ── */}
      <DayDetailModal state={dayModal} onClose={() => setDayModal(s => ({ ...s, open: false }))} />

      {/* ── Delete Checkout Modal ── */}
      {deleteModal && (
        <div className='fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4'>
          <div className='bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full'>
            <h3 className='text-base font-semibold text-gray-900 mb-2'>Remove Checkout</h3>
            <p className='text-sm text-gray-500 mb-6'>
              Remove checkout time for <span className='font-semibold text-gray-700'>{deleteModal.employeeName}</span>?
            </p>
            <div className='flex gap-3'>
              <button
                onClick={handleDeleteCheckout}
                className='flex-1 px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition'
              >
                Remove
              </button>
              <button
                onClick={() => setDeleteModal(null)}
                className='flex-1 px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 transition'
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Image Modal (today's table) ── */}
      {/* ── Image Modal (today's table) ── */}
      {imageModal.open && imageModal.record && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center p-4'
          onClick={() => {
            setImageModal({ open: false, record: null })
            setImageSrc(null)
            setCandidateIndex(0)
          }}
        >
          {/* Backdrop */}
          <div className='absolute inset-0 bg-black/50 backdrop-blur-sm' />

          {/* Modal Container */}
          <div
            className='relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto'
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className='sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between rounded-t-2xl'>
              <h3 className='text-sm font-semibold text-gray-800'>
                Attendance Photo — {imageModal.record.employeeName}
              </h3>
              <button
                onClick={() => {
                  setImageModal({ open: false, record: null })
                  setImageSrc(null)
                  setCandidateIndex(0)
                }}
                className='p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            {/* Photo Toggle Buttons (if both photos exist) */}
            {imageModal.record.checkinPhoto && imageModal.record.checkoutPhoto && (
              <div className='px-5 pt-4 pb-2 flex gap-2 border-b border-gray-100'>
                <button
                  onClick={() => {
                    const candidates = getAttendanceImageCandidates(imageModal.record!)
                    setCandidateIndex(0)
                    setImageSrc(candidates[0] || null)
                  }}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    candidateIndex === 0 ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                  }`}
                >
                  Check-in Photo
                </button>
                <button
                  onClick={() => {
                    const candidates = getAttendanceImageCandidates(imageModal.record!)
                    setCandidateIndex(1)
                    setImageSrc(candidates[1] || null)
                  }}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    candidateIndex === 1
                      ? 'bg-orange-600 text-white'
                      : 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                  }`}
                >
                  Check-out Photo
                </button>
              </div>
            )}

            {/* Image Content */}
            <div className='p-5'>
              {!imageSrc ? (
                <div className='flex flex-col items-center justify-center h-64 text-gray-400 gap-3'>
                  <ImageOff className='w-12 h-12' />
                  <span className='text-sm'>No image available</span>
                </div>
              ) : (
                <div className='relative w-full bg-gray-900 rounded-xl overflow-hidden'>
                  <img
                    src={imageSrc}
                    alt='Attendance'
                    className='w-full h-auto max-h-[500px] object-contain'
                    onError={() => {
                      const candidates = getAttendanceImageCandidates(imageModal.record!)
                      if (candidateIndex < candidates.length - 1) {
                        const next = candidateIndex + 1
                        setCandidateIndex(next)
                        setImageSrc(candidates[next])
                      } else {
                        setImageSrc(null)
                      }
                    }}
                  />
                </div>
              )}

              {/* Photo info */}
              {imageSrc && (
                <div className='mt-3 text-center'>
                  <p className='text-xs text-gray-400'>{candidateIndex === 0 ? 'Check-in' : 'Check-out'} photo</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add checkin and checkout time modal (today's table) */}
      {absentModal.open && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center p-4'
          onClick={() => setAbsentModal(s => ({ ...s, open: false }))}
        >
          <div className='absolute inset-0 bg-black/50 backdrop-blur-sm' />

          <div className='relative bg-white rounded-2xl shadow-2xl w-full max-w-md' onClick={e => e.stopPropagation()}>
            <div className='px-5 py-4 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-50 to-white rounded-t-2xl'>
              <div>
                <h3 className='text-base font-semibold text-gray-900'>Add Manual Attendance</h3>
                <p className='text-xs text-gray-500 mt-0.5'>Add check-in/out details for absent days</p>
              </div>
              <button
                onClick={() => setAbsentModal(s => ({ ...s, open: false }))}
                className='p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            <div className='p-5 space-y-5'>
              {/* Employee Info Card */}
              <div className='bg-gray-50 rounded-xl p-4 border border-gray-100'>
                <div className='flex items-center gap-3 mb-3'>
                  <div className='w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center'>
                    <span className='text-blue-600 font-semibold text-lg'>
                      {absentModal.employeeName?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className='font-semibold text-gray-900'>{absentModal.employeeName}</p>
                    <p className='text-xs text-gray-500'>
                      Date: {formatDate(absentModal.day, absentModal.month, absentModal.year)}
                    </p>
                  </div>
                </div>
                <div className='flex gap-3 text-xs'>
                  <span className='px-2 py-1 bg-red-100 text-red-600 rounded-full'>Status: Absent</span>
                  <span className='px-2 py-1 bg-amber-100 text-amber-600 rounded-full'>Manual Entry</span>
                </div>
              </div>

              {/* Time Selection */}
              <div className='space-y-3'>
                <label className='text-xs font-semibold text-gray-600 uppercase tracking-wider'>Time Details</label>

                {/* Check-in Time */}
                <div className='relative'>
                  <div className='absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500'>
                    <LogIn className='w-4 h-4' />
                  </div>
                  <input
                    type='time'
                    value={manualCheckIn}
                    onChange={e => setManualCheckIn(e.target.value)}
                    className='w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none'
                    placeholder='Select check-in time'
                  />
                  <p className='text-xs text-gray-400 mt-1 ml-1'>Select check-in time in IST</p>
                </div>

                {/* Check-out Time */}
                <div className='relative'>
                  <div className='absolute left-3 top-1/2 -translate-y-1/2 text-orange-500'>
                    <LogOut className='w-4 h-4' />
                  </div>
                  <input
                    type='time'
                    value={manualCheckOut}
                    onChange={e => setManualCheckOut(e.target.value)}
                    className='w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none'
                    placeholder='Select check-out time'
                  />
                  <p className='text-xs text-gray-400 mt-1 ml-1'>Select check-out time in IST</p>
                </div>

                {/* Duration Preview */}
                {manualCheckIn && manualCheckOut && (
                  <div className='bg-blue-50 rounded-lg p-3 border border-blue-100'>
                    <div className='flex items-center gap-2 text-blue-700'>
                      <Timer className='w-4 h-4' />
                      <span className='text-xs font-semibold'>Working Duration Preview</span>
                    </div>
                    <p className='text-sm font-medium text-blue-800 mt-1'>
                      {(() => {
                        const [inHour, inMin] = manualCheckIn.split(':').map(Number)
                        const [outHour, outMin] = manualCheckOut.split(':').map(Number)
                        let hours = outHour - inHour
                        let mins = outMin - inMin
                        if (mins < 0) {
                          hours -= 1
                          mins += 60
                        }
                        if (hours < 0) hours += 24
                        return `${hours}h ${mins}m`
                      })()}
                    </p>
                  </div>
                )}
              </div>

              {/* Note */}
              <div className='bg-amber-50 rounded-lg p-3 border border-amber-100'>
                <p className='text-xs text-amber-700'>
                  ⚠️ This will add a manual attendance record. The employee will be marked as present for this day.
                </p>
              </div>

              {/* Action Buttons */}
              <div className='flex gap-3 pt-2'>
                <button
                  onClick={async () => {
                    if (!manualCheckIn || !manualCheckOut) {
                      toast.error('Please select both check-in and check-out times')
                      return
                    }

                    // Validate time logic
                    const [inHour, inMin] = manualCheckIn.split(':').map(Number)
                    const [outHour, outMin] = manualCheckOut.split(':').map(Number)

                    if (outHour < inHour || (outHour === inHour && outMin <= inMin)) {
                      toast.error('Check-out time must be after check-in time')
                      return
                    }

                    setManualLoading(true)
                    try {
                      const date = `${absentModal.year}-${absentModal.month}-${String(absentModal.day).padStart(2, '0')}`

                      const res = await fetch('/api/attendance/manual', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          employeeId: absentModal.employeeId,
                          date,
                          checkInTime: manualCheckIn,
                          checkOutTime: manualCheckOut
                        })
                      })

                      const data = await res.json()
                      if (!res.ok) throw new Error(data.error || 'Failed')

                      toast.success(`Attendance added for ${absentModal.employeeName}`)
                      setAbsentModal(s => ({ ...s, open: false }))
                      setManualCheckIn('')
                      setManualCheckOut('')

                      // Refresh data
                      fetchReport()
                      fetchAttendanceData()
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to add attendance')
                    } finally {
                      setManualLoading(false)
                    }
                  }}
                  disabled={manualLoading || !manualCheckIn || !manualCheckOut}
                  className='flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg py-2.5 text-sm font-medium transition'
                >
                  {manualLoading ? (
                    <div className='flex items-center justify-center gap-2'>
                      <Loader2 className='w-4 h-4 animate-spin' />
                      Saving...
                    </div>
                  ) : (
                    'Save Attendance'
                  )}
                </button>

                <button
                  onClick={() => {
                    setAbsentModal(s => ({ ...s, open: false }))
                    setManualCheckIn('')
                    setManualCheckOut('')
                  }}
                  className='flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg py-2.5 text-sm font-medium transition'
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Attendance
