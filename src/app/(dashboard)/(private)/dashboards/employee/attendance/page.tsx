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
  CheckCircle2,
  Tag,
  CalendarDays,
  Camera,
  MapPin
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

  leaveId?: number
  leaveReason?: string
  leaveStatus?: number
  leaveType?: number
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
  dailyStatus: Record<string, AttendanceStatus>
  dailyDetails: { [day: string]: DayDetail } // ← NEW: keyed by day number string
  dailyLeaveRequests?: Record<
    string,
    {
      id: number
      reason: string
      numberOfDays: number
      requestStatus: number
      leaveType: number
    }
  >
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
  employeeId: number
  day: number
  month: string
  year: string
  detail: DayDetail | null
  status: AttendanceStatus
  leaveRequest?: {
    id: number
    reason: string
    numberOfDays: number
    requestStatus: number
    leaveType: number
  } | null
}

type AttendanceStatus =
  | 'day-shift'
  | 'night-shift'
  | 'half-day'
  | 'absent'
  | 'permission'
  | 'paid-leave'
  | 'unpaid-leave'
  | 'leave-pending'
  | 'leave-rejected'
  | 'none'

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

function getStatusDisplay(status: AttendanceStatus, day: number) {
  switch (status) {
    case 'day-shift':
      return {
        label: 'DS',
        text: 'text-emerald-700',
        bg: 'bg-emerald-100 hover:bg-emerald-200',
        border: 'border-emerald-300',
        tooltip: `Day ${day} — Day Shift`,
        clickable: true
      }

    case 'night-shift':
      return {
        label: 'NS',
        text: 'text-violet-700',
        bg: 'bg-violet-100 hover:bg-violet-200',
        border: 'border-violet-300',
        tooltip: `Day ${day} — Night Shift`,
        clickable: true
      }

    case 'half-day':
      return {
        label: 'HD',
        text: 'text-amber-700',
        bg: 'bg-amber-100 hover:bg-amber-200',
        border: 'border-amber-300',
        tooltip: `Day ${day} — Half Day`,
        clickable: true
      }

    case 'permission':
      return {
        label: 'PR',
        text: 'text-cyan-700',
        bg: 'bg-cyan-100 hover:bg-cyan-200',
        border: 'border-cyan-300',
        tooltip: `Day ${day} — Permission`,
        clickable: true
      }

    case 'paid-leave':
      return {
        label: 'PL',
        text: 'text-blue-700',
        bg: 'bg-blue-100 hover:bg-blue-200',
        border: 'border-blue-300',
        tooltip: `Day ${day} — Paid Leave`,
        clickable: true
      }

    case 'leave-pending':
      return {
        label: 'LP',
        text: 'text-yellow-800',
        bg: 'bg-yellow-100 hover:bg-yellow-200',
        border: 'border-yellow-300',
        tooltip: `Day ${day} — Leave Pending`,
        clickable: true
      }

    case 'leave-rejected':
      return {
        label: 'LR',
        text: 'text-rose-700',
        bg: 'bg-rose-100 hover:bg-rose-200',
        border: 'border-rose-300',
        tooltip: `Day ${day} — Leave Rejected`,
        clickable: false
      }

    case 'absent':
      return {
        label: 'A',
        text: 'text-red-700',
        bg: 'bg-red-100 hover:bg-red-200',
        border: 'border-red-300',
        tooltip: `Day ${day} — Absent`,
        clickable: true
      }

    default:
      return {
        label: '—',
        text: 'text-gray-400',
        bg: 'bg-gray-50',
        border: 'border-gray-200',
        tooltip: `Day ${day} — No Data`,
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

  const { employeeName, day, month, year, detail, status, leaveRequest } = state
  const duration = detail ? calcDuration(detail.checkInTime, detail.checkOutTime) : '—'
  const dateLabel = formatDate(day, month, year)

  const statusCfg = getStatusDisplay(status, day)

  const isLeaveDay = status === 'paid-leave' || status === 'unpaid-leave' || leaveRequest
  const isAbsent = status === 'absent'
  const isPresent =
    status === 'day-shift' || status === 'night-shift' || status === 'permission' || status === 'half-day'

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center p-4' onClick={onClose}>
      <div className='absolute inset-0 bg-black/50 backdrop-blur-sm' />

      <div
        className='relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto'
        onClick={e => e.stopPropagation()}
      >
        {/* Header - Matching the leave request modal style */}
        <div className='sticky top-0 z-10 px-5 py-4 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-50 to-white rounded-t-2xl'>
          <div>
            <h3 className='text-base font-semibold text-gray-900'>Attendance Details</h3>
            <p className='text-xs text-gray-500 mt-0.5'>Review your attendance details</p>
          </div>
          <button
            onClick={onClose}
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
                <span className='text-blue-600 font-semibold text-lg'>{employeeName?.charAt(0).toUpperCase()}</span>
              </div>
              <div>
                <p className='font-semibold text-gray-900'>{employeeName}</p>
                <div className='flex items-center gap-2 mt-1'>
                  <CalendarDays className='w-3 h-3 text-gray-400' />
                  <p className='text-xs text-gray-500'>{dateLabel}</p>
                </div>
              </div>
            </div>
            <div className='flex gap-2 text-xs'>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
              >
                <CheckCircle2 className='w-3 h-3' />
                {getStatusLabel(status)}
              </span>
              {isLeaveDay && (
                <span className='px-2.5 py-1 bg-purple-100 text-purple-600 rounded-full font-semibold'>
                  {leaveRequest?.leaveType === 1 ? 'Paid Leave' : 'Unpaid Leave'}
                </span>
              )}
            </div>
          </div>

          {/* Present Day Content */}
          {isPresent && detail && (
            <>
              {/* Time Cards */}
              <div className='grid grid-cols-3 gap-3'>
                <div className='bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-center'>
                  <div className='flex items-center justify-center gap-1 text-emerald-600 mb-1'>
                    <LogIn className='w-3.5 h-3.5' />
                    <span className='text-[10px] font-semibold uppercase tracking-wider'>Check In</span>
                  </div>
                  <p className='text-sm font-bold text-emerald-800'>
                    {detail.checkInTime ? formatTime(detail.checkInTime) : '—'}
                  </p>
                </div>

                <div className='bg-blue-50 border border-blue-100 rounded-xl p-3 text-center'>
                  <div className='flex items-center justify-center gap-1 text-blue-600 mb-1'>
                    <Timer className='w-3.5 h-3.5' />
                    <span className='text-[10px] font-semibold uppercase tracking-wider'>Duration</span>
                  </div>
                  <p className='text-sm font-bold text-blue-800'>{duration}</p>
                </div>

                <div className='bg-orange-50 border border-orange-100 rounded-xl p-3 text-center'>
                  <div className='flex items-center justify-center gap-1 text-orange-600 mb-1'>
                    <LogOut className='w-3.5 h-3.5' />
                    <span className='text-[10px] font-semibold uppercase tracking-wider'>Check Out</span>
                  </div>
                  <p className='text-sm font-bold text-orange-800'>
                    {detail.checkOutTime ? formatTime(detail.checkOutTime) : '—'}
                  </p>
                </div>
              </div>

              {/* Photos */}
              {
                <div className='space-y-3'>
                  <div className='flex items-center gap-2'>
                    <Camera className='w-3.5 h-3.5 text-gray-500' />
                    <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider'>Attendance Photos</p>
                  </div>
                  <div className='grid grid-cols-2 gap-3'>
                    <AttendancePhoto src={detail.checkInPhoto ?? null} label='Check-in' />
                    <AttendancePhoto src={detail.checkOutPhoto ?? null} label='Check-out' />
                  </div>
                </div>
              }
            </>
          )}

          {/* Leave Day Content */}
          {isLeaveDay && leaveRequest && (
            <>
              <div className='rounded-xl border border-gray-200 bg-gray-50 p-4'>
                <p className='text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1'>Leave Reason</p>
                <p className='text-sm text-gray-700 leading-relaxed'>{leaveRequest.reason}</p>
              </div>

              <div className='grid grid-cols-2 gap-3'>
                <div className='bg-purple-50 border border-purple-100 rounded-xl p-3'>
                  <p className='text-xs font-semibold text-purple-700 uppercase tracking-wider mb-1'>Leave Type</p>
                  <p className='text-sm font-bold text-purple-800'>
                    {leaveRequest.leaveType === 1 ? 'Paid Leave' : 'Unpaid Leave'}
                  </p>
                </div>
                <div className='bg-indigo-50 border border-indigo-100 rounded-xl p-3'>
                  <p className='text-xs font-semibold text-indigo-700 uppercase tracking-wider mb-1'>Duration</p>
                  <p className='text-sm font-bold text-indigo-800'>{leaveRequest.numberOfDays} day(s)</p>
                </div>
              </div>
            </>
          )}

          {/* Absent Day Content */}
          {isAbsent && (
            <div className='bg-amber-50 rounded-xl p-4 border border-amber-100 text-center'>
              <p className='text-sm text-amber-800 mb-2'>No attendance recorded for this day</p>
            </div>
          )}

          {/* Note for partial data */}
          {isPresent && (!detail?.checkOutTime || !detail?.checkInTime) && (
            <div className='bg-blue-50 rounded-lg p-3 border border-blue-100'>
              <p className='text-xs text-blue-700'>
                ℹ️ {!detail?.checkInTime && 'Check-in time missing. '}
                {!detail?.checkOutTime && 'Check-out time missing. '}
                This attendance record is incomplete.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

//  GET status label
function getStatusLabel(status: AttendanceStatus) {
  switch (status) {
    case 'day-shift':
      return 'Day Shift'

    case 'night-shift':
      return 'Night Shift'

    case 'half-day':
      return 'Half Day'

    case 'permission':
      return 'Permission'

    case 'paid-leave':
      return 'Paid Leave'

    case 'leave-pending':
      return 'Leave Pending'

    case 'leave-rejected':
      return 'Leave Rejected'

    case 'absent':
      return 'Absent'

    default:
      return 'No Data'
  }
}

// ── Main Component ────────────────────────────────────────────────────────────

const Attendance = () => {
  const today = new Date()

  const [selectedMonth, setSelectedMonth] = useState(String(today.getMonth() + 1).padStart(2, '0'))
  const [selectedYear, setSelectedYear] = useState(String(today.getFullYear()))
  const [loading, setLoading] = useState(false)
  const [reportData, setReportData] = useState<AttendanceReport[]>([])
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([])
  const [attendanceLoading, setAttendanceLoading] = useState(false)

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
    employeeId: 0,
    day: 0,
    month: '',
    year: '',
    detail: null,
    status: 'none'
  })

  const [entryType, setEntryType] = useState<'attendance' | 'paid-leave' | 'unpaid-leave' | null>(null)

  const [leaveModal, setLeaveModal] = useState({
    open: false,
    employeeName: '',
    day: 0,
    month: '',
    year: '',
    leaveRequest: null as any
  })

  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 2025 }, (_, i) => 2026 + i)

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

  // ── Download Excel ────────────────────────────────────────────────────────

  //   const downloadExcel = async () => {
  //     if (reportData.length === 0) {
  //       toast.error('No data to download')
  //       return
  //     }
  //     setDownloading(true)
  //     try {
  //       const res = await fetch(`/api/attendance/download?month=${selectedMonth}&year=${selectedYear}`)
  //       if (!res.ok) throw new Error('Failed to download report')
  //       const blob = await res.blob()
  //       const url = window.URL.createObjectURL(blob)
  //       const a = document.createElement('a')
  //       a.href = url
  //       a.download = `attendance-report-${selectedYear}-${selectedMonth}.xlsx`
  //       document.body.appendChild(a)
  //       a.click()
  //       window.URL.revokeObjectURL(url)
  //       document.body.removeChild(a)
  //       toast.success('Report downloaded successfully')
  //     } catch {
  //       toast.error('Failed to download report')
  //     } finally {
  //       setDownloading(false)
  //     }
  //   }

  //  Handle Cell Click open modal
  const handleCellClick = (status: string, employee: AttendanceReport, day: number) => {
    const key = day.toString()

    const detail = employee.dailyDetails?.[key] ?? null
    const leaveRequest = employee.dailyLeaveRequests?.[key] ?? null

    // Attendance modal
    if (status === 'day-shift' || status === 'night-shift' || status === 'half-day' || status === 'permission') {
      setDayModal({
        open: true,
        employeeName: employee.employeeName,
        employeeId: employee.employeeId,
        day,
        month: selectedMonth,
        year: selectedYear,
        detail,
        status: status as AttendanceStatus,
        leaveRequest
      })

      return
    }

    // Leave modal
    if (status === 'leave-pending' || status === 'paid-leave' || status === 'unpaid-leave') {
      setLeaveModal({
        open: true,
        employeeName: employee.employeeName,
        day,
        month: selectedMonth,
        year: selectedYear,
        leaveRequest
      })

      return
    }
  }

  useEffect(() => {
    if (imageModal.open && imageModal.record) {
      const candidates = getAttendanceImageCandidates(imageModal.record)

      setCandidateIndex(0)
      setImageSrc(candidates.length > 0 ? candidates[0] : null)
    }
  }, [imageModal])

  useEffect(() => {
    if (selectedMonth && selectedYear) {
      fetchReport()
    }
  }, [selectedMonth, selectedYear])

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
      <div className='bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-4 mb-6'>
        <div className='flex flex-wrap items-center gap-6'>
          <div className='flex items-center gap-2 text-blue-600'>
            <Calendar className='w-5 h-5' />
            <span className='text-sm font-semibold'>Attendance Period</span>
          </div>
          {/* Month */}
          <div className='flex items-center gap-3'>
            <label className='text-sm font-medium text-gray-700 whitespace-nowrap'>Select Month:</label>

            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              className='min-w-[170px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 outline-none'
            >
              {MONTHS.map(month => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div className='flex items-center gap-3'>
            <label className='text-sm font-medium text-gray-700 whitespace-nowrap'>Select Year:</label>

            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              className='min-w-[120px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 outline-none'
            >
              {years.map(year => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Report Grid ── */}
      {reportData.length > 0 && (
        <div className='bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden'>
          {/* Legend */}
          <div className='px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center gap-5 text-xs text-gray-500 flex-wrap'>
            <span className='font-semibold text-gray-600'>Legend:</span>
            {[
              { label: 'DS = Day Shift', bg: 'bg-emerald-100', text: 'text-emerald-700' },
              { label: 'NS = Night Shift', bg: 'bg-violet-100', text: 'text-violet-700' },
              { label: 'HD = Half Day', bg: 'bg-amber-100', text: 'text-amber-700' },
              { label: 'PR = Permission', bg: 'bg-cyan-100', text: 'text-cyan-700' },
              { label: 'PL = Paid Leave', bg: 'bg-blue-100', text: 'text-blue-700' },
              { label: 'LP = Leave Pending', bg: 'bg-yellow-100', text: 'text-yellow-700' },
              { label: 'LR = Leave Rejected', bg: 'bg-rose-100', text: 'text-rose-700' },
              { label: 'A = Absent', bg: 'bg-red-100', text: 'text-red-700' },
              { label: '— = No Data', bg: 'bg-gray-100', text: 'text-gray-500' }
            ].map(({ label, bg, text }) => (
              <span
                key={label}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded ${bg} ${text} font-medium`}
              >
                {label}
              </span>
            ))}
            <span className='ml-auto text-gray-400 italic'>Click attendance cells to view details</span>
          </div>

          <div className='overflow-x-auto relative'>
            <table className='min-w-max text-sm' style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead className='bg-gray-50' style={{ position: 'sticky', top: 0, zIndex: 30 }}>
                <tr className='border-b border-gray-200'>
                  <th
                    className='px-4 py-3 sticky left-0 z-20 text-left font-semibold text-gray-600 border-r border-gray-200 text-xs uppercase tracking-wider'
                    style={{
                      minWidth: 52,
                      position: 'sticky',
                      left: 0,
                      backgroundColor: '#f9fafb'
                    }}
                  >
                    Sl.No
                  </th>
                  <th
                    className='px-4 py-3 sticky left-[52px] z-20 text-left font-semibold text-gray-600 border-r border-gray-200 text-xs uppercase tracking-wider'
                    style={{
                      minWidth: 160,
                      position: 'sticky',
                      left: '52px',
                      backgroundColor: '#f9fafb'
                    }}
                  >
                    Employee
                  </th>
                  <th
                    className='px-4 py-3 sticky left-[212px] z-20 text-left font-semibold text-gray-600 border-r border-gray-200 text-xs uppercase tracking-wider'
                    style={{
                      minWidth: 120,
                      position: 'sticky',
                      left: '212px',
                      backgroundColor: '#f9fafb'
                    }}
                  >
                    Phone
                  </th>
                  {dayNumbers.map(d => (
                    <th
                      key={d}
                      className='px-1 py-3 text-center font-semibold text-gray-500 border-r border-gray-200 text-xs'
                      style={{ minWidth: 40, backgroundColor: '#f9fafb' }}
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
                      style={{ minWidth: w, backgroundColor: '#f9fafb' }}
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
                  const rowBgColor = even ? '#ffffff' : '#f9fafb'

                  return (
                    <tr
                      key={emp.employeeId}
                      className={`border-b border-gray-100 ${even ? 'hover:bg-blue-50/50' : 'hover:bg-blue-50/50'}`}
                      style={{ backgroundColor: rowBgColor }}
                    >
                      <td
                        className='px-4 py-2.5 sticky left-0 z-20 text-gray-500 text-xs font-medium'
                        style={{
                          minWidth: 52,
                          position: 'sticky',
                          left: 0,
                          backgroundColor: rowBgColor,
                          borderRight: '1px solid #f3f4f6'
                        }}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className='px-4 py-2.5 sticky left-[52px] z-20 font-medium text-gray-900 text-sm'
                        style={{
                          minWidth: 160,
                          position: 'sticky',
                          left: '52px',
                          backgroundColor: rowBgColor,
                          borderRight: '1px solid #f3f4f6'
                        }}
                      >
                        {emp.employeeName}
                      </td>
                      <td
                        className='px-4 py-2.5 sticky left-[212px] z-20 text-gray-600 text-xs'
                        style={{
                          minWidth: 120,
                          position: 'sticky',
                          left: '212px',
                          backgroundColor: rowBgColor,
                          borderRight: '1px solid #f3f4f6'
                        }}
                      >
                        {emp.employeePhone || '—'}
                      </td>

                      {dayNumbers.map(day => {
                        const key = day.toString()
                        const status = emp.dailyStatus[key] ?? 'none'
                        const display = getStatusDisplay(status, day)

                        return (
                          <td
                            key={`${emp.employeeId}-${day}`}
                            className='px-1 py-2.5 text-center'
                            style={{ minWidth: 40, borderRight: '1px solid #f3f4f6' }}
                          >
                            <button
                              onClick={() => {
                                handleCellClick(status, emp, day)
                              }}
                              disabled={!display.clickable}
                              title={display.tooltip}
                              className={`
                      w-7 h-7 rounded text-xs font-bold border transition-all duration-150
                      ${display.bg} ${display.text} ${display.border}
                      ${display.clickable ? 'cursor-pointer hover:scale-110 hover:shadow-sm active:scale-95' : 'cursor-default opacity-60'}
                    `}
                            >
                              {display.label}
                            </button>
                          </td>
                        )
                      })}

                      <td
                        className='px-3 py-2.5 text-center font-semibold text-emerald-700 text-sm'
                        style={{ borderRight: '1px solid #f3f4f6' }}
                      >
                        {emp.presentDays}
                      </td>
                      <td
                        className='px-3 py-2.5 text-center font-semibold text-red-600 text-sm'
                        style={{ borderRight: '1px solid #f3f4f6' }}
                      >
                        {emp.absentDays}
                      </td>
                      <td
                        className='px-3 py-2.5 text-center font-semibold text-amber-600 text-sm'
                        style={{ borderRight: '1px solid #f3f4f6' }}
                      >
                        {emp.halfDays}
                      </td>
                      <td
                        className='px-3 py-2.5 text-center text-gray-700 text-sm'
                        style={{ borderRight: '1px solid #f3f4f6' }}
                      >
                        {hours}h
                      </td>
                      <td className='px-3 py-2.5 text-center' style={{ borderRight: '1px solid #f3f4f6' }}>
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
                      <td
                        className='px-3 py-2.5 text-right text-sm text-gray-700'
                        style={{ borderRight: '1px solid #f3f4f6' }}
                      >
                        ₹{formatNumber(emp.monthlySalary, 2)}
                      </td>
                      <td
                        className='px-3 py-2.5 text-right text-sm text-red-600'
                        style={{ borderRight: '1px solid #f3f4f6' }}
                      >
                        ₹{formatNumber(emp.deduction, 2)}
                      </td>
                      <td className='px-3 py-2.5 text-right text-sm font-semibold text-gray-900'>
                        ₹{formatNumber(emp.payableSalary, 2)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>

              <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 30 }}>
                <tr className='bg-gray-100 border-t-2 border-gray-300'>
                  <td
                    colSpan={3}
                    className='px-4 py-2.5 text-xs font-bold text-gray-600 uppercase tracking-wider'
                    style={{
                      position: 'sticky',
                      left: 0,
                      backgroundColor: '#f3f4f6',
                      borderRight: '1px solid #d1d5db'
                    }}
                  >
                    Summary
                  </td>
                  {dayNumbers.map(d => (
                    <td
                      key={`s-${d}`}
                      className='px-1 py-2.5 text-center text-xs text-gray-400'
                      style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                    >
                      —
                    </td>
                  ))}
                  <td
                    className='px-3 py-2.5 text-center text-sm font-bold text-emerald-700'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    {reportData.reduce((s, e) => s + e.presentDays, 0)}
                  </td>
                  <td
                    className='px-3 py-2.5 text-center text-sm font-bold text-red-600'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    {reportData.reduce((s, e) => s + e.absentDays, 0)}
                  </td>
                  <td
                    className='px-3 py-2.5 text-center text-sm font-bold text-amber-600'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    {reportData.reduce((s, e) => s + e.halfDays, 0)}
                  </td>
                  <td
                    className='px-3 py-2.5 text-center text-sm font-bold text-gray-700'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    {formatNumber(
                      reportData.reduce((s, e) => s + parseFloat(formatNumber(e.totalWorkingHours)), 0),
                      1
                    )}
                    h
                  </td>
                  <td
                    className='px-3 py-2.5 text-center text-sm font-bold text-gray-700'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    {formatNumber(
                      reportData.reduce((s, e) => s + parseFloat(formatNumber(e.attendanceRate)), 0) /
                        reportData.length,
                      1
                    )}
                    %
                  </td>
                  <td
                    className='px-3 py-2.5 text-right text-sm font-bold text-gray-700'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    ₹
                    {formatNumber(
                      reportData.reduce((s, e) => s + (e.monthlySalary || 0), 0),
                      2
                    )}
                  </td>
                  <td
                    className='px-3 py-2.5 text-right text-sm font-bold text-red-600'
                    style={{ borderRight: '1px solid #e5e7eb', backgroundColor: '#f3f4f6' }}
                  >
                    ₹
                    {formatNumber(
                      reportData.reduce((s, e) => s + (e.deduction || 0), 0),
                      2
                    )}
                  </td>
                  <td
                    className='px-3 py-2.5 text-right text-sm font-bold text-gray-900'
                    style={{ backgroundColor: '#f3f4f6' }}
                  >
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
    </div>
  )
}

export default Attendance
