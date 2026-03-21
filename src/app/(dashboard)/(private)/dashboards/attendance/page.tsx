'use client'

import { useState } from 'react'
import { toast } from 'react-toastify'
import { Download, Calendar, Loader2 } from 'lucide-react'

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

const Attendance = () => {
    const [selectedMonth, setSelectedMonth] = useState('')
    const [selectedYear, setSelectedYear] = useState('')
    const [loading, setLoading] = useState(false)
    const [downloading, setDownloading] = useState(false)
    const [reportData, setReportData] = useState<AttendanceReport[]>([])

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

    // Fetch attendance report
    const fetchReport = async () => {
        if (!selectedMonth || !selectedYear) {
            toast.error('Please select month and year')
            return
        }

        setLoading(true)
        try {
            const response = await fetch(
                `/api/attendance/report?month=${selectedMonth}&year=${selectedYear}`
            )

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.message || 'Failed to fetch report')
            }

            const data = await response.json()
            setReportData(data)

            if (data.length === 0) {
                toast.info('No attendance records found for this period')
            } else {
                toast.success(`Found ${data.length} employee records`)
            }
        } catch (error: any) {
            console.error('Error fetching report:', error)
            toast.error(error.message || 'Failed to fetch report data')
        } finally {
            setLoading(false)
        }
    }

    // Download Excel report
    const downloadExcel = async () => {
        if (reportData.length === 0) {
            toast.error('No data to download')
            return
        }

        setDownloading(true)
        try {
            const response = await fetch(
                `/api/attendance/download?month=${selectedMonth}&year=${selectedYear}`
            )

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
                    bgColor: 'bg-green-50',
                    tooltip: `Day ${dayNumber} - Present`
                }
            case 'half-day':
                return {
                    status: 'H',
                    textColor: 'text-yellow-700',
                    bgColor: 'bg-yellow-50',
                    tooltip: `Day ${dayNumber} - Half Day`
                }
            case 'absent':
                return {
                    status: 'A',
                    textColor: 'text-red-700',
                    bgColor: 'bg-red-50',
                    tooltip: `Day ${dayNumber} - Absent`
                }
            default:
                return {
                    status: '-',
                    textColor: 'text-gray-400',
                    bgColor: 'bg-gray-50',
                    tooltip: `Day ${dayNumber} - No data`
                }
        }
    }

    return (
        <div className='p-6 bg-gray-50 min-h-screen'>
            <div className='mb-8'>
                <h1 className='text-2xl font-bold text-gray-800 mb-2'>Employee Attendance Report</h1>
                <p className='text-gray-600'>View and download monthly attendance reports</p>
            </div>

            {/* Filters */}
            <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
                <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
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
                </div>
            </div>

            {/* Download Button */}
            {reportData.length > 0 && (
                <div className='flex justify-end mb-4'>
                    <button
                        onClick={downloadExcel}
                        disabled={downloading}
                        className='px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2 transition-colors'
                    >
                        {downloading ? (
                            <>
                                <Loader2 className='w-4 h-4 animate-spin' />
                                Downloading...
                            </>
                        ) : (
                            <>
                                <Download className='w-4 h-4' />
                                Download Excel Report
                            </>
                        )}
                    </button>
                </div>
            )}

            {/* Report Table */}
            {reportData.length > 0 && (
                <div className='bg-white rounded-lg shadow-md overflow-hidden'>
                    <div className='overflow-x-auto'>
                        <table className='min-w-full divide-y divide-gray-200'>
                            <thead className='bg-gray-50'>
                                <tr>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        S.No
                                    </th>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Employee Name
                                    </th>
                                    <th className='px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Phone
                                    </th>
                                    <th className='px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Attendance (1-31)
                                    </th>
                                    <th className='px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Present
                                    </th>
                                    <th className='px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Absent
                                    </th>
                                    <th className='px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Half Days
                                    </th>
                                    <th className='px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Working Hours
                                    </th>
                                    <th className='px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider'>
                                        Attendance Rate
                                    </th>
                                </tr>
                            </thead>
                            <tbody className='bg-white divide-y divide-gray-200'>
                                {reportData.map((employee, index) => {
                                    const daysInMonth = getDaysInMonth(selectedMonth, selectedYear)
                                    const totalWorkingHours = formatNumber(employee.totalWorkingHours, 1)
                                    const attendanceRate = formatNumber(employee.attendanceRate, 1)

                                    return (
                                        <tr key={employee.employeeId} className='hover:bg-gray-50'>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-gray-900'>
                                                {index + 1}
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900'>
                                                {employee.employeeName}
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-gray-500'>
                                                {employee.employeePhone}
                                            </td>
                                            <td className='px-6 py-4'>
                                                <div className='grid grid-cols-7 gap-1 min-w-[280px]'>
                                                    {Array.from({ length: daysInMonth }, (_, i) => {
                                                        const dayNumber = (i + 1).toString()
                                                        const status = employee.dailyStatus[dayNumber] || 'absent'
                                                        const display = getStatusDisplay(status, i + 1)

                                                        return (
                                                            <div
                                                                key={dayNumber}
                                                                className={`
                                                                    relative group
                                                                    flex items-center justify-center
                                                                    w-8 h-8 rounded-full
                                                                    text-xs font-medium
                                                                    transition-all duration-200
                                                                    ${display.bgColor}
                                                                    ${display.textColor}
                                                                    cursor-help
                                                                `}
                                                                title={display.tooltip}
                                                            >
                                                                {display.status}
                                                                <span className='absolute -top-1 -right-1 text-[8px] font-bold text-gray-400'>
                                                                    {dayNumber}
                                                                </span>
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-center font-medium text-green-600'>
                                                {employee.presentDays}
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-center font-medium text-red-600'>
                                                {employee.absentDays}
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-center font-medium text-yellow-600'>
                                                {employee.halfDays}
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-center text-gray-700'>
                                                {totalWorkingHours} hrs
                                            </td>
                                            <td className='px-6 py-4 whitespace-nowrap text-sm text-center'>
                                                <span className={`
                                                    px-2 py-1 rounded-full text-xs font-medium
                                                    ${parseFloat(attendanceRate) >= 75
                                                        ? 'bg-green-100 text-green-800'
                                                        : parseFloat(attendanceRate) >= 50
                                                            ? 'bg-yellow-100 text-yellow-800'
                                                            : 'bg-red-100 text-red-800'
                                                    }
                                                `}>
                                                    {attendanceRate}%
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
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
                    <p className='text-gray-500'>No attendance records found for {months.find(m => m.value === selectedMonth)?.label} {selectedYear}</p>
                </div>
            )}
        </div>
    )
}

export default Attendance
