'use client'
import React, { useState, useEffect, Suspense } from 'react'
import RevenueExport from '@/components/revenurexport'
import {
  BarChart3,
  Building,
  DollarSign,
  LineChart,
  PieChart,
  TrendingDown,
  TrendingUp,
  Users,
  Calendar,
  AlertCircle
} from 'lucide-react'
import CategoryDetailsModal from '@/components/categorymodal'

// Error Boundary Component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className='flex items-center justify-center min-h-screen bg-gray-50'>
          <div className='bg-white p-8 rounded-lg shadow-lg max-w-md'>
            <div className='flex items-center gap-3 text-red-600 mb-4'>
              <AlertCircle className='w-8 h-8' />
              <h2 className='text-xl font-bold'>Something went wrong</h2>
            </div>
            <p className='text-gray-600 mb-4'>
              We encountered an error while loading the page. Please refresh to try again.
            </p>
            <button
              onClick={() => window.location.reload()}
              className='w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700'
            >
              Refresh Page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Error Display Component
const ErrorDisplay = ({ message, onRetry }) => (
  <div className='bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3'>
    <AlertCircle className='w-5 h-5 text-red-600 flex-shrink-0 mt-0.5' />
    <div className='flex-1'>
      <h3 className='text-red-800 font-medium'>Error Loading Data</h3>
      <p className='text-red-600 text-sm mt-1'>{message}</p>
      {onRetry && (
        <button onClick={onRetry} className='mt-2 text-sm text-red-700 underline hover:text-red-800'>
          Try Again
        </button>
      )}
    </div>
  </div>
)

// Loading Skeleton Component
const LoadingSkeleton = () => (
  <div className='animate-pulse space-y-4'>
    <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'>
      {[...Array(4)].map((_, i) => (
        <div key={i} className='bg-gray-200 h-32 rounded-xl'></div>
      ))}
    </div>
  </div>
)

export default function RevenueReportPage() {
  const [roomid, setroomid] = useState('')
  const [customerid, setcustomerid] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerSuggestions, setCustomerSuggestions] = useState([])
  const [room, setroom] = useState([])
  const [selectedRoom, setSelectedRoom] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [hasSelected, setHasSelected] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  })
  const [revenueData, setRevenueData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Safe default report data structure
  const [reportData, setReportData] = useState({
    bookings: {
      bookings: [],
      summary: {
        totalBookings: 0,
        totalPaidAmount: 0,
        totalDueAmount: 0,
        averageBookingValue: 0
      }
    },
    revenue: {
      revenueData: [],
      summary: {
        totalRevenue: 0,
        totalPayments: 0,
        averagePayment: 0,
        paymentMethods: { cash: 0, card: 0, online: 0 }
      }
    },
    expenses: {
      expenses: [],
      summary: {
        totalExpenses: 0,
        totalTransactions: 0,
        averageExpense: 0,
        categoryBreakdown: []
      }
    },
    occupancy: {
      occupancyData: [],
      summary: {
        averageOccupancyRate: 0,
        totalRoomsBooked: 0,
        totalRevenue: 0,
        averageRoomRate: 0,
        uniqueCustomers: 0,
        totalRoomsAvailable: 0,
        roomTypeBreakdown: {}
      }
    }
  })

  const handlePhoneChange = e => {
    setPhoneNumber(e.target.value)
    setHasSelected(false)
  }

  // Safe fetch with error handling
  const safeFetch = async (url, defaultValue = {}) => {
    try {
      const res = await fetch(url)
      if (!res.ok) {
        console.error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`)
        return defaultValue
      }
      const data = await res.json()
      return data
    } catch (err) {
      console.error(`Error fetching ${url}:`, err)
      return defaultValue
    }
  }

  // Fetch rooms with error handling
  useEffect(() => {
    const fetchroom = async () => {
      try {
        const data = await safeFetch('/api/room/list', [])
        setroom(Array.isArray(data) ? data : [])
      } catch (err) {
        console.error('Failed to fetch rooms:', err)
        setroom([])
      }
    }
    fetchroom()
  }, [])

  // Customer search with error handling
  useEffect(() => {
    const debounceTimeout = setTimeout(() => {
      if (phoneNumber && !hasSelected) {
        searchCustomerByPhone(phoneNumber)
      }
    }, 300)

    return () => clearTimeout(debounceTimeout)
  }, [phoneNumber, hasSelected])

  const searchCustomerByPhone = async phone => {
    if (phone.length < 3 || hasSelected) {
      setCustomerSuggestions([])
      setShowSuggestions(false)
      return
    }

    try {
      const data = await safeFetch(`/api/customers/search?phone=${phone}`, [])
      setCustomerSuggestions(Array.isArray(data) ? data : [])
      setShowSuggestions(data.length > 0)
    } catch (error) {
      console.error('Failed to fetch customers', error)
      setCustomerSuggestions([])
      setShowSuggestions(false)
    }
  }

  // Fetch report data with comprehensive error handling
  const fetchReportData = async () => {
    setLoading(true)
    setError(null)

    try {
      // Build query params
      const params = new URLSearchParams({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate
      })

      if (customerid) params.append('customerId', customerid)
      if (selectedRoom) params.append('roomId', selectedRoom)

      // Fetch all reports with individual error handling
      const [bookings, revenue, expenses, occupancy, tax] = await Promise.all([
        safeFetch(`/api/reports/bookings?${params.toString()}`, {
          bookings: [],
          summary: { totalBookings: 0, totalPaidAmount: 0, totalDueAmount: 0 }
        }),
        safeFetch(`/api/reports/revenue?${params.toString()}`, {
          revenueData: [],
          summary: {
            totalRevenue: 0,
            totalPayments: 0,
            averagePayment: 0,
            paymentMethods: { cash: 0, card: 0, online: 0 }
          }
        }),
        safeFetch(`/api/reports/expenses?${params.toString()}`, {
          expenses: [],
          summary: { totalExpenses: 0, totalTransactions: 0, averageExpense: 0, categoryBreakdown: [] }
        }),
        safeFetch(`/api/reports/occupancy?${params.toString()}`, {
          occupancyData: [],
          summary: { averageOccupancyRate: 0, totalRoomsBooked: 0, totalRevenue: 0 }
        }),
        safeFetch(`/api/reports/tax?${params.toString()}`, {
          summary: {}
        })
      ])

      // Validate and set data with safe defaults
      setReportData({
        bookings: {
          bookings: Array.isArray(bookings?.bookings) ? bookings.bookings : [],
          summary: bookings?.summary || { totalBookings: 0, totalPaidAmount: 0, totalDueAmount: 0 }
        },
        revenue: {
          revenueData: Array.isArray(revenue?.revenueData) ? revenue.revenueData : [],
          summary: revenue?.summary || {
            totalRevenue: 0,
            totalPayments: 0,
            averagePayment: 0,
            paymentMethods: { cash: 0, card: 0, online: 0 }
          }
        },
        expenses: {
          expenses: Array.isArray(expenses?.expenses) ? expenses.expenses : [],
          summary: expenses?.summary || {
            totalExpenses: 0,
            totalTransactions: 0,
            averageExpense: 0,
            categoryBreakdown: []
          }
        },
        occupancy: {
          occupancyData: Array.isArray(occupancy?.occupancyData) ? occupancy.occupancyData : [],
          summary: occupancy?.summary || {
            averageOccupancyRate: 0,
            totalRoomsBooked: 0,
            totalRevenue: 0
          }
        },
        tax: tax.summary || { totalIGST: 0, totalCGST: 0, totalSGST: 0, totalTax: 0 }
      })
    } catch (error) {
      console.error('Error fetching report data:', error)
      setError('Failed to load report data. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReportData()
  }, [dateRange, customerid, selectedRoom])

  // Safe value accessor helper
  const safeValue = (value, defaultValue = 0) => {
    return value ?? defaultValue
  }

  // Overview Cards Component with safe data access
  const OverviewCards = () => (
    <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8'>
      {/* Total Bookings Card */}
      <div className='bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-100 dark:border-gray-700'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='text-gray-500 dark:text-gray-300 text-sm font-medium'>Total Bookings</p>
            <p className='text-2xl font-bold text-gray-800 dark:text-white mt-1'>
              {safeValue(reportData?.bookings?.summary?.adjustedBookings, 0)}
            </p>
          </div>
          <div className='p-3 rounded-full bg-blue-50 dark:bg-blue-900/30'>
            <Users className='w-6 h-6 text-blue-600 dark:text-blue-400' />
          </div>
        </div>
      </div>

      {/*Future bookings */}
      <div className='bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-100 dark:border-gray-700'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='text-gray-500 dark:text-gray-300 text-sm font-medium'>Future Bookings</p>
            <p className='text-2xl font-bold text-gray-800 dark:text-white mt-1'>
              {safeValue(reportData?.bookings?.summary?.advanceBookings, 0)}
            </p>
          </div>
          <div className='p-3 rounded-full bg-yellow-50 dark:bg-yellow-900/30'>
            <Calendar className='w-6 h-6 text-yellow-600 dark:text-yellow-400' />
          </div>
        </div>
      </div>

      {/* Total Revenue Card */}
      <div className='bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-100 dark:border-gray-700'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='text-gray-500 dark:text-gray-300 text-sm font-medium'>Total Revenue</p>
            <p className='text-2xl font-bold text-gray-800 dark:text-white mt-1'>
              ₹{safeValue(reportData?.revenue?.summary?.totalRevenue, 0).toLocaleString()}
            </p>
          </div>
          <div className='p-3 rounded-full bg-green-50 dark:bg-green-900/30'>
            <DollarSign className='w-6 h-6 text-green-600 dark:text-green-400' />
          </div>
        </div>
      </div>

      {/* Occupancy Rate Card */}
      <div className='bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-100 dark:border-gray-700'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='text-gray-500 dark:text-gray-300 text-sm font-medium'>Occupancy Rate</p>
            <p className='text-2xl font-bold text-gray-800 dark:text-white mt-1'>
              {safeValue(reportData?.occupancy?.summary?.averageOccupancyRate, 0).toFixed(1)}%
            </p>
          </div>
          <div className='p-3 rounded-full bg-purple-50 dark:bg-purple-900/30'>
            <Building className='w-6 h-6 text-purple-600 dark:text-purple-400' />
          </div>
        </div>
      </div>

      {/* Total Expenses Card */}
      <div className='bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-100 dark:border-gray-700'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='text-gray-500 dark:text-gray-300 text-sm font-medium'>Total Expenses</p>
            <p className='text-2xl font-bold text-gray-800 dark:text-white mt-1'>
              ₹{safeValue(reportData?.expenses?.summary?.totalExpenses, 0).toLocaleString()}
            </p>
          </div>
          <div className='p-3 rounded-full bg-red-50 dark:bg-red-900/30'>
            <BarChart3 className='w-6 h-6 text-red-600 dark:text-red-400' />
          </div>
        </div>
      </div>
    </div>
  )

  // Bookings Report Component with safe data access
  const formatDate = date => {
    if (!date) return 'N/A'

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date))
  }

  const formatAmount = amount => {
    if (amount === null || amount === undefined) return '—'
    return `₹${Number(amount).toLocaleString('en-IN')}`
  }

  const BookingsReport = () => {
    const bookings = reportData?.bookings?.bookings || []
    const summary = reportData?.bookings?.summary || {}

    return (
      <div className='space-y-6'>
        {/* SUMMARY CARDS */}
        <div className='bg-white rounded-xl shadow-sm p-6 border border-gray-100'>
          <h3 className='text-lg font-semibold mb-4'>Booking Summary</h3>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            {[
              {
                label: 'Total Bookings',
                value: safeValue(reportData?.bookings?.summary?.adjustedBookings, 0),
                color: 'blue-600'
              },
              {
                label: 'Future Booking',
                value: safeValue(reportData?.bookings?.summary?.advanceBookings, 0),
                color: 'blue-600'
              },
              { label: 'Total Paid', value: formatAmount(summary.totalPaidAmount), color: 'green-600' },
              { label: 'Total Due', value: formatAmount(summary.totalDueAmount), color: 'orange-600' }
            ].map((item, i) => (
              <div key={i} className='text-center p-4 rounded-lg border hover:shadow-md transition'>
                <p className={`text-xl font-bold text-${item.color}`}>{item.value}</p>
                <p className='text-gray-600 text-sm'>{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* BOOKINGS TABLE */}
        <div className='bg-white rounded-xl shadow-sm p-6 border'>
          <h3 className='text-lg font-semibold mb-4'>Recent Bookings</h3>

          {bookings.length === 0 ? (
            <div className='text-center text-gray-500 py-10'>No bookings found for selected range</div>
          ) : (
            <div className='overflow-x-auto'>
              <table className='min-w-full divide-y divide-gray-200'>
                <thead className='bg-gray-50'>
                  <tr>
                    {['Booking Ref', 'Customer', 'Date & Time', 'Rooms', 'Total Amount', 'Paid', 'Status'].map(h => (
                      <th key={h} className='px-4 py-3 text-xs font-semibold text-gray-500 uppercase text-left'>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className='divide-y'>
                  {bookings.slice(0, 10).map((b, index) => {
                    const isCheckedOut = b.totalAmount !== null && b.totalAmount !== undefined
                    const paid = safeValue(b.paidAmount, 0)

                    return (
                      <tr key={index} className='hover:bg-gray-50'>
                        <td className='px-4 py-3 text-sm'>{b.bookingRef}</td>
                        <td className='px-4 py-3 text-sm'>{b.customerName}</td>
                        <td className='px-4 py-3 text-sm text-gray-700'>{formatDate(b.bookingDate)}</td>

                        <td className='px-4 py-3 text-sm'>{b.roomNumbers?.join(', ') || 'N/A'}</td>

                        <td className='px-4 py-3 text-sm font-medium'>
                          {isCheckedOut ? (
                            formatAmount(b.totalAmount)
                          ) : (
                            <span className='text-yellow-600'>Not Checked Out</span>
                          )}
                        </td>

                        <td className='px-4 py-3 text-sm font-medium'>{formatAmount(paid)}</td>

                        <td className='px-4 py-3 text-sm'>
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              !isCheckedOut
                                ? 'bg-gray-100 text-gray-700'
                                : paid === b.totalAmount
                                  ? 'bg-green-100 text-green-700'
                                  : paid > 0
                                    ? 'bg-yellow-100 text-yellow-700'
                                    : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {!isCheckedOut
                              ? 'Ongoing'
                              : paid === b.totalAmount
                                ? 'Paid'
                                : paid > 0
                                  ? 'Partial'
                                  : 'Unpaid'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Revenue Report Component with safe data access
  const RevenueReport = () => {
    const summary = reportData?.revenue?.summary || {}

    return (
      <div className='space-y-6'>
        <div className='bg-white rounded-xl shadow-sm p-6'>
          <h3 className='text-lg font-semibold mb-4'>Revenue Summary</h3>
          <div className='grid grid-cols-1 md:grid-cols-4 gap-4'>
            <div className='text-center'>
              <p className='text-2xl font-bold text-green-600'>
                ₹{safeValue(summary.totalRevenue, 0).toLocaleString()}
              </p>
              <p className='text-gray-600'>Total Revenue</p>
            </div>
            <div className='text-center'>
              <p className='text-2xl font-bold text-blue-600'>{safeValue(summary.totalPayments, 0)}</p>
              <p className='text-gray-600'>Total Payments</p>
            </div>
            <div className='text-center'>
              <p className='text-2xl font-bold text-purple-600'>
                ₹{safeValue(summary.averagePayment, 0).toLocaleString()}
              </p>
              <p className='text-gray-600'>Average Payment</p>
            </div>
            <div className='text-center'>
              <p className='text-2xl font-bold text-orange-600'>Mixed</p>
              <p className='text-gray-600'>Payment Methods</p>
            </div>
          </div>
        </div>

        <div className='bg-white rounded-xl shadow-sm p-6'>
          <h3 className='text-lg font-semibold mb-4'>Payment Methods Breakdown</h3>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div className='bg-green-50 rounded-lg p-4'>
              <div className='flex items-center justify-between'>
                <span className='text-green-800 font-medium'>Cash</span>
                <span className='text-green-600 font-bold'>
                  ₹{safeValue(summary.paymentMethods?.cash, 0).toLocaleString()}
                </span>
              </div>
            </div>
            <div className='bg-blue-50 rounded-lg p-4'>
              <div className='flex items-center justify-between'>
                <span className='text-blue-800 font-medium'>Card</span>
                <span className='text-blue-600 font-bold'>
                  ₹{safeValue(summary.paymentMethods?.card, 0).toLocaleString()}
                </span>
              </div>
            </div>
            <div className='bg-purple-50 rounded-lg p-4'>
              <div className='flex items-center justify-between'>
                <span className='text-purple-800 font-medium'>Online</span>
                <span className='text-purple-600 font-bold'>
                  ₹{safeValue(summary.paymentMethods?.online, 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Expenses Report Component with safe data access
  const ExpensesReport = () => {
    const summary = reportData?.expenses?.summary || {}
    const categoryBreakdown = summary.categoryBreakdown || []

    return (
      <div className='space-y-6'>
        <div className='bg-white rounded-xl shadow-sm p-6 border border-gray-100'>
          <h3 className='text-lg font-semibold mb-4'>Expenses Summary</h3>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div className='bg-gradient-to-br from-red-50 to-red-100 p-4 rounded-lg border border-red-100'>
              <div className='text-center'>
                <p className='text-2xl font-bold text-red-600'>
                  ₹{safeValue(summary.totalExpenses, 0).toLocaleString('en-IN')}
                </p>
                <p className='text-gray-600 mt-1'>Total Expenses</p>
              </div>
            </div>

            <div className='bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg border border-blue-100'>
              <div className='text-center'>
                <p className='text-2xl font-bold text-blue-600'>{safeValue(summary.totalTransactions, 0)}</p>
                <p className='text-gray-600 mt-1'>Total Transactions</p>
              </div>
            </div>

            <div className='bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg border border-purple-100'>
              <div className='text-center'>
                <p className='text-2xl font-bold text-purple-600'>
                  ₹{safeValue(summary.averageExpense, 0).toLocaleString('en-IN')}
                </p>
                <p className='text-gray-600 mt-1'>Average Expense</p>
              </div>
            </div>
          </div>
        </div>

        <div className='bg-white rounded-xl shadow-sm p-6 border border-gray-100'>
          <div className='flex justify-between items-center mb-4'>
            <h3 className='text-lg font-semibold'>Category Breakdown</h3>
            <span className='text-sm text-gray-500'>{categoryBreakdown.length} categories</span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className='text-center py-8 text-gray-500'>No expense categories found</div>
          ) : (
            <div className='space-y-2'>
              {categoryBreakdown.map(category => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className='w-full flex items-center justify-between p-4 rounded-lg border border-gray-100 hover:border-blue-200 transition-all hover:shadow-sm bg-white'
                >
                  <div className='flex items-center'>
                    <div
                      className={`w-3 h-3 rounded-full mr-3 ${category.count > 0 ? 'bg-blue-500' : 'bg-gray-300'}`}
                    />
                    <span className={`font-medium ${category.count > 0 ? 'text-gray-800' : 'text-gray-500'}`}>
                      {category.name}
                    </span>
                  </div>

                  <div className='text-right'>
                    <p className='font-bold text-gray-900'>₹{safeValue(category.total, 0).toLocaleString('en-IN')}</p>
                    <p className='text-xs text-gray-600'>
                      {category.count} {category.count === 1 ? 'transaction' : 'transactions'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  const selectCustomer = customer => {
    setPhoneNumber(customer.phoneNumber)
    setCustomerName(customer.name)
    setcustomerid(customer.id)
    setShowSuggestions(false)
    setCustomerSuggestions([])
    setHasSelected(true)
  }
  const TaxReport = () => {
    const tax = reportData?.tax || {}

    return (
      <div className='space-y-6'>
        <div className='bg-white p-6 rounded-xl shadow border'>
          <h3 className='text-lg font-bold mb-4'>Tax Summary</h3>

          <div className='grid md:grid-cols-4 gap-4'>
            <Card label='IGST' value={tax.totalIGST} color='red' />
            <Card label='CGST' value={tax.totalCGST} color='yellow' />
            <Card label='SGST' value={tax.totalSGST} color='yellow' />
            <Card label='Total Tax' value={tax.totalTax} color='green' />
          </div>
        </div>
      </div>
    )
  }

  const Card = ({ label, value, color }) => (
    <div className='p-4 border rounded-xl text-center shadow-sm hover:shadow-lg'>
      <p className={`text-2xl font-bold text-${color}-600`}>₹{value.toLocaleString()}</p>
      <p className='text-gray-600'>{label}</p>
    </div>
  )

  return (
    <ErrorBoundary>
      <div className='container mx-auto p-6'>
        <div className='flex justify-between items-center mb-6'>
          <h1 className='text-2xl font-bold'>Revenue Report</h1>
          <RevenueExport
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            roomid={selectedRoom}
            customerid={customerid}
          />
        </div>

        {/* Filters */}
        <div className='grid grid-cols-1 md:grid-cols-4 gap-4 mb-6'>
          <div>
            <label htmlFor='startDate' className='block text-sm font-medium mb-2'>
              Start Date
            </label>
            <input
              id='startDate'
              type='date'
              value={dateRange.startDate}
              onChange={e => setDateRange(prev => ({ ...prev, startDate: e.target.value }))}
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500'
            />
          </div>

          <div>
            <label htmlFor='endDate' className='block text-sm font-medium mb-2'>
              End Date
            </label>
            <input
              id='endDate'
              type='date'
              value={dateRange.endDate}
              onChange={e => setDateRange(prev => ({ ...prev, endDate: e.target.value }))}
              className='w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500'
            />
          </div>

          <div className='relative'>
            <label className='block text-gray-700 font-semibold mb-1'>Customer</label>
            <input
              type='text'
              value={phoneNumber}
              onChange={handlePhoneChange}
              className='w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500'
            />
            {showSuggestions && (
              <div className='absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto'>
                {customerSuggestions.map(customer => (
                  <div
                    key={customer.id}
                    className='px-4 py-2 hover:bg-blue-50 cursor-pointer'
                    onClick={() => selectCustomer(customer)}
                  >
                    <div className='font-medium'>{customer.name}</div>
                    <div className='text-sm text-gray-600'>{customer.phoneNumber}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor='room-select' className='block text-sm font-medium text-gray-700'>
              Select Room
            </label>
            <select
              id='room-select'
              value={selectedRoom}
              onChange={e => setSelectedRoom(e.target.value)}
              className='mt-1 block w-full px-3 py-2 border-gray-300 focus:ring-blue-500 rounded-md'
            >
              <option value=''>-- Select a room --</option>
              {room.map(r => (
                <option key={r.id} value={r.id}>
                  {r.roomNumber} - {r.type?.name || 'N/A'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className='mb-6'>
            <ErrorDisplay message={error} onRetry={fetchReportData} />
          </div>
        )}

        {/* Overview Cards */}
        {loading ? <LoadingSkeleton /> : <OverviewCards />}

        {/* Tabs */}
        <div className='bg-white rounded-xl shadow-sm mb-8 border border-gray-100'>
          <div className='border-b border-gray-200'>
            <nav className='flex'>
              {[
                { id: 'overview', label: 'Overview', icon: BarChart3 },
                { id: 'bookings', label: 'Bookings', icon: Users },
                { id: 'revenue', label: 'Revenue', icon: DollarSign },
                { id: 'expenses', label: 'Expenses', icon: TrendingUp },
                { id: 'tax', label: 'Tax Report', icon: TrendingDown }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex-1 flex flex-col items-center py-4 font-medium text-sm transition-all ${
                    activeTab === tab.id ? 'text-blue-600' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <div className='flex items-center gap-2'>
                    <tab.icon className={`w-5 h-5 ${activeTab === tab.id ? 'text-blue-500' : 'text-gray-400'}`} />
                    <span>{tab.label}</span>
                  </div>
                  <div
                    className={`absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 transition-all ${
                      activeTab === tab.id ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Content Based on Active Tab */}
        <div className='min-h-96'>
          {loading ? (
            <div className='flex items-center justify-center h-64'>
              <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600'></div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
                  <div className='bg-white rounded-xl shadow-sm p-6'>
                    <h3 className='text-lg font-semibold mb-4'>Revenue Trend</h3>
                    <div className='h-64 flex items-center justify-center bg-gray-50 rounded-lg'>
                      <LineChart className='w-12 h-12 text-gray-400' />
                      <span className='ml-2 text-gray-500'>Revenue chart will be displayed here</span>
                    </div>
                  </div>
                  <div className='bg-white rounded-xl shadow-sm p-6'>
                    <h3 className='text-lg font-semibold mb-4'>Booking Distribution</h3>
                    <div className='h-64 flex items-center justify-center bg-gray-50 rounded-lg'>
                      <PieChart className='w-12 h-12 text-gray-400' />
                      <span className='ml-2 text-gray-500'>Booking chart will be displayed here</span>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === 'bookings' && <BookingsReport />}
              {activeTab === 'revenue' && <RevenueReport />}
              {activeTab === 'expenses' && <ExpensesReport />}
              {activeTab === 'tax' && <TaxReport />}
            </>
          )}
        </div>

        {/* Category Details Modal */}
        {selectedCategory && (
          <CategoryDetailsModal
            categoryId={selectedCategory}
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            onClose={() => setSelectedCategory(null)}
          />
        )}
      </div>
    </ErrorBoundary>
  )
}
