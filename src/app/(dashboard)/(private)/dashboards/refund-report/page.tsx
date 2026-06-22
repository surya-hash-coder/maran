'use client'

import { useState } from 'react'
import { toast } from 'react-toastify'
import { Calendar, Loader2, IndianRupee, Download, RefreshCw, AlertCircle } from 'lucide-react'

interface Refund {
    id: number
    amount: number
    date: string
    method: number
    methodText: string
    transactionid?: string
    note?: string
    booking: {
        bookingref: string
        customerName: string
        phoneNumber: string
    }
}

interface RefundReportResponse {
    refunds: Refund[]
    summary: {
        totalRefundAmount: number
        methodTotals: {
            cash: number
            card: number
            online: number
        }
        refundCount: number
    }
}

export default function RefundReportPage() {
    const [selectedMonth, setSelectedMonth] = useState('')
    const [selectedYear, setSelectedYear] = useState('')
    const [reportResponse, setReportResponse] = useState<RefundReportResponse | null>(null)
    const [loading, setLoading] = useState(false)
    const [downloading, setDownloading] = useState(false)

    const currentYear = new Date().getFullYear()
    const years = Array.from({ length: 10 }, (_, i) => currentYear - i)

    const months = [
        { value: '01', label: 'January' },
        { value: '02', label: 'February' },
        { value: '03', label: 'March' },
        { value: '04', label: 'April' },
        { value: '05', label: 'May' },
        { value: '06', label: 'June' },
        { value: '07', label: 'July' },
        { value: '08', label: 'August' },
        { value: '09', label: 'September' },
        { value: '10', label: 'October' },
        { value: '11', label: 'November' },
        { value: '12', label: 'December' }
    ]

    const fetchReport = async () => {
        if (!selectedMonth || !selectedYear) {
            toast.error('Please select month and year')
            return
        }

        setLoading(true)
        try {
            const res = await fetch(`/api/reports/refunds?month=${selectedMonth}&year=${selectedYear}`)

            if (!res.ok) throw new Error()

            const data = await res.json()
            setReportResponse(data)

            if (data.refunds.length === 0) {
                toast.info('No refunds found for this period')
            } else {
                toast.success(`Found ${data.refunds.length} refunds totaling ${formatCurrency(data.summary.totalRefundAmount)}`)
            }
        } catch {
            toast.error('Failed to fetch refund report')
        } finally {
            setLoading(false)
        }
    }

    const downloadExcel = async () => {
        if (!selectedMonth || !selectedYear) {
            toast.error('Select month and year')
            return
        }

        setDownloading(true)
        try {
            const res = await fetch(`/api/reports/refunds/download?month=${selectedMonth}&year=${selectedYear}`)

            if (!res.ok) throw new Error()

            const blob = await res.blob()
            const url = window.URL.createObjectURL(blob)

            const a = document.createElement('a')
            a.href = url
            a.download = `refunds-${selectedYear}-${selectedMonth}.xlsx`
            document.body.appendChild(a)
            a.click()
            a.remove()

            window.URL.revokeObjectURL(url)

            toast.success('Downloaded successfully')
        } catch {
            toast.error('Download failed')
        } finally {
            setDownloading(false)
        }
    }

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(Math.abs(amount))

    const getMethodIcon = (method: number) => {
        switch (method) {
            case 0:
                return '💵'
            case 1:
                return '💳'
            case 2:
                return '🌐'
            default:
                return '💰'
        }
    }

    return (
        <div className='min-h-screen bg-gray-50 p-6'>
            <div className='max-w-[1350px] mx-auto'>
                {/* Header */}
                <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
                    <div className='flex justify-between items-center mb-6'>
                        <h1 className='text-2xl font-bold flex items-center gap-2'>
                            <RefreshCw className='w-6 h-6 text-red-600' />
                            Refunds Report
                        </h1>
                        {reportResponse && (
                            <div className='text-sm text-gray-500'>
                                Last updated: {new Date().toLocaleString()}
                            </div>
                        )}
                    </div>

                    {/* Filters */}
                    <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                        <select
                            value={selectedMonth}
                            onChange={e => setSelectedMonth(e.target.value)}
                            className='px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500'
                        >
                            <option value=''>Select Month</option>
                            {months.map(m => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={selectedYear}
                            onChange={e => setSelectedYear(e.target.value)}
                            className='px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500'
                        >
                            <option value=''>Select Year</option>
                            {years.map(y => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={fetchReport}
                            disabled={loading}
                            className='bg-red-600 text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 hover:bg-red-700 transition-colors disabled:opacity-50'
                        >
                            {loading ? <Loader2 className='w-4 h-4 animate-spin' /> : 'Generate Report'}
                        </button>
                    </div>
                </div>

                {/* Stats Cards */}
                {reportResponse && (
                    <>
                        <div className='grid grid-cols-1 md:grid-cols-4 gap-4 mb-6'>
                            <StatCard
                                title='Total Refunds'
                                value={formatCurrency(reportResponse.summary.totalRefundAmount)}
                                icon={<IndianRupee className='w-6 h-6' />}
                                color='red'
                            />
                            <StatCard
                                title='Number of Refunds'
                                value={reportResponse.summary.refundCount.toString()}
                                icon={<RefreshCw className='w-6 h-6' />}
                                color='orange'
                            />
                            <StatCard
                                title='Cash Refunds'
                                value={formatCurrency(reportResponse.summary.methodTotals.cash)}
                                icon='💵'
                                color='green'
                            />
                            <StatCard
                                title='Card Refunds'
                                value={formatCurrency(reportResponse.summary.methodTotals.card)}
                                icon='💳'
                                color='blue'
                            />
                            <StatCard
                                title='Online Refunds'
                                value={formatCurrency(reportResponse.summary.methodTotals.online)}
                                icon='🌐'
                                color='purple'
                            />
                        </div>

                        {/* Download Button */}
                        <div className='flex justify-end mb-4'>
                            <button
                                onClick={downloadExcel}
                                disabled={downloading || reportResponse.refunds.length === 0}
                                className='bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-green-700 transition-colors disabled:opacity-50'
                            >
                                {downloading ? (
                                    <Loader2 className='w-4 h-4 animate-spin' />
                                ) : (
                                    <>
                                        <Download className='w-4 h-4' />
                                        Download Excel
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Refunds Table */}
                        <div className='bg-white rounded-lg shadow-md overflow-hidden'>
                            {reportResponse.refunds.length === 0 ? (
                                <div className='text-center py-12'>
                                    <AlertCircle className='w-12 h-12 text-gray-400 mx-auto mb-3' />
                                    <p className='text-gray-500'>No refunds found for this period</p>
                                </div>
                            ) : (
                                <div className='overflow-x-auto'>
                                    <table className='min-w-full'>
                                        <thead className='bg-gradient-to-r from-red-50 to-orange-50'>
                                            <tr>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Sl.No</th>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Booking Ref</th>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Customer</th>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Refund Date</th>
                                                <th className='px-4 py-3 text-right text-sm font-semibold text-gray-700'>Amount</th>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Method</th>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Transaction ID</th>
                                                <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Reason</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {reportResponse.refunds.map((refund, index) => {
                                                const dateObj = new Date(refund.date)
                                                const date = dateObj.toLocaleDateString('en-IN', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                })
                                                const time = dateObj.toLocaleTimeString('en-IN', {
                                                    hour: '2-digit',
                                                    minute: '2-digit'
                                                })

                                                return (
                                                    <tr key={refund.id} className='border-t hover:bg-gray-50 transition-all duration-150'>
                                                        <td className='px-4 py-3 text-sm text-gray-600'>{index + 1}</td>
                                                        <td className='px-4 py-3'>
                                                            <span className='text-sm font-semibold text-red-600'>{refund.booking.bookingref}</span>
                                                        </td>
                                                        <td className='px-4 py-3'>
                                                            <div className='flex flex-col leading-tight'>
                                                                <span className='text-sm font-medium text-gray-900'>{refund.booking.customerName}</span>
                                                                <span className='text-xs text-gray-500'>{refund.booking.phoneNumber}</span>
                                                            </div>
                                                        </td>
                                                        <td className='px-4 py-3'>
                                                            <div className='flex flex-col leading-tight'>
                                                                <span className='text-sm font-medium text-gray-900'>{date}</span>
                                                                <span className='text-xs text-gray-500'>{time}</span>
                                                            </div>
                                                        </td>
                                                        <td className='px-4 py-3 text-right'>
                                                            <span className='text-sm font-bold text-red-600'>
                                                                -{formatCurrency(refund.amount)}
                                                            </span>
                                                        </td>
                                                        <td className='px-4 py-3'>
                                                            <span className='inline-flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium'>
                                                                <span>{getMethodIcon(refund.method)}</span>
                                                                <span>{refund.methodText}</span>
                                                            </span>
                                                        </td>
                                                        <td className='px-4 py-3'>
                                                            <span className='text-xs font-mono text-gray-600'>
                                                                {refund.transactionid || '-'}
                                                            </span>
                                                        </td>
                                                        <td className='px-4 py-3'>
                                                            <span className='text-xs text-gray-600'>
                                                                {refund.note || 'Refund processed'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                        <tfoot className='bg-red-50 border-t-2 border-red-200'>
                                            <tr>
                                                <td colSpan={4} className='px-4 py-3 text-right font-bold text-gray-700'>
                                                    Total:
                                                </td>
                                                <td className='px-4 py-3 text-right font-bold text-red-600'>
                                                    {formatCurrency(reportResponse.summary.totalRefundAmount)}
                                                </td>
                                                <td colSpan={3}></td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}

function StatCard({ title, value, icon, color = 'red' }: any) {
    const colorClasses: any = {
        red: 'from-red-50 to-red-100 border-red-200 text-red-700',
        orange: 'from-orange-50 to-orange-100 border-orange-200 text-orange-700',
        green: 'from-green-50 to-green-100 border-green-200 text-green-700',
        blue: 'from-blue-50 to-blue-100 border-blue-200 text-blue-700',
        purple: 'from-purple-50 to-purple-100 border-purple-200 text-purple-700'
    }

    return (
        <div className={`bg-gradient-to-br p-4 rounded-lg shadow border ${colorClasses[color]}`}>
            <div className='flex justify-between items-start'>
                <div>
                    <p className='text-sm opacity-80'>{title}</p>
                    <p className='text-2xl font-bold mt-1'>{value}</p>
                </div>
                <div className='text-2xl'>{icon}</div>
            </div>
        </div>
    )
}
