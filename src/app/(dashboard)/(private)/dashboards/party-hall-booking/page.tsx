'use client'
import { TransparentLoader } from '@/components/transparent'
import {
    AlertCircle,
    Calendar,
    ChevronDown,
    ChevronDownIcon,
    Eye,
    Filter,
    Loader2,
    Pencil,
    RotateCcw,
    Trash2,
    X
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import { useAuth } from '@/contexts/AuthContext'

type Booking = {
    //bookingref: string
    name: string
    mobile: string
    id: number
    date: string
    hallNumber: string
    createdAt: string
    bookingStatus: number
    hallNumbers: string[]
}
type BookingType = {
    id: number
    bookingref: string
    isonline: boolean
    bookedHalls: Booking[]
}
type BookingWithPayments = {
    isonline: boolean
    customerId: number
    arriveFrom?: string
    bookedRooms?: Booking[]
    payments?: {
        amount: string
        method: number
        bankAccountId?: number
        transactionid?: string
    }[]
}
interface BookingFilters {
    startDate?: string
    endDate?: string
    customerName?: string
    customerMobile?: string
    status?: string
}
type Customer = {
    id: number
    name: string
    mobile: string
}
const PartyHall = () => {
    const router = useRouter()
    const token = localStorage.getItem('token')
    const [bookings, setBookings] = useState<Booking[]>([])
    const [loading, setLoading] = useState(false)
    const [showFilters, setShowFilters] = useState(false)
    const [dateError, setDateError] = useState('')
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')
    const [bookingDate, setBookingDate] = useState('')
    const [mobile, setMobile] = useState('')
    const { user: currentUser } = useAuth()
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isModalLoading, setIsModalLoading] = useState(false)
    const isAdmin = currentUser?.role === 'ADMIN'
    const [isInitialLoad, setIsInitialLoad] = useState(true)
    const [showSuggestions, setShowSuggestions] = useState(false)
    const [customer, setCustomer] = useState<Customer | null>()
    const [editingBooking, setEditingBooking] = useState<BookingWithPayments | null>(null)
    const [showDeleteModal, setShowDeleteModal] = useState(false)
    const [statusFilter, setStatusFilter] = useState('')
    const [customerName, setCustomerName] = useState('')
    const [customerMobile, setCustomerMobile] = useState('')
    const [selectedBooking, setSelectedBooking] = useState<BookingType | null>(null)
    const [selectedBookingId, setSelectedBookingId] = useState('')
    const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([])
    const [hasSelected, setHasSelected] = useState(false)
    const [currentPage, setCurrentPage] = useState(1)
    const [pageSize, setPageSize] = useState(10)
    const [appliedFilters, setAppliedFilters] = useState<BookingFilters>({})
    const itemsPerPage = 10

    const openModal = (bookingId: any) => {
        setSelectedBookingId(bookingId)
        setIsModalOpen(true)
    }
    const [dropdownState, setDropdownState] = useState<{
        id: number | null
        x: number
        y: number
    }>({ id: null, x: 0, y: 0 })

    const formatDateWithDay = (dateString: string) => {
        const date = new Date(dateString)
        return date
            .toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'long',
                day: 'numeric',
                year: 'numeric'
            })
            .replace(/,/, ' ·')
    }
    const getTimeOnly = (date: Date | string) => {
        return new Date(date).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        })
    }
    const applyFilters = () => {
        if (!validateDates()) return

        setLoading(true)

        setTimeout(() => {
            setAppliedFilters({
                startDate,
                endDate,
                customerName: customer?.name || customerName,
                customerMobile: mobile,
                status: statusFilter
            })
            setCurrentPage(1)
            setLoading(false)
        }, 150)
    }

    const resetFilters = () => {
        setLoading(true)

        setTimeout(() => {
            setBookingDate('')
            setStartDate('')
            setEndDate('')
            setCustomerName('')
            setCustomer(null)
            setMobile('')
            setStatusFilter('')
            setAppliedFilters({})
            setCurrentPage(1)

            setLoading(false)
        }, 150)
    }

    const validateDates = () => {
        if (startDate && !endDate) {
            setDateError('Please select both start and end dates')
            return false
        }
        if (endDate && !startDate) {
            setDateError('Please select both start and end dates')
            return false
        }
        if (startDate && endDate && endDate < startDate) {
            setDateError('End date cannot be before start date')
            return false
        }
        setDateError('')
        return true
    }
    const selectCustomer = (selectedCustomer: Customer) => {
        setCustomer(selectedCustomer)
        setMobile(selectedCustomer.mobile)
        setShowSuggestions(false)
        setCustomerSuggestions([])
        setHasSelected(true)
    }
    const closeFilters = () => {
        setShowFilters(false)
    }
    const handleMobileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const mobile = e.target.value
        setMobile(mobile)
        setHasSelected(false)
    }
    const handleDropdownOpen = (e: React.MouseEvent, id: number) => {
        const rect = e.currentTarget.getBoundingClientRect()
        setDropdownState(prev =>
            prev.id === id
                ? { id: null, x: 0, y: 0 } // toggle off if same ID
                : { id, x: rect.left, y: rect.bottom }
        )
    }
    const handleDropdownAction = (e: React.MouseEvent, action: () => void) => {
        e.stopPropagation()
        e.nativeEvent.stopImmediatePropagation()
        setDropdownState({ id: null, x: 0, y: 0 })
        action()
    }
    useEffect(() => {
        const debounceTimeout = setTimeout(() => {
            if (mobile && !hasSelected) {
                searchCustomerByMobile(mobile)
            }
        }, 300)
        return () => clearTimeout(debounceTimeout)
    }, [mobile, hasSelected])
    const searchCustomerByMobile = async (mobile: string) => {
        if (mobile.length < 3 || hasSelected) {
            setCustomerSuggestions([])
            setShowSuggestions(false)
            return
        }
        try {
            setShowSuggestions(true)
        } catch (error) {
            console.error('Failed to fetch customers', error)
        }
    }
    const goToAddBooking = () => {
        setLoading(true)
        router.push('/dashboards/party-hall-booking/create')
    }

    const fetchBooking = async () => {
        try {
            const response = await fetch('/api/party-hall', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                }
            })
            if (!response) throw new Error('Failed to fetch data')
            const data = await response.json()
            console.log('full data', data)
            console.log('array', data.data)
            setBookings(data.data)
        } catch (error) { }
    }
    useEffect(() => {
        fetchBooking()
    }, [])

    useEffect(() => {
        if (bookings.length > 0) {
            setIsInitialLoad(false)
        }
    }, [bookings])

    const filteredBookings = bookings.filter(b => {
        // Date filter
        if (appliedFilters.startDate && appliedFilters.endDate) {
            const bookingDate = new Date(b.date).toISOString().split('T')[0]
            if (bookingDate < appliedFilters.startDate || bookingDate > appliedFilters.endDate) {
                return false
            }
        }

        // Name filter
        if (appliedFilters.customerName?.trim()) {
            const search = appliedFilters.customerName.trim().toLowerCase()
            if (!b.name?.trim().toLowerCase().includes(search)) {
                return false
            }
        }

        // Mobile filter
        if (appliedFilters.customerMobile?.trim()) {
            if (!b.mobile?.includes(appliedFilters.customerMobile)) {
                return false
            }
        }

        // Status filter
        if (appliedFilters.status && appliedFilters.status !== '0,1') {
            if (String(b.bookingStatus) !== appliedFilters.status) {
                return false
            }
        }

        return true
    })

    const totalPages = Math.ceil(filteredBookings.length / itemsPerPage)
    const paginatedBookings = filteredBookings.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
    const totalEntries = filteredBookings.length

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1)
        }
    }, [totalPages])

    return (
        <div>
            {isInitialLoad && <TransparentLoader />}
            <div className='px-6'>
                <div className='flex justify-between items-center mb-6'>
                    <h1 className='text-3xl font-bold text-indigo-600'>Party Hall Booking</h1>
                    <button
                        onClick={goToAddBooking}
                        className='bg-indigo-500 text-white px-4 py-2 rounded-lg hover:bg-indigo-600 transition cursor-pointer'
                    >
                        Add Party Hall Booking
                    </button>
                </div>
            </div>
            <div className='bg-white ml-6 mr-6 shadow-md rounded-lg p-5 border border-gray-200'>
                <div>
                    {/*Filter Section */}
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className='w-full flex justify-between items-center bg-white border border-gray-300 px-4 py-3 rounded-t-lg text-left hover:bg-gray-50 transition'
                    >
                        <div className='flex items-center gap-2'>
                            <Calendar size={18} />
                            <span className='font-medium text-gray-700'>Filter</span>
                        </div>
                        <ChevronDown
                            size={18}
                            className={`transform transition-transform duration-300 ${showFilters ? 'rotate-180' : ''}`}
                        />
                    </button>
                    {/*Filter Panel */}
                    {showFilters && (
                        <div className='bg-white p-6 rounded-lg shadow-lg mb-6 relative border border-gray-200'>
                            {/* Header with close button */}
                            <div className='flex justify-between items-center mb-6'>
                                <h3 className='text-lg font-semibold text-gray-800 flex items-center'>
                                    <Filter className='w-5 h-5 mr-2 text-blue-600' />
                                    Filter Bookings
                                </h3>
                                <button
                                    onClick={closeFilters}
                                    className='p-1.5 hover:bg-gray-100 rounded-full transition-colors duration-200'
                                    aria-label='Close filters'
                                >
                                    <X size={20} className='text-gray-500 hover:text-gray-700' />
                                </button>
                            </div>

                            {/* Error Message */}
                            {dateError && (
                                <div className='mb-6 p-3 bg-red-50 text-red-600 rounded-md flex items-start border border-red-100'>
                                    <AlertCircle className='w-5 h-5 mr-2 mt-0.5 flex-shrink-0' />
                                    <span>{dateError}</span>
                                </div>
                            )}

                            {/* Filter Grid */}
                            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
                                {/* Start Date */}
                                <div className='space-y-2'>
                                    <label className='block text-sm font-medium text-gray-700'>Start Date</label>
                                    <div className='relative'>
                                        <input
                                            type='date'
                                            value={startDate}
                                            onChange={e => {
                                                setStartDate(e.target.value)
                                                setDateError('')
                                            }}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') validateDates()
                                            }}
                                            className='w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all'
                                            max={undefined}
                                        />
                                    </div>
                                </div>
                                {/* End Date */}
                                <div className='space-y-2'>
                                    <label className='block text-sm font-medium text-gray-700'>End Date</label>
                                    <div className='relative'>
                                        <input
                                            type='date'
                                            value={endDate}
                                            onChange={e => {
                                                const selectedEndDate = e.target.value
                                                if (startDate && selectedEndDate < startDate) {
                                                    setDateError('End date cannot be before start date')
                                                    return
                                                }
                                                setEndDate(selectedEndDate)
                                                setDateError('')
                                            }}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') validateDates()
                                            }}
                                            className='w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all'
                                            min={startDate || undefined}
                                        />
                                    </div>
                                </div>
                                {/* Customer */}
                                <div className='space-y-2'>
                                    <label className='block text-sm font-medium text-gray-700'>Customer</label>
                                    <div className='relative'>
                                        {hasSelected && customer ? (
                                            <div className='flex items-center justify-between w-full border border-gray-300 rounded-lg px-4 py-2.5 bg-gray-50'>
                                                <div>
                                                    <div className='font-medium text-gray-900'>{customer.name}</div>
                                                    <div className='text-sm text-gray-500'>{customer.mobile}</div>
                                                </div>
                                                <button
                                                    type='button'
                                                    onClick={() => {
                                                        setCustomer(null)
                                                        setHasSelected(false)
                                                        setMobile('')
                                                    }}
                                                    className='text-gray-400 hover:text-gray-600 transition-colors'
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <input
                                                    type='text'
                                                    value={mobile}
                                                    onChange={handleMobileChange}
                                                    className='w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all'
                                                    placeholder='Search by name or phone number'
                                                />
                                                {showSuggestions && customerSuggestions.length > 0 && (
                                                    <div className='absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg divide-y divide-gray-100 max-h-60 overflow-auto'>
                                                        {customerSuggestions.map(customer => (
                                                            <div
                                                                key={customer.id}
                                                                className='px-4 py-3 hover:bg-blue-50 cursor-pointer transition-colors'
                                                                onClick={() => selectCustomer(customer)}
                                                            >
                                                                <div className='font-medium text-gray-900'>{customer.name}</div>
                                                                <div className='text-sm text-gray-500'>{customer.mobile}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Status */}
                                <div className='space-y-2'>
                                    <label className='block text-sm font-medium text-gray-700'>Status</label>
                                    <div className='relative'>
                                        <select
                                            value={statusFilter}
                                            onChange={e => setStatusFilter(e.target.value)}
                                            className='w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 appearance-none transition-all bg-white'
                                        >
                                            <option value=''>Select status</option>
                                            <option value='0'>Checked Out</option>
                                            <option value='1'>Checked In</option>
                                            <option value='0,1'>Both</option>
                                            <option value='2'>Advance</option>
                                        </select>
                                        <ChevronDown className='absolute right-3 top-2 text-gray-400 pointer-events-none' />
                                    </div>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className='flex justify-end gap-3 mt-8'>
                                <button
                                    onClick={resetFilters}
                                    className='px-5 py-2.5 rounded-lg font-medium transition-colors duration-200 flex items-center gap-2 text-gray-700 hover:bg-gray-100 border border-gray-300'
                                >
                                    <RotateCcw className='w-4 h-4' />
                                    Reset
                                </button>
                                <button
                                    onClick={applyFilters}
                                    className='px-5 py-2.5 rounded-lg font-medium transition-colors duration-200 flex items-center gap-2 text-white bg-blue-600 hover:bg-blue-700 shadow-sm'
                                >
                                    <Filter className='w-4 h-4' />
                                    Apply Filters
                                </button>
                            </div>
                        </div>
                    )}
                </div>
                {/*Table */}
                <div className='bg-white rounded-xl shadow-lg relative border border-gray-100 mt-3'>
                    {loading && (
                        <div className='absolute inset-0 bg-white/60 flex items-center justify-center z-10'>
                            <Loader2 className='w-6 h-6 animate-spin' />
                        </div>
                    )}
                    <div className='overflow-x-auto border rounded-lg shadow-sm'>
                        <table className='min-w-full divide-y divide-gray-200'>
                            <thead className='bg-blue-50/60'>
                                <tr>
                                    {['Sl.No', 'Actions', 'Customer', 'Function Date', 'Created Date', 'Hall Numbers', 'Status'].map(
                                        header => (
                                            <th
                                                key={header}
                                                className='px-6 py-4 text-left text-sm font-semibold text-blue-800 uppercase tracking-wider border-b'
                                            >
                                                {header}
                                            </th>
                                        )
                                    )}
                                </tr>
                            </thead>
                            <tbody className='bg-white divide-y divide-gray-100'>
                                {isInitialLoad ? (
                                    <tr>
                                        <td colSpan={8} className='px-6 py-8 text-center'>
                                            <div className='flex justify-center'>
                                                <Loader2 className='w-6 h-6 animate-spin' />
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredBookings.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className='px-6 py-8 text-center text-gray-400'>
                                            <div className='flex flex-col items-center justify-center'>
                                                <span className='text-2xl mb-2'>📭</span>
                                                No bookings found
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedBookings.map((booking: any, index) => (
                                        <tr
                                            key={booking.id}
                                            className='hover:bg-gray-50 transition-colors cursor-pointer '
                                        // onClick={() =>
                                        //     router.push(`/dashboards/booking/details?id=${booking.id}`)}
                                        >
                                            {/* Booking Ref */}
                                            <td className='pl-6 whitespace-nowrap border-r border-b'>
                                                <div className='font-medium text-gray-900'>{index + 1 + (currentPage - 1) * itemsPerPage}</div>
                                            </td>
                                            <td className='pl-6 whitespace-nowrap border-r border-b'>
                                                <div className='flex items-center'>
                                                    <button
                                                        onClick={e => handleDropdownOpen(e, booking.id)}
                                                        className='flex items-center space-x-2 group relative'
                                                    >
                                                        <span className='font-medium text-blue-600 group-hover:text-blue-800 transition-colors duration-300'>
                                                            {'Action'}
                                                            {/* <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-blue-600 group-hover:w-full transition-all duration-300 ease-out"></span> */}
                                                        </span>
                                                        <div className='relative flex items-center'>
                                                            <ChevronDownIcon
                                                                className={`h-5 w-5 text-blue-500 group-hover:text-blue-700 transition-all duration-300 ${dropdownState.id === booking.id ? 'rotate-180' : ''
                                                                    }`}
                                                            />
                                                            {/* <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-blue-600 group-hover:w-full transition-all duration-300 ease-out"></span> */}
                                                        </div>
                                                        <span className='absolute -bottom-1 -left-1 w-0 h-0.5 bg-blue-600 group-hover:w-full transition-all duration-300 ease-out'></span>
                                                    </button>

                                                    {dropdownState.id === booking.id && (
                                                        <div
                                                            className='dropdown-container fixed z-50 bg-white rounded-md shadow-lg border border-gray-200 py-1 w-48 overflow-hidden'
                                                            style={{
                                                                top: dropdownState.y,
                                                                left: dropdownState.x
                                                            }}
                                                            onClick={e => e.stopPropagation()}
                                                        >
                                                            <button
                                                                className='flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors duration-150'
                                                                onClick={e =>
                                                                    handleDropdownAction(e, () => {
                                                                        openModal(booking.id)
                                                                    })
                                                                }
                                                            >
                                                                <Eye className='w-4 h-4 mr-3' />
                                                                View Details
                                                            </button>
                                                            <button
                                                                className={`flex items-center w-full px-4 py-2 text-sm transition-colors duration-150 ${booking.bookingStatus !== 1 || !isAdmin
                                                                        ? 'text-gray-400 cursor-not-allowed hover:bg-transparent'
                                                                        : 'text-gray-700 hover:bg-blue-50 hover:text-blue-600'
                                                                    }`}
                                                                onClick={async e => {
                                                                    e.stopPropagation()

                                                                    // Check if booking is in Checkin status (1)
                                                                    if (booking.bookingStatus !== 1) {
                                                                        toast.error('This booking cannot be edited')
                                                                        return
                                                                    }

                                                                    // Check admin permission
                                                                    if (!isAdmin) {
                                                                        toast.error('Only Admin has access to edit')
                                                                        return
                                                                    }

                                                                    setIsModalLoading(true)
                                                                    toast.loading('Opening booking editor...', {
                                                                        toastId: 'edit-booking-loading'
                                                                    })
                                                                    setSelectedBooking(booking)
                                                                    //setEditingBooking(true)
                                                                    setIsModalLoading(false)
                                                                }}
                                                                disabled={booking.bookingStatus !== 1 || !isAdmin}
                                                            >
                                                                <Pencil
                                                                    className={`w-4 h-4 mr-3 ${booking.bookingStatus !== 1 || !isAdmin ? 'opacity-50' : ''
                                                                        }`}
                                                                />
                                                                Edit
                                                                {/* {booking.bookingStatus !== 1 && isAdmin && (
                                                                        <span className="ml-2 text-xs text-gray-500">(Checkin only)</span>
                                                                    )} */}
                                                            </button>
                                                            <button
                                                                className={`flex items-center w-full px-4 py-2 text-sm transition-colors duration-150 ${booking.bookingStatus === 0 || (!isAdmin && booking.bookingStatus !== 0)
                                                                        ? 'text-gray-400 cursor-not-allowed'
                                                                        : 'text-red-600 hover:bg-red-50'
                                                                    }`}
                                                                onClick={e => {
                                                                    e.stopPropagation()

                                                                    // Status-based restrictions
                                                                    if (booking.bookingStatus === 0) {
                                                                        toast.error('Checkout bookings cannot be deleted')
                                                                        return
                                                                    }

                                                                    // Admin permission check
                                                                    if (!isAdmin) {
                                                                        toast.error('Only Admin has access to Delete')
                                                                        return
                                                                    }

                                                                    setSelectedBooking(booking)
                                                                    setShowDeleteModal(true)
                                                                }}
                                                                disabled={booking.bookingStatus === 0 || !isAdmin}
                                                            >
                                                                <Trash2
                                                                    className={`w-4 h-4 mr-3 ${booking.bookingStatus === 0 || !isAdmin ? 'opacity-50' : ''
                                                                        }`}
                                                                />
                                                                Delete
                                                                {/* {booking.bookingStatus === 0 && (
                                                                        <span className="ml-2 text-xs text-gray-500">(Locked)</span>
                                                                    )} */}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Check-In */}
                                            {/* <td className='px-6 py-4 whitespace-nowrap text-sm border-r border-b'>
                        <div className='flex flex-col'>
                          <span className='font-medium text-gray-900'>{formatDateWithDay(booking.checkIn)}</span>
                          <span className='text-gray-500 text-xs'>{getTimeOnly(booking.checkIn)}</span>
                        </div>
                      </td> */}

                                            {/* Customer */}
                                            <td className='px-6 py-4 whitespace-nowrap border-r border-b'>
                                                <div className='flex flex-col'>
                                                    <span className='text-gray-900 font-medium'>{booking.name}</span>
                                                    <span className='text-gray-500 text-sm'>{booking.mobile}</span>
                                                </div>
                                            </td>

                                            <td className='px-6 py-4 whitespace-nowrap border-r border-b'>
                                                <div className='flex flex-col'>
                                                    <div className='flex flex-col items-center'>
                                                        <span className='font-medium text-gray-900'>
                                                            {booking.date ? formatDateWithDay(booking.date) : '—'}
                                                        </span>
                                                        <span className='text-gray-500 text-sm'>
                                                            {booking.date ? getTimeOnly(booking.date) : ''}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className='px-6 py-4 whitespace-nowrap border-r border-b'>
                                                <div className='flex flex-col'>
                                                    <div className='flex flex-col items-center'>
                                                        <span className='font-medium text-gray-900'>
                                                            {booking.date ? formatDateWithDay(booking.createdAt) : '—'}
                                                        </span>
                                                        <span className='text-gray-500 text-sm'>
                                                            {booking.date ? getTimeOnly(booking.createdAt) : ''}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Room Numbers */}
                                            <td className='px-6 py-4 whitespace-nowrap border-r border-b'>
                                                <div className='flex flex-wrap gap-1 max-w-[160px]'>
                                                    {booking.hallNumbers?.map((num: string) => (
                                                        <span
                                                            key={num}
                                                            className='px-2.5 py-1 bg-gray-100 rounded-md text-gray-700 text-sm font-mono'
                                                        >
                                                            {num}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>

                                            {/* Booked By */}
                                            {/* <td className='px-6 py-4 whitespace-nowrap text-gray-600 border-r border-b'>
                        {booking.bookedBy}
                      </td> */}

                                            {/* Status */}
                                            <td className='px-6 py-4 whitespace-nowrap border-b'>
                                                <span
                                                    className={`px-3 py-1 rounded-full text-xs font-medium ${booking.bookingStatus === 1 // Checkin
                                                            ? 'bg-green-100 text-green-800'
                                                            : booking.bookingStatus === 0 // Checkout
                                                                ? 'bg-blue-100 text-blue-800'
                                                                : booking.bookingStatus === 2 // Advance
                                                                    ? 'bg-yellow-100 text-yellow-800'
                                                                    : booking.bookingStatus === 3 // Cancelled
                                                                        ? 'bg-red-100 text-red-800'
                                                                        : 'bg-gray-100 text-gray-800'
                                                        }`}
                                                >
                                                    {booking.bookingStatus === 1
                                                        ? 'Checkin'
                                                        : booking.bookingStatus === 0
                                                            ? 'Checkout'
                                                            : booking.bookingStatus === 2
                                                                ? 'Advance'
                                                                : booking.bookingStatus === 3
                                                                    ? 'Cancelled'
                                                                    : 'Unknown'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                        {/*Pagination controls */}
                        <div className='flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200'>
                            <div className='flex items-center space-x-4'>
                                <span className='text-sm text-gray-700'>
                                    Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalEntries)} of{' '}
                                    {totalEntries} entries
                                </span>

                                <select
                                    value={pageSize}
                                    onChange={e => {
                                        setPageSize(Number(e.target.value))
                                        setCurrentPage(1)
                                    }}
                                    className='border rounded-md px-2 py-1 text-sm'
                                >
                                    {[10, 25, 50].map(size => (
                                        <option key={size} value={size}>
                                            Show {size}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className='flex space-x-2'>
                                <button
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    className='px-3 py-1 text-sm border rounded-md disabled:opacity-50 disabled:cursor-not-allowed'
                                >
                                    Previous
                                </button>

                                <span className='px-3 py-1 text-sm'>
                                    Page {currentPage} of {totalPages || 1}
                                </span>

                                <button
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    disabled={currentPage === totalPages || totalPages === 0}
                                    className='px-3 py-1 text-sm border rounded-md disabled:opacity-50 disabled:cursor-not-allowed'
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default PartyHall
