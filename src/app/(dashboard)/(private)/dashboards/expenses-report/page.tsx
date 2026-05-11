'use client'

import { useState } from 'react'
import { toast } from 'react-toastify'
import { Calendar, Loader2, IndianRupee, Download, Tag, Smartphone, Wallet } from 'lucide-react'

interface Expense {
    id: number
    amount: number
    date: string
    category: string
    description?: string
    paymentMethod: number
}

interface ExpenseReportResponse {
    expenses: Expense[]
    summary: {
        totalAmount: number
        methodTotals: {
            cash: number
            online: number
        }
        categoryTotals: Record<string, number>
    }
}

export default function MonthlyExpensePage() {
    const [selectedMonth, setSelectedMonth] = useState('')
    const [selectedYear, setSelectedYear] = useState('')
    const [reportResponse, setReportResponse] = useState<ExpenseReportResponse | null>(null)
    const [loading, setLoading] = useState(false)
    const [downloading, setDownloading] = useState(false)

    const currentYear = new Date().getFullYear()
    const years = Array.from({ length: currentYear - 2024 }, (_, i) => 2025 + i).reverse()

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
            const res = await fetch(`/api/expenses-report?month=${selectedMonth}&year=${selectedYear}`)

            if (!res.ok) throw new Error()

            const data = await res.json()
            setReportResponse(data)

            if (data.expenses.length === 0) {
                toast.info('No expenses found')
            } else {
                toast.success(`Found ${data.expenses.length} expenses`)
            }
        } catch {
            toast.error('Failed to fetch report')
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
            const res = await fetch(`/api/expenses-report/download?month=${selectedMonth}&year=${selectedYear}`)

            if (!res.ok) throw new Error()

            const blob = await res.blob()
            const url = window.URL.createObjectURL(blob)

            const a = document.createElement('a')
            a.href = url
            a.download = `expenses-${selectedYear}-${selectedMonth}.xlsx`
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
            currency: 'INR'
        }).format(amount)

    return (
        <div className='min-h-screen bg-gray-50 p-6'>
            <div className='max-w-[1350px] mx-auto'>
                {/* Header */}
                <div className='bg-white rounded-lg shadow-md p-6 mb-6'>
                    <h1 className='text-2xl font-bold flex items-center gap-2 mb-6'>
                        <Calendar className='w-6 h-6' />
                        Monthly Expenses Report
                    </h1>

                    <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                        <select
                            value={selectedMonth}
                            onChange={e => setSelectedMonth(e.target.value)}
                            className='px-4 py-2 border rounded-lg'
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
                            className='px-4 py-2 border rounded-lg'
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
                            className='bg-blue-600 text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2'
                        >
                            {loading ? <Loader2 className='w-4 h-4 animate-spin' /> : 'Generate'}
                        </button>
                    </div>
                </div>

                {reportResponse && (
                    <>
                        {/* Total */}
                        <div className='grid grid-cols-1 md:grid-cols-3 gap-4 mb-6'>
                            <Stat
                                title='Total Expense'
                                value={formatCurrency(reportResponse.summary.totalAmount)}
                                icon={<IndianRupee />}
                            />

                            <Stat title='Cash' value={formatCurrency(reportResponse.summary.methodTotals.cash)} icon={<Wallet />} />

                            <Stat
                                title='Online'
                                value={formatCurrency(reportResponse.summary.methodTotals.online)}
                                icon={<Smartphone />}
                            />
                        </div>

                        {/* Category Breakdown */}
                        <div className='bg-white rounded-lg shadow-md p-4 mb-6'>
                            <h2 className='text-lg font-semibold mb-4 flex items-center gap-2'>
                                <Tag className='w-5 h-5' />
                                Category Breakdown
                            </h2>

                            <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
                                {Object.entries(reportResponse.summary.categoryTotals).map(([cat, amt]) => (
                                    <div key={cat} className='bg-gray-100 rounded p-3'>
                                        <p className='text-sm text-gray-600'>{cat}</p>
                                        <p className='font-semibold'>{formatCurrency(amt)}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Download */}
                        <div className='flex justify-end mb-4'>
                            <button
                                onClick={downloadExcel}
                                disabled={downloading}
                                className='bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2'
                            >
                                {downloading ? <Loader2 className='w-4 h-4 animate-spin' /> : <Download className='w-4 h-4' />}
                                Download Excel
                            </button>
                        </div>

                        {/* Table */}
                        <div className='bg-white rounded-lg shadow-md overflow-hidden'>
                            <table className='min-w-full'>
                                <thead className='bg-gray-100'>
                                    <tr>
                                        <th className='px-4 py-3 text-left text-sm'>Sl.No</th>
                                        <th className='px-4 py-3 text-left text-sm'>Category</th>
                                        <th className='px-4 py-3 text-left text-sm'>Description</th>
                                        <th className='px-4 py-3 text-center text-sm'>Date</th>
                                        <th className='px-4 py-3 text-center text-sm'>Amount</th>
                                        <th className='px-4 py-3 text-center text-sm'>Payment Method</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {reportResponse.expenses.map((e, index) => {
                                        const dateObj = new Date(e.date)

                                        return (
                                            <tr key={e.id} className='border-t hover:bg-gray-50'>
                                                <td className='px-4 py-3'>{index + 1}</td>
                                                <td className='px-4 py-3'>{e.category}</td>
                                                <td className='px-4 py-3 text-sm text-gray-600'>{e.description || '-'}</td>
                                                <td className='px-4 py-3 text-center'>{dateObj.toLocaleDateString('en-IN')}</td>
                                                <td className='px-4 py-3 text-center font-semibold'>{formatCurrency(e.amount)}</td>
                                                <td className='px-4 py-3'>
                                                    <span className='px-2 py-1 bg-gray-100 rounded text-xs font-medium'>
                                                        {e.paymentMethod === 1 ? 'Cash' : 'Online'}
                                                    </span>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}

function Stat({ title, value, icon }: any) {
    return (
        <div className='bg-white p-4 rounded-lg shadow flex justify-between items-center'>
            <div>
                <p className='text-sm text-gray-500'>{title}</p>
                <p className='text-xl font-bold'>{value}</p>
            </div>
            <div className='text-gray-500'>{icon}</div>
        </div>
    )
}
