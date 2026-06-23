'use client'

import { useState } from 'react'
import { toast } from 'react-toastify'
import { Calendar, Loader2, Wallet, CreditCard, Smartphone, IndianRupee, Download } from 'lucide-react'

interface Payment {
  id: number
  amount: number
  date: string
  method: number
  methodText: string
  paymentStage: string
  isadvance: boolean
  transactionid?: string
  note?: string

  booking: {
    bookingref: string
    customerName: string
    phoneNumber: string
  }
}

interface ReportResponse {
  payments: Payment[]
  summary: {
    totalAmount: number
    methodTotals: {
      cash: number
      card: number
      online: number
    }
    advanceTotal: number
    fullPaymentTotal: number
  }
}

export default function MonthlyReportPage() {
  const [selectedMonth, setSelectedMonth] = useState('')
  const [selectedYear, setSelectedYear] = useState('')
  const [reportResponse, setReportResponse] = useState<ReportResponse | null>(null)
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
      const res = await fetch(`/api/payments-report?month=${selectedMonth}&year=${selectedYear}`)

      if (!res.ok) throw new Error()

      const data = await res.json()
      setReportResponse(data)

      if (data.payments.length === 0) {
        toast.info('No payments found')
      } else {
        toast.success(`Found ${data.payments.length} payments`)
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
      const res = await fetch(`/api/payments-report/download?month=${selectedMonth}&year=${selectedYear}`)

      if (!res.ok) throw new Error()

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)

      const a = document.createElement('a')
      a.href = url
      a.download = `payments-${selectedYear}-${selectedMonth}.xlsx`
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
            Monthly Payments Report
          </h1>

          {/* Filters */}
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

        {/* Stats */}
        {reportResponse && (
          <>
            <div className='grid grid-cols-1 md:grid-cols-4 gap-4 mb-6'>
              <Stat title='Total' value={formatCurrency(reportResponse.summary.totalAmount)} icon={<IndianRupee />} />
              <Stat title='Cash' value={formatCurrency(reportResponse.summary.methodTotals.cash)} icon={<Wallet />} />
              <Stat
                title='Card'
                value={formatCurrency(reportResponse.summary.methodTotals.card)}
                icon={<CreditCard />}
              />
              <Stat
                title='Online'
                value={formatCurrency(reportResponse.summary.methodTotals.online)}
                icon={<Smartphone />}
              />
            </div>
            <div className='flex justify-end mb-4'>
              <button
                onClick={downloadExcel}
                disabled={downloading}
                className='bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2'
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

            {/* Table */}
            <div className='bg-white rounded-lg shadow-md overflow-hidden'>
              <table className='min-w-full'>
                <thead className='bg-gray-100'>
                  <tr>
                    <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Sl.No</th>
                    <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Booking Ref</th>
                    <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Customer</th>
                    <th className='px-4 py-3 text-center text-sm font-semibold text-gray-700'>Date</th>
                    <th className='px-4 py-3 text-center text-sm font-semibold text-gray-700'>Payment Stage</th>
                    <th className='px-4 py-3 text-center text-sm font-semibold text-gray-700'>Amount</th>
                    <th className='px-4 py-3 text-left text-sm font-semibold text-gray-700'>Method</th>
                  </tr>
                </thead>

                <tbody>
                  {reportResponse.payments
                    .filter(p => Number(p.amount) > 0)
                    .map((p, index) => {
                      const dateObj = new Date(p.date)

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
                        <tr key={p.id} className='border-t hover:bg-gray-50 transition'>
                          {/* Sl.No */}
                          <td className='px-4 py-3 text-sm text-gray-700'>{index + 1}</td>
                          {/* Booking Ref */}
                          <td className='px-4 py-3'>
                            <span className='text-sm font-semibold text-blue-600'>{p.booking.bookingref}</span>
                          </td>

                          {/* Customer (Name + Mobile) */}
                          <td className='px-4 py-3'>
                            <div className='flex flex-col leading-tight'>
                              <span className='text-sm font-medium text-gray-900'>{p.booking.customerName}</span>
                              <span className='text-xs text-gray-500'>{p.booking.phoneNumber}</span>
                            </div>
                          </td>
                          {/* Date */}
                          <td className='px-4 py-3 text-center'>
                            <div className='flex flex-col items-center leading-tight'>
                              <span className='text-sm font-semibold text-gray-900'>{date}</span>
                              <span className='text-xs text-gray-500'>{time}</span>
                            </div>
                          </td>

                          {/* Payment Stage */}
                          <td className='px-4 py-3 text-center'>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold
                            ${
                              p.paymentStage === 'ADVANCE'
                                ? 'bg-yellow-100 text-yellow-800'
                                : p.paymentStage === 'CHECKIN'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-green-100 text-green-800'
                            }`}
                            >
                              {p.paymentStage === 'ADVANCE'
                                ? 'Advance Payment'
                                : p.paymentStage === 'CHECKIN'
                                  ? 'Check-In Payment'
                                  : 'Check-Out Payment'}
                            </span>
                          </td>

                          {/* Amount */}
                          <td className='px-4 py-3 text-center font-semibold text-gray-900'>
                            {formatCurrency(p.amount)}
                          </td>

                          {/* Method */}
                          <td className='px-4 py-3'>
                            <span className='px-2 py-1 bg-gray-100 rounded text-xs font-medium'>{p.methodText}</span>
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
