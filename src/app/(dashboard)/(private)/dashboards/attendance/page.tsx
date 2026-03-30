// 'use client'

// import { useState } from 'react'
// import { toast } from 'react-toastify'
// import { Download, Calendar, Loader2, ChevronLeft, ChevronRight } from 'lucide-react'

// interface AttendanceReport {
//     employeeId: number
//     employeeName: string
//     employeePhone: string
//     presentDays: number
//     absentDays: number
//     halfDays: number
//     totalWorkingHours: number | string
//     attendanceRate: number | string
//     dailyStatus: { [key: string]: 'present' | 'absent' | 'half-day' }
// }

// const Attendance = () => {
//     const [selectedMonth, setSelectedMonth] = useState('')
//     const [selectedYear, setSelectedYear] = useState('')
//     const [loading, setLoading] = useState(false)
//     const [downloading, setDownloading] = useState(false)
//     const [reportData, setReportData] = useState<AttendanceReport[]>([])

//     const currentYear = new Date().getFullYear()

//     const years = Array.from({ length: currentYear - 2025 }, (_, i) => 2026 + i)
//     const months = [
//         { value: '01', label: 'January', days: 31 },
//         { value: '02', label: 'February', days: 28 },
//         { value: '03', label: 'March', days: 31 },
//         { value: '04', label: 'April', days: 30 },
//         { value: '05', label: 'May', days: 31 },
//         { value: '06', label: 'June', days: 30 },
//         { value: '07', label: 'July', days: 31 },
//         { value: '08', label: 'August', days: 31 },
//         { value: '09', label: 'September', days: 30 },
//         { value: '10', label: 'October', days: 31 },
//         { value: '11', label: 'November', days: 30 },
//         { value: '12', label: 'December', days: 31 }
//     ]

//     // Helper function to check if a year is leap year
//     const isLeapYear = (year: number) => {
//         return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
//     }

//     // Get number of days in a month considering leap year
//     const getDaysInMonth = (month: string, year: string) => {
//         const monthIndex = parseInt(month) - 1
//         const yearNum = parseInt(year)

//         if (month === '02' && isLeapYear(yearNum)) {
//             return 29
//         }

//         return months[monthIndex]?.days || 31
//     }

//     // Helper function to safely format numbers
//     const formatNumber = (value: number | string, decimals: number = 1): string => {
//         const num = typeof value === 'string' ? parseFloat(value) : value
//         if (isNaN(num)) return '0'
//         return num.toFixed(decimals)
//     }

//     // Fetch attendance report
//     const fetchReport = async () => {
//         if (!selectedMonth || !selectedYear) {
//             toast.error('Please select month and year')
//             return
//         }

//         setLoading(true)
//         try {
//             const response = await fetch(
//                 `/api/attendance/report?month=${selectedMonth}&year=${selectedYear}`
//             )

//             if (!response.ok) {
//                 const error = await response.json()
//                 throw new Error(error.message || 'Failed to fetch report')
//             }

//             const data = await response.json()
//             setReportData(data)

//             if (data.length === 0) {
//                 toast.info('No attendance records found for this period')
//             } else {
//                 toast.success(`Found ${data.length} employee records`)
//             }
//         } catch (error: any) {
//             console.error('Error fetching report:', error)
//             toast.error(error.message || 'Failed to fetch report data')
//         } finally {
//             setLoading(false)
//         }
//     }

//     // Download Excel report
//     const downloadExcel = async () => {
//         if (reportData.length === 0) {
//             toast.error('No data to download')
//             return
//         }

//         setDownloading(true)
//         try {
//             const response = await fetch(
//                 `/api/attendance/download?month=${selectedMonth}&year=${selectedYear}`
//             )

//             if (!response.ok) {
//                 throw new Error('Failed to download report')
//             }

//             const blob = await response.blob()
//             const url = window.URL.createObjectURL(blob)
//             const a = document.createElement('a')
//             a.href = url
//             a.download = `attendance-report-${selectedYear}-${selectedMonth}.xlsx`
//             document.body.appendChild(a)
//             a.click()
//             window.URL.revokeObjectURL(url)
//             document.body.removeChild(a)

//             toast.success('Report downloaded successfully')
//         } catch (error) {
//             console.error('Error downloading report:', error)
//             toast.error('Failed to download report')
//         } finally {
//             setDownloading(false)
//         }
//     }

//     // Get status display (no weekend handling - all days are working days)
//     const getStatusDisplay = (status: string, dayNumber: number) => {
//         switch (status) {
//             case 'present':
//                 return {
//                     status: 'P',
//                     textColor: 'text-green-700',
//                     bgColor: 'bg-green-100',
//                     tooltip: `Day ${dayNumber} - Present`
//                 }
//             case 'half-day':
//                 return {
//                     status: 'H',
//                     textColor: 'text-yellow-700',
//                     bgColor: 'bg-yellow-100',
//                     tooltip: `Day ${dayNumber} - Half Day`
//                 }
//             case 'absent':
//                 return {
//                     status: 'A',
//                     textColor: 'text-red-700',
//                     bgColor: 'bg-red-100',
//                     tooltip: `Day ${dayNumber} - Absent`
//                 }
//             default:
//                 return {
//                     status: '-',
//                     textColor: 'text-gray-400',
//                     bgColor: 'bg-gray-100',
//                     tooltip: `Day ${dayNumber} - No data`
//                 }
//         }
//     }

//     const daysInMonth = selectedMonth && selectedYear ? getDaysInMonth(selectedMonth, selectedYear) : 31
//     const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1)

//     return (
//         <div className='p-6 bg-gray-100 min-h-screen'>
//             <div className='mb-8'>
//                 <h1 className='text-2xl font-bold text-gray-800 mb-2'>Employee Attendance Report</h1>
//                 <p className='text-gray-600'>View and download monthly attendance reports</p>
//             </div>

//             {/* Filters */}
//             <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
//                 <div className='grid grid-cols-1 md:grid-cols-4 gap-4'>
//                     <div>
//                         <label className='block text-sm font-medium text-gray-700 mb-2'>
//                             Month <span className='text-red-500'>*</span>
//                         </label>
//                         <select
//                             value={selectedMonth}
//                             onChange={e => setSelectedMonth(e.target.value)}
//                             className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none'
//                         >
//                             <option value=''>Select month...</option>
//                             {months.map(month => (
//                                 <option key={month.value} value={month.value}>
//                                     {month.label}
//                                 </option>
//                             ))}
//                         </select>
//                     </div>

//                     <div>
//                         <label className='block text-sm font-medium text-gray-700 mb-2'>
//                             Year <span className='text-red-500'>*</span>
//                         </label>
//                         <select
//                             value={selectedYear}
//                             onChange={e => setSelectedYear(e.target.value)}
//                             className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none'
//                         >
//                             <option value=''>Select year...</option>
//                             {years.map(year => (
//                                 <option key={year} value={year}>
//                                     {year}
//                                 </option>
//                             ))}
//                         </select>
//                     </div>

//                     <div className='flex items-end'>
//                         <button
//                             onClick={fetchReport}
//                             disabled={loading || !selectedMonth || !selectedYear}
//                             className='w-full px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors'
//                         >
//                             {loading ? (
//                                 <>
//                                     <Loader2 className='w-4 h-4 animate-spin' />
//                                     Loading...
//                                 </>
//                             ) : (
//                                 'Generate Report'
//                             )}
//                         </button>
//                     </div>

//                     {reportData.length > 0 && (
//                         <div className='flex items-end'>
//                             <button
//                                 onClick={downloadExcel}
//                                 disabled={downloading}
//                                 className='w-full px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors'
//                             >
//                                 {downloading ? (
//                                     <>
//                                         <Loader2 className='w-4 h-4 animate-spin' />
//                                         Downloading...
//                                     </>
//                                 ) : (
//                                     <>
//                                         <Download className='w-4 h-4' />
//                                         Download Excel
//                                     </>
//                                 )}
//                             </button>
//                         </div>
//                     )}
//                 </div>
//             </div>

//             {/* Excel-like Table with Horizontal Scroll */}
//             {reportData.length > 0 && (
//                 <div className='bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200'>
//                     <div className='overflow-x-auto' style={{ maxWidth: '100%' }}>
//                         <table className='min-w-max border-collapse'>
//                             {/* Header */}
//                             <thead className='bg-gray-100 sticky top-0'>
//                                 {/* Main Header Row */}
//                                 <tr className='border-b border-gray-300'>
//                                     <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700 border-r border-gray-300 sticky left-0 bg-gray-100 z-10' style={{ minWidth: '80px' }}>
//                                         S.No
//                                     </th>
//                                     <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700 border-r border-gray-300 sticky left-[80px] bg-gray-100 z-10' style={{ minWidth: '150px' }}>
//                                         Employee Name
//                                     </th>
//                                     <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700 border-r border-gray-300' style={{ minWidth: '120px' }}>
//                                         Phone
//                                     </th>
//                                     {dayNumbers.map(day => (
//                                         <th key={`day-${day}`} className='px-2 py-3 text-center text-xs font-semibold text-gray-700 border-r border-gray-300' style={{ minWidth: '45px' }}>
//                                             {day}
//                                         </th>
//                                     ))}
//                                     <th className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300' style={{ minWidth: '80px' }}>
//                                         Present
//                                     </th>
//                                     <th className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300' style={{ minWidth: '80px' }}>
//                                         Absent
//                                     </th>
//                                     <th className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300' style={{ minWidth: '80px' }}>
//                                         Half Days
//                                     </th>
//                                     <th className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300' style={{ minWidth: '100px' }}>
//                                         Hours
//                                     </th>
//                                     <th className='px-3 py-3 text-center text-sm font-semibold text-gray-700' style={{ minWidth: '100px' }}>
//                                         Rate
//                                     </th>
//                                 </tr>
//                             </thead>

//                             {/* Body */}
//                             <tbody>
//                                 {reportData.map((employee, index) => {
//                                     const totalWorkingHours = formatNumber(employee.totalWorkingHours, 1)
//                                     const attendanceRate = formatNumber(employee.attendanceRate, 1)
//                                     const isEven = index % 2 === 0

//                                     return (
//                                         <tr key={employee.employeeId} className={`border-b border-gray-200 ${isEven ? 'bg-white' : 'bg-gray-50'} hover:bg-blue-50 transition-colors`}>
//                                             <td className='px-4 py-2 text-sm text-gray-900 border-r border-gray-200 sticky left-0 bg-inherit font-medium' style={{ minWidth: '80px' }}>
//                                                 {index + 1}
//                                             </td>
//                                             <td className='px-4 py-2 text-sm font-medium text-gray-900 border-r border-gray-200 sticky left-[80px] bg-inherit' style={{ minWidth: '150px' }}>
//                                                 {employee.employeeName}
//                                             </td>
//                                             <td className='px-4 py-2 text-sm text-gray-600 border-r border-gray-200' style={{ minWidth: '120px' }}>
//                                                 {employee.employeePhone}
//                                             </td>
//                                             {dayNumbers.map(day => {
//                                                 const dayNumber = day.toString()
//                                                 const status = employee.dailyStatus[dayNumber] || 'absent'
//                                                 const display = getStatusDisplay(status, day)

//                                                 return (
//                                                     <td key={`${employee.employeeId}-day-${day}`} className='px-2 py-2 text-center border-r border-gray-200'>
//                                                         <div
//                                                             className={`
//                                                                 inline-flex items-center justify-center
//                                                                 w-8 h-8 rounded
//                                                                 text-xs font-semibold
//                                                                 transition-all duration-200
//                                                                 ${display.bgColor}
//                                                                 ${display.textColor}
//                                                                 cursor-help
//                                                                 hover:scale-105
//                                                             `}
//                                                             title={display.tooltip}
//                                                         >
//                                                             {display.status}
//                                                         </div>
//                                                     </td>
//                                                 )
//                                             })}
//                                             <td className='px-3 py-2 text-center text-sm font-semibold text-green-700 border-r border-gray-200'>
//                                                 {employee.presentDays}
//                                             </td>
//                                             <td className='px-3 py-2 text-center text-sm font-semibold text-red-700 border-r border-gray-200'>
//                                                 {employee.absentDays}
//                                             </td>
//                                             <td className='px-3 py-2 text-center text-sm font-semibold text-yellow-700 border-r border-gray-200'>
//                                                 {employee.halfDays}
//                                             </td>
//                                             <td className='px-3 py-2 text-center text-sm text-gray-700 border-r border-gray-200'>
//                                                 {totalWorkingHours}
//                                             </td>
//                                             <td className='px-3 py-2 text-center'>
//                                                 <span className={`
//                                                     inline-flex px-2 py-1 rounded text-xs font-semibold
//                                                     ${parseFloat(attendanceRate) >= 75
//                                                         ? 'bg-green-100 text-green-800'
//                                                         : parseFloat(attendanceRate) >= 50
//                                                             ? 'bg-yellow-100 text-yellow-800'
//                                                             : 'bg-red-100 text-red-800'
//                                                     }
//                                                 `}>
//                                                     {attendanceRate}%
//                                                 </span>
//                                             </td>
//                                         </tr>
//                                     )
//                                 })}
//                             </tbody>

//                             {/* Footer with Summary */}
//                             {reportData.length > 0 && (
//                                 <tfoot className='bg-gray-100 border-t-2 border-gray-300'>
//                                     <tr>
//                                         <td colSpan={3} className='px-4 py-2 text-sm font-semibold text-gray-700 border-r border-gray-300 sticky left-0 bg-gray-100'>
//                                             Summary
//                                         </td>
//                                         {dayNumbers.map(day => (
//                                             <td key={`summary-${day}`} className='px-2 py-2 text-center text-xs text-gray-600 border-r border-gray-300'>
//                                                 -
//                                             </td>
//                                         ))}
//                                         <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
//                                             {reportData.reduce((sum, emp) => sum + emp.presentDays, 0)}
//                                         </td>
//                                         <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
//                                             {reportData.reduce((sum, emp) => sum + emp.absentDays, 0)}
//                                         </td>
//                                         <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
//                                             {reportData.reduce((sum, emp) => sum + emp.halfDays, 0)}
//                                         </td>
//                                         <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
//                                             {formatNumber(reportData.reduce((sum, emp) => sum + parseFloat(formatNumber(emp.totalWorkingHours)), 0), 1)}
//                                         </td>
//                                         <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700'>
//                                             {formatNumber(reportData.reduce((sum, emp) => sum + parseFloat(formatNumber(emp.attendanceRate)), 0) / reportData.length, 1)}%
//                                         </td>
//                                     </tr>
//                                 </tfoot>
//                             )}
//                         </table>
//                     </div>

//                     {/* Scroll Indicator */}
//                     <div className='bg-gray-50 px-4 py-2 text-xs text-gray-500 border-t border-gray-200 flex items-center justify-between'>
//                         <span>{reportData.length} employees</span>
//                         <span className='flex items-center gap-2'>
//                             <ChevronLeft className='w-3 h-3' />
//                             Scroll horizontally to view all days
//                             <ChevronRight className='w-3 h-3' />
//                         </span>
//                         <span>{daysInMonth} days in {months.find(m => m.value === selectedMonth)?.label} {selectedYear}</span>
//                     </div>
//                 </div>
//             )}

//             {/* Empty State */}
//             {!loading && reportData.length === 0 && selectedMonth && selectedYear && (
//                 <div className='bg-white rounded-lg shadow-md p-12 text-center'>
//                     <div className='text-gray-400 mb-4'>
//                         <Calendar className='w-16 h-16 mx-auto' />
//                     </div>
//                     <h3 className='text-lg font-medium text-gray-900 mb-2'>No Data Found</h3>
//                     <p className='text-gray-500'>No attendance records found for {months.find(m => m.value === selectedMonth)?.label} {selectedYear}</p>
//                 </div>
//             )}
//         </div>
//     )
// }

// export default Attendance


'use client'

import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { Download, Calendar, Loader2, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'

interface AttendanceReport {
    employeeId: number
    employeeName: string
    employeePhone: string
    presentDays: number
    absentDays: number
    halfDays: number
    totalWorkingHours: number | string
    attendanceRate: number | string
    dailyStatus: { [key: string]: 'present' | 'absent' | 'half-day' }
}

type AttendanceRecord = {
    id: number
    employeeName: string
    checkinTime: string
    checkoutTime: string | null
}

const Attendance = () => {
    const { user } = useAuth()
    const isAdmin = user?.role === 'ADMIN'
    const [selectedMonth, setSelectedMonth] = useState('')
    const [selectedYear, setSelectedYear] = useState('')
    const [loading, setLoading] = useState(false)
    const [downloading, setDownloading] = useState(false)
    const [reportData, setReportData] = useState<AttendanceReport[]>([])
    const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([])
    const [attendanceLoading, setAttendanceLoading] = useState<boolean>(false)
    const [deleteModal, setDeleteModal] = useState<AttendanceRecord | null>(null)
    const [modalType, setModalType] = useState<string | null>(null)
    const [showModal, setShowModal] = useState(false)
    const [timeInput, setTimeInput] = useState<string>('')

    const currentYear = new Date().getFullYear()

    const years = Array.from({ length: currentYear - 2025 }, (_, i) => 2026 + i)
    const months = [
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

    // Helper function to check if a year is leap year
    const isLeapYear = (year: number) => {
        return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    }
    const toTimeInputValue = (timeString?: string | null) => {
        if (!timeString) return ''

        const date = new Date(timeString)

        const hours = String(date.getHours()).padStart(2, '0')
        const minutes = String(date.getMinutes()).padStart(2, '0')

        return `${hours}:${minutes}` // ✅ required format
    }

    // Get number of days in a month considering leap year
    const getDaysInMonth = (month: string, year: string) => {
        const monthIndex = parseInt(month) - 1
        const yearNum = parseInt(year)

        if (month === '02' && isLeapYear(yearNum)) {
            return 29
        }

        return months[monthIndex]?.days || 31
    }

    // Helper function to safely format numbers
    const formatNumber = (value: number | string, decimals: number = 1): string => {
        const num = typeof value === 'string' ? parseFloat(value) : value
        if (isNaN(num)) return '0'
        return num.toFixed(decimals)
    }

    // Fetch today's attendance data for the table
    const fetchAttendanceData = async () => {
        setLoading(true)
        try {
            const response = await fetch(`/api/attendance/today?month=${selectedMonth}&year=${selectedYear}`)

            if (!response.ok) {
                throw new Error('Failed to fetch attendance data')
            }

            const data = await response.json()
            setAttendanceList(data.attendanceData || [])
        } catch (error) {
            console.error('Error fetching attendance:', error)
            toast.error('Failed to fetch attendance data')
        } finally {
            setLoading(false)
        }
    }
    // Fetch attendance report
    const fetchReport = async () => {
        if (!selectedMonth || !selectedYear) {
            toast.error('Please select month and year')
            return
        }

        setLoading(true)
        try {
            const response = await fetch(`/api/attendance/report?month=${selectedMonth}&year=${selectedYear}`)

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.message || 'Failed to fetch report')
            }

            const data = await response.json()

            setReportData(data.reportData)

            if (data.reportData.length === 0) {
                toast.info('No attendance records found for this period')
            } else {
                toast.success(`Found ${data.reportData.length} employee records`)
            }
        } catch (error: any) {
            console.error('Error fetching report:', error)
            toast.error(error.message || 'Failed to fetch report data')
        } finally {
            setLoading(false)
        }
    }

    // Convert HH:mm → ISO using checkin date
    const convertToISO = (time: string, baseDate: string) => {
        const date = new Date(baseDate)

        const [hours, minutes] = time.split(':').map(Number)

        date.setHours(hours)
        date.setMinutes(minutes)
        date.setSeconds(0)
        date.setMilliseconds(0)

        return date.toISOString()
    }

    // Handle delete checkout time
    const handleDeleteCheckout = async () => {
        if (!deleteModal) return

        try {
            const response = await fetch(`/api/attendance/${deleteModal.id}/checkout`, {
                method: 'DELETE'
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || 'Failed to delete checkout time')
            }

            // ✅ Optimistic update
            setAttendanceList(prev =>
                prev.map(r =>
                    r.id === deleteModal.id
                        ? {
                            ...r,
                            checkoutTime: null
                        }
                        : r
                )
            )

            toast.success(`Checkout removed for ${deleteModal.employeeName}`)

            await fetchAttendanceData()

            setDeleteModal(null)
        } catch (error: any) {
            console.error(error)
            toast.error(error.message || 'Failed to delete checkout time')
        }
    }

    // Format time for display
    const formatTime = (timeString?: string | null) => {
        if (!timeString) return null

        const date = new Date(timeString)

        return date.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        })
    }
    useEffect(() => {
        fetchAttendanceData()
    }, [])
    // Download Excel report
    const downloadExcel = async () => {
        if (reportData.length === 0) {
            toast.error('No data to download')
            return
        }

        setDownloading(true)
        try {
            const response = await fetch(`/api/attendance/download?month=${selectedMonth}&year=${selectedYear}`)

            if (!response.ok) {
                throw new Error('Failed to download report')
            }

            const blob = await response.blob()
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `attendance-report-${selectedYear}-${selectedMonth}.xlsx`
            document.body.appendChild(a)
            a.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(a)

            toast.success('Report downloaded successfully')
        } catch (error) {
            console.error('Error downloading report:', error)
            toast.error('Failed to download report')
        } finally {
            setDownloading(false)
        }
    }

    // Get status display (no weekend handling - all days are working days)
    const getStatusDisplay = (status: string, dayNumber: number) => {
        switch (status) {
            case 'present':
                return {
                    status: 'P',
                    textColor: 'text-green-700',
                    bgColor: 'bg-green-100',
                    tooltip: `Day ${dayNumber} - Present`
                }
            case 'half-day':
                return {
                    status: 'H',
                    textColor: 'text-yellow-700',
                    bgColor: 'bg-yellow-100',
                    tooltip: `Day ${dayNumber} - Half Day`
                }
            case 'absent':
                return {
                    status: 'A',
                    textColor: 'text-red-700',
                    bgColor: 'bg-red-100',
                    tooltip: `Day ${dayNumber} - Absent`
                }
            case 'none':
                return {
                    status: '-',
                    textColor: 'text-gray-400',
                    bgColor: 'bg-gray-100',
                    tooltip: `Day ${dayNumber} - No data`
                }
            default:
                return {
                    status: '-',
                    textColor: 'text-gray-400',
                    bgColor: 'bg-gray-100',
                    tooltip: `Day ${dayNumber} - No data`
                }
        }
    }

    const daysInMonth = selectedMonth && selectedYear ? getDaysInMonth(selectedMonth, selectedYear) : 31
    const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1)

    const handleCardClick = (type: any) => {
        setModalType(type)
        setShowModal(true)
    }

    return (
        <div className='p-6 bg-gray-100 min-h-screen'>
            {/* Table above filters */}
            <div className='bg-white rounded-lg shadow-md overflow-hidden mb-6'>
                <div className='px-6 py-4 border-b border-gray-200 bg-gray-50'>
                    <h3 className='text-sm font-medium text-gray-700'>
                        Today's Attendance{'  -  '}
                        {(() => {
                            const date = new Date()
                            return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`
                        })()}
                    </h3>
                </div>
                {attendanceLoading && <div className='p-8 text-center text-gray-500'>Loading attendance data...</div>}
                {!attendanceLoading && attendanceList.length === 0 && (
                    <div className='p-8 text-center text-gray-500'>No attendance records for today</div>
                )}
                {!attendanceLoading && attendanceList.length > 0 && (
                    <div className='overflow-x-auto'>
                        <table className='min-w-full border-collapse'>
                            <thead className='bg-gray-50'>
                                <tr className='border-b border-gray-200'>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Sl.No
                                    </th>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Employee Name
                                    </th>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Checkin Time
                                    </th>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Checkout Time
                                    </th>
                                </tr>
                            </thead>
                            <tbody className='bg-white divide-y divide-gray-200'>
                                {attendanceList.map((record, index) => (
                                    <tr key={record.id} className='hover:bg-gray-50'>
                                        <td className='px-6 py-4 text-sm text-gray-900'>{index + 1}</td>
                                        <td className='px-6 py-4 text-sm font-medium text-gray-900'>{record.employeeName}</td>
                                        <td className='px-6 py-4 text-sm text-gray-600'>{formatTime(record.checkinTime)}</td>
                                        <td className='px-6 py-4 text-sm text-gray-600'>
                                            <div className='flex items-center gap-3'>
                                                <span className={!record.checkoutTime ? 'text-yellow-600' : ''}>
                                                    {formatTime(record.checkoutTime) || 'Not checked out'}
                                                </span>

                                                {/* Delete Button - Only show if checkout time exists */}
                                                {record.checkoutTime && (
                                                    <button
                                                        onClick={e => {
                                                            e.stopPropagation()
                                                            setDeleteModal(record)
                                                        }}
                                                        className={`flex items-center gap-1 text-sm font-medium transition-colors ${!isAdmin ? 'text-gray-400 cursor-not-allowed' : 'text-red-600 hover:text-red-800'
                                                            }`}
                                                        disabled={!isAdmin}
                                                    >
                                                        <svg
                                                            className={`w-4 h-4 ${!isAdmin ? 'opacity-50' : ''}`}
                                                            fill='none'
                                                            stroke='currentColor'
                                                            viewBox='0 0 24 24'
                                                        >
                                                            <path
                                                                strokeLinecap='round'
                                                                strokeLinejoin='round'
                                                                strokeWidth={2}
                                                                d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'
                                                            />
                                                        </svg>
                                                        Delete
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

            {/* Delete Checkout Time Modal */}
            {deleteModal && (
                <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50'>
                    <div className='bg-white rounded-lg p-6 max-w-md w-full mx-4'>
                        <h3 className='text-lg font-medium text-gray-900 mb-4'>Confirm Delete</h3>

                        <p className='text-sm text-gray-600 mb-6'>
                            Remove checkout for <span className='font-semibold'>{deleteModal.employeeName}</span>?
                        </p>

                        <div className='flex gap-3'>
                            <button
                                onClick={handleDeleteCheckout}
                                className='flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700'
                            >
                                Delete
                            </button>

                            <button
                                onClick={() => setDeleteModal(null)}
                                className='flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300'
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
                <div className='grid grid-cols-1 md:grid-cols-4 gap-4'>
                    <div>
                        <label className='block text-sm font-medium text-gray-700 mb-2'>
                            Month <span className='text-red-500'>*</span>
                        </label>
                        <select
                            value={selectedMonth}
                            onChange={e => setSelectedMonth(e.target.value)}
                            className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none'
                        >
                            <option value=''>Select month...</option>
                            {months.map(month => (
                                <option key={month.value} value={month.value}>
                                    {month.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className='block text-sm font-medium text-gray-700 mb-2'>
                            Year <span className='text-red-500'>*</span>
                        </label>
                        <select
                            value={selectedYear}
                            onChange={e => setSelectedYear(e.target.value)}
                            className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none'
                        >
                            <option value=''>Select year...</option>
                            {years.map(year => (
                                <option key={year} value={year}>
                                    {year}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className='flex items-end'>
                        <button
                            onClick={fetchReport}
                            disabled={loading || !selectedMonth || !selectedYear}
                            className='w-full px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors'
                        >
                            {loading ? (
                                <>
                                    <Loader2 className='w-4 h-4 animate-spin' />
                                    Loading...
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
                                className='w-full px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors'
                            >
                                {downloading ? (
                                    <>
                                        <Loader2 className='w-4 h-4 animate-spin' />
                                        Downloading...
                                    </>
                                ) : (
                                    <>
                                        <Download className='w-4 h-4' />
                                        Download Excel
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Excel-like Table with Horizontal Scroll */}
            {reportData.length > 0 && (
                <div className='bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200'>
                    <div className='overflow-x-auto' style={{ maxWidth: '100%' }}>
                        <table className='min-w-max border-collapse'>
                            {/* Header */}
                            <thead className='bg-gray-100 sticky top-0'>
                                {/* Main Header Row */}
                                <tr className='border-b border-gray-300'>
                                    <th
                                        className='px-4 py-3 text-left text-sm font-semibold text-gray-700 border-r border-gray-300 sticky left-0 bg-gray-100 z-10'
                                        style={{ minWidth: '80px' }}
                                    >
                                        S.No
                                    </th>
                                    <th
                                        className='px-4 py-3 text-left text-sm font-semibold text-gray-700 border-r border-gray-300 sticky left-[80px] bg-gray-100 z-10'
                                        style={{ minWidth: '150px' }}
                                    >
                                        Employee Name
                                    </th>
                                    <th
                                        className='px-4 py-3 text-left text-sm font-semibold text-gray-700 border-r border-gray-300'
                                        style={{ minWidth: '120px' }}
                                    >
                                        Phone
                                    </th>
                                    {dayNumbers.map(day => (
                                        <th
                                            key={`day-${day}`}
                                            className='px-2 py-3 text-center text-xs font-semibold text-gray-700 border-r border-gray-300'
                                            style={{ minWidth: '45px' }}
                                        >
                                            {day}
                                        </th>
                                    ))}
                                    <th
                                        className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'
                                        style={{ minWidth: '80px' }}
                                    >
                                        Present
                                    </th>
                                    <th
                                        className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'
                                        style={{ minWidth: '80px' }}
                                    >
                                        Absent
                                    </th>
                                    <th
                                        className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'
                                        style={{ minWidth: '80px' }}
                                    >
                                        Half Days
                                    </th>
                                    <th
                                        className='px-3 py-3 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'
                                        style={{ minWidth: '100px' }}
                                    >
                                        Hours
                                    </th>
                                    <th
                                        className='px-3 py-3 text-center text-sm font-semibold text-gray-700'
                                        style={{ minWidth: '100px' }}
                                    >
                                        Rate
                                    </th>
                                </tr>
                            </thead>

                            {/* Body */}
                            <tbody>
                                {reportData.map((employee, index) => {
                                    const totalWorkingHours = formatNumber(employee.totalWorkingHours, 1)
                                    const attendanceRate = formatNumber(employee.attendanceRate, 1)
                                    const isEven = index % 2 === 0

                                    return (
                                        <tr
                                            key={employee.employeeId}
                                            className={`border-b border-gray-200 ${isEven ? 'bg-white' : 'bg-gray-50'} hover:bg-blue-50 transition-colors`}
                                        >
                                            <td
                                                className='px-4 py-2 text-sm text-gray-900 border-r border-gray-200 sticky left-0 bg-inherit font-medium'
                                                style={{ minWidth: '80px' }}
                                            >
                                                {index + 1}
                                            </td>
                                            <td
                                                className='px-4 py-2 text-sm font-medium text-gray-900 border-r border-gray-200 sticky left-[80px] bg-inherit'
                                                style={{ minWidth: '150px' }}
                                            >
                                                {employee.employeeName}
                                            </td>
                                            <td
                                                className='px-4 py-2 text-sm text-gray-600 border-r border-gray-200'
                                                style={{ minWidth: '120px' }}
                                            >
                                                {employee.employeePhone}
                                            </td>
                                            {dayNumbers.map(day => {
                                                const dayNumber = day.toString()
                                                const status = employee.dailyStatus[dayNumber]
                                                const display = getStatusDisplay(status, day)

                                                return (
                                                    <td
                                                        key={`${employee.employeeId}-day-${day}`}
                                                        className='px-2 py-2 text-center border-r border-gray-200'
                                                    >
                                                        <div
                                                            className={`
                                                                inline-flex items-center justify-center
                                                                w-8 h-8 rounded
                                                                text-xs font-semibold
                                                                transition-all duration-200
                                                                ${display.bgColor}
                                                                ${display.textColor}
                                                                cursor-help
                                                                hover:scale-105
                                                            `}
                                                            title={display.tooltip}
                                                        >
                                                            {display.status}
                                                        </div>
                                                    </td>
                                                )
                                            })}
                                            <td className='px-3 py-2 text-center text-sm font-semibold text-green-700 border-r border-gray-200'>
                                                {employee.presentDays}
                                            </td>
                                            <td className='px-3 py-2 text-center text-sm font-semibold text-red-700 border-r border-gray-200'>
                                                {employee.absentDays}
                                            </td>
                                            <td className='px-3 py-2 text-center text-sm font-semibold text-yellow-700 border-r border-gray-200'>
                                                {employee.halfDays}
                                            </td>
                                            <td className='px-3 py-2 text-center text-sm text-gray-700 border-r border-gray-200'>
                                                {totalWorkingHours}
                                            </td>
                                            <td className='px-3 py-2 text-center'>
                                                <span
                                                    className={`
                                                    inline-flex px-2 py-1 rounded text-xs font-semibold
                                                    ${parseFloat(attendanceRate) >= 75
                                                            ? 'bg-green-100 text-green-800'
                                                            : parseFloat(attendanceRate) >= 50
                                                                ? 'bg-yellow-100 text-yellow-800'
                                                                : 'bg-red-100 text-red-800'
                                                        }
                                                `}
                                                >
                                                    {attendanceRate}%
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>

                            {/* Footer with Summary */}
                            {reportData.length > 0 && (
                                <tfoot className='bg-gray-100 border-t-2 border-gray-300'>
                                    <tr>
                                        <td
                                            colSpan={3}
                                            className='px-4 py-2 text-sm font-semibold text-gray-700 border-r border-gray-300 sticky left-0 bg-gray-100'
                                        >
                                            Summary
                                        </td>
                                        {dayNumbers.map(day => (
                                            <td
                                                key={`summary-${day}`}
                                                className='px-2 py-2 text-center text-xs text-gray-600 border-r border-gray-300'
                                            >
                                                -
                                            </td>
                                        ))}
                                        <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
                                            {reportData.reduce((sum, emp) => sum + emp.presentDays, 0)}
                                        </td>
                                        <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
                                            {reportData.reduce((sum, emp) => sum + emp.absentDays, 0)}
                                        </td>
                                        <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
                                            {reportData.reduce((sum, emp) => sum + emp.halfDays, 0)}
                                        </td>
                                        <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700 border-r border-gray-300'>
                                            {formatNumber(
                                                reportData.reduce((sum, emp) => sum + parseFloat(formatNumber(emp.totalWorkingHours)), 0),
                                                1
                                            )}
                                        </td>
                                        <td className='px-3 py-2 text-center text-sm font-semibold text-gray-700'>
                                            {formatNumber(
                                                reportData.reduce((sum, emp) => sum + parseFloat(formatNumber(emp.attendanceRate)), 0) /
                                                reportData.length,
                                                1
                                            )}
                                            %
                                        </td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>

                    {/* Scroll Indicator */}
                    <div className='bg-gray-50 px-4 py-2 text-xs text-gray-500 border-t border-gray-200 flex items-center justify-between'>
                        <span>{reportData.length} employees</span>
                        <span className='flex items-center gap-2'>
                            <ChevronLeft className='w-3 h-3' />
                            Scroll horizontally to view all days
                            <ChevronRight className='w-3 h-3' />
                        </span>
                        <span>
                            {daysInMonth} days in {months.find(m => m.value === selectedMonth)?.label} {selectedYear}
                        </span>
                    </div>
                </div>
            )}

            {/* Empty State */}
            {!loading && reportData.length === 0 && selectedMonth && selectedYear && (
                <div className='bg-white rounded-lg shadow-md p-12 text-center'>
                    <div className='text-gray-400 mb-4'>
                        <Calendar className='w-16 h-16 mx-auto' />
                    </div>
                    <h3 className='text-lg font-medium text-gray-900 mb-2'>No Data Found</h3>
                    <p className='text-gray-500'>
                        No attendance records found for {months.find(m => m.value === selectedMonth)?.label} {selectedYear}
                    </p>
                </div>
            )}
        </div>
    )
}

export default Attendance
