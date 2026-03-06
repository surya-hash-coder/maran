// pages/booking-calendar.jsx
'use client'
import { useState, useEffect } from 'react'
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  isSameMonth,
  isSameDay,
  startOfWeek,
  addDays,
  isLeapYear
} from 'date-fns'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import DailyBookingDetails from '@/components/dailybooking'
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { TransparentLoader } from '@/components/transparent'
export default function BookingCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [calendarData, setCalendarData] = useState(null)
  const [selectedDate, setselectedDate] = useState(new Date())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showmodal, setShowmodal] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  useEffect(() => {
    fetchCalendarData()
  }, [currentDate])

  const [screenSize, setScreenSize] = useState('desktop')

  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth
      if (width < 640) {
        setScreenSize('mobile')
      } else if (width < 1024) {
        setScreenSize('tablet')
      } else {
        setScreenSize('desktop')
      }
    }

    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])
  const fetchCalendarData = async () => {
    try {
      setLoading(true)
      const startDate = format(startOfMonth(currentDate), 'yyyy-MM-dd')
      const endDate = format(endOfMonth(currentDate), 'yyyy-MM-dd')
      const response = await fetch(`/api/booking-calender?startDate=${startDate}&endDate=${endDate}`)
      if (!response.ok) {
        throw new Error('Failed to fetch calendar data')
      }
      const data = await response.json()
      setCalendarData(data)
      setLoading(false)
    } catch (err) {
      console.log('error', err)
      setError(err.message)
      setLoading(false)
    }
  }
  const goToPreviousMonth = () => {
    setCurrentDate(subMonths(currentDate, 1))
  }

  const goToNextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1))
  }
  const closeDetails = () => {
    setShowDetails(false)
    setSelectedDate(null)
  }
  const goToToday = () => {
    setCurrentDate(new Date())
  }

  const renderCalendar = () => {
    const monthStart = startOfMonth(currentDate)
    const monthEnd = endOfMonth(currentDate)
    const startDate = startOfWeek(monthStart) // Get the first day of the week containing the first day of month

    // Create array of days for calendar display (including days from prev/next months to fill weeks)
    const calendarDays = []
    let day = startDate

    // Fill 6 weeks (42 days) to ensure we have enough days for any month
    for (let i = 0; i < 42; i++) {
      calendarDays.push(day)
      day = addDays(day, 1)
    }
    // Get day headers (Sun, Mon, Tue, etc.)
    const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    return (
      <div className='bg-white rounded-xl shadow-lg ring-1 ring-gray-100/5 overflow-hidden'>
        {/* Header Section */}
        <div className='flex items-center justify-between p-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white'>
          <div className='flex items-center gap-4'>
            <button onClick={goToPreviousMonth} className='p-2 rounded-lg hover:bg-white/10 transition-colors'>
              <ArrowLeft className='w-5 h-5' />
            </button>
            <h2 className='text-2xl font-bold'>
              {format(currentDate, 'MMMM yyyy')}
              {currentDate.getMonth() === 1 && isLeapYear(currentDate) && ' (Leap Year)'}
            </h2>
          </div>

          <div className='flex items-center gap-3'>
            <button
              onClick={goToToday}
              className='flex items-center gap-2 px-4 py-2 bg-white/80 rounded-lg hover:bg-white/20 transition-colors'
            >
              <Calendar className='w-5 h-5' />
              <span>Today</span>
            </button>
            <button onClick={goToNextMonth} className='p-2 rounded-lg hover:bg-white/10 transition-colors'>
              <ArrowRight className='w-5 h-5' />
            </button>
          </div>
        </div>

        {/* Day Headers */}
        <div className='grid grid-cols-7 bg-gray-50/50 border-b border-gray-100'>
          {dayHeaders.map(day => (
            <div key={day} className='p-3 text-center text-sm font-medium text-gray-500 uppercase tracking-wider'>
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className='grid grid-cols-7 auto-rows-min gap-px bg-gray-100'>
          {calendarDays.map((day, index) => {
            const dateString = format(day, 'yyyy-MM-dd')
            const dayData = calendarData?.days[dateString] || {
              booked: 0,
              available: 0,
              requested: 0,
              totalRooms: 0
            }

            const isToday = isSameDay(day, new Date())
            const isCurrentMonth = isSameMonth(day, currentDate)

            return (
              <div
                key={index}
                className={`
                                        relative bg-gray-200 min-h-[120px] p-3 group
                                        ${!isCurrentMonth ? 'bg-gray-50/50' : ''}
                                        ${isToday ? 'ring-2 ring-blue-500' : ''}
                                        hover:bg-gray-50 transition-colors
                                    `}
                onClick={() => {
                  setselectedDate(day)
                  setShowmodal(true)
                }}
              >
                {/* Date Number */}
                <div className='flex items-center justify-between mb-2'>
                  <span
                    className={`text-sm font-medium ${isToday ? 'text-blue-600' : 'text-gray-500'}
                                        ${!isCurrentMonth ? 'text-gray-300' : ''}`}
                  >
                    {format(day, 'd')}
                  </span>

                  {/* Occupancy Indicator */}
                  {!loading && (
                    <div className='flex items-center gap-1 text-xs'>
                      <div className='w-2 h-2 rounded-full bg-red-600' />
                      <span>{dayData.booked}</span>
                      <div className='w-2 h-2 rounded-full bg-green-600' />
                      <span>{dayData.available}</span>
                    </div>
                  )}
                </div>

                {/* Visual Availability Bar */}
                {!loading && calendarData && (
                  <div className='mb-2'>
                    <div className='relative h-2 bg-gray-200 rounded-full overflow-hidden'>
                      <div
                        className='absolute left-0 h-full bg-red-600'
                        style={{ width: `${(dayData.booked / dayData.totalRooms) * 100}%` }}
                      />
                      <div
                        className='absolute h-full bg-green-600'
                        style={{
                          left: `${(dayData.booked / dayData.totalRooms) * 100}%`,
                          width: `${(dayData.available / dayData.totalRooms) * 100}%`
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Requested Rooms */}
                {!loading && dayData.requested > 0 && (
                  <div className='flex items-center gap-1 text-xs text-amber-700'>
                    <span className='w-2 h-2 rounded-full bg-amber-400' />
                    <span>{dayData.requested} Reserved</span>
                  </div>
                )}

                {/* Total Rooms Indicator */}
                {!loading && <div className='mt-1 text-xs text-gray-500 text-center'>{dayData.totalRooms} rooms</div>}

                {/* Loading State */}
                {loading && (
                  <div className='animate-pulse space-y-2'>
                    <div className='h-2 bg-gray-200 rounded' />
                    <div className='h-2 bg-gray-200 rounded' />
                  </div>
                )}
                {/* Hover Overlay */}
                {isCurrentMonth && (
                  <div className='absolute inset-0 pointer-events-none border-2 border-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity' />
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }
  const MobileBookingCalendar = () => {
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [showDateDetails, setShowDateDetails] = useState(false)
    const [pendingRequests, setPendingRequests] = useState([])
    const [staying, setStaying] = useState([])
    const [stats, setStats] = useState(null)
    const [todayCheckin, setTodayCheckin] = useState([])
    const [overstay, setOverstay] = useState([])
    const [checkout, setCheckout] = useState([])
    const [activeTab, setActiveTab] = useState('checkin')
    const [available, setavailable] = useState([])
    useEffect(() => {
      console.log('Selected date changed:', selectedDate)
      console.log('Show details:', showDateDetails)
    }, [selectedDate, showDateDetails])

    useEffect(() => {
      setShowDateDetails(true)
      fetchDailyDetails()
    }, [selectedDate])

    const fetchDailyDetails = async () => {
      try {
        setLoading(true)
        const formattedDate = format(selectedDate, 'yyyy-MM-dd')
        const response = await fetch(`/api/booking-details?date=${formattedDate}`)
        if (!response.ok) throw new Error('Failed to fetch daily booking details')
        const data = await response.json()
        setTodayCheckin(data.todayCheckin)
        setStaying(data.staying)
        setOverstay(data.overstay)
        setCheckout(data.checkout)
        setavailable(data.availableRooms)
        setPendingRequests(data.pendingRequests)
        setStats(data.stats)
        setLoading(false)
      } catch (err) {
        setError(err.message)
        setLoading(false)
      }
    }

    const combinedStayingGuests = [...staying, ...overstay]
    const totalStayingCount = (stats?.staying || 0) + (stats?.overstay || 0)
    const tabs = [
      { id: 'checkin', label: 'Today Check-in', count: stats?.todayCheckin || 0 },
      { id: 'staying', label: 'Currently Staying', count: totalStayingCount },
      { id: 'checkout', label: 'Checkout', count: stats?.checkout || 0 },
      { id: 'pending', label: 'Reserved', count: stats?.requested || 0 },
      { id: 'rooms', label: 'Available Rooms', count: stats?.available || 0 }
    ]

    const goToPreviousMonth = () => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
      if (
        selectedDate &&
        !isSameMonth(selectedDate, new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
      ) {
        setselectedDate(null)
      }
    }

    const goToNextMonth = () => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
      if (
        selectedDate &&
        !isSameMonth(selectedDate, new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
      ) {
        setselectedDate(null)
      } // Clear selection when changing months
    }

    const goToToday = () => {
      const today = new Date()
      setCurrentDate(today)
      setselectedDate(today)
    }

    const handleDateClick = async date => {
      if (!isSameMonth(date, currentDate)) return
      setselectedDate(date)
    }

    const renderCalendar = () => {
      const monthStart = startOfMonth(currentDate)
      const startDate = startOfWeek(monthStart)

      const calendarDays = []
      let day = startDate

      for (let i = 0; i < 42; i++) {
        calendarDays.push(day)
        day = addDays(day, 1)
      }

      const dayHeaders = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

      return (
        <div className='bg-white rounded-xl shadow-lg overflow-hidden border border-gray-200'>
          {/* Header */}
          <div className='flex items-center justify-between p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white'>
            <button
              onClick={goToPreviousMonth}
              className='p-2 rounded-lg hover:bg-white/20 active:bg-white/30 transition-colors'
            >
              <ChevronLeft className='w-5 h-5' />
            </button>

            <div className='text-center flex-1'>
              <h2 className='text-lg font-bold'>{format(currentDate, 'MMM yyyy')}</h2>
            </div>

            <button
              onClick={goToNextMonth}
              className='p-2 rounded-lg hover:bg-white/20 active:bg-white/30 transition-colors'
            >
              <ChevronRight className='w-5 h-5' />
            </button>
          </div>

          {/* Today Button */}
          <div className='p-3 bg-blue-50 border-b'>
            <button
              onClick={goToToday}
              className='w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors text-sm font-medium'
            >
              <Calendar className='w-4 h-4' />
              <span>Go to Today</span>
            </button>
          </div>

          {/* Day Headers */}
          <div className='grid grid-cols-7 bg-gray-50 border-b'>
            {dayHeaders.map((day, index) => (
              <div key={index} className='p-3 text-center text-xs font-medium text-gray-500 uppercase'>
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className='grid grid-cols-7 gap-px bg-gray-100'>
            {calendarDays.map((day, index) => {
              const dateString = format(day, 'yyyy-MM-dd')
              const dayData = calendarData?.days[dateString] || {
                booked: 0,
                available: 0,
                requested: 0,
                totalRooms: 0
              }

              const isToday = isSameDay(day, new Date())
              const isCurrentMonth = isSameMonth(day, currentDate)
              const isSelected = selectedDate && isSameDay(day, selectedDate)
              const occupancyRate = dayData.totalRooms > 0 ? (dayData.booked / dayData.totalRooms) * 100 : 0

              return (
                <div
                  key={index}
                  className={`
                  relative bg-white min-h-[50px] p-2 flex flex-col items-center justify-center cursor-pointer transition-all duration-200
                  ${!isCurrentMonth ? 'bg-gray-50/50 text-gray-300' : ''}
                  ${isToday ? 'ring-2 ring-blue-500' : ''}
                  ${isSelected ? 'bg-blue-100 ring-2 ring-blue-400' : ''}
                  ${isCurrentMonth ? 'hover:bg-gray-50 active:bg-blue-50' : ''}
                `}
                  onClick={() => handleDateClick(day)}
                >
                  {/* Date Number */}
                  <span
                    className={`text-sm font-medium mb-1 ${
                      isToday
                        ? 'text-blue-600 font-bold'
                        : isSelected
                          ? 'text-blue-700 font-semibold'
                          : !isCurrentMonth
                            ? 'text-gray-300'
                            : 'text-gray-700'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>

                  {/* Status Indicator Dots */}
                  {!loading && isCurrentMonth && dayData.totalRooms > 0 && (
                    <div className='flex gap-1'>
                      {/* High occupancy indicator */}
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          occupancyRate >= 90
                            ? 'bg-red-500'
                            : occupancyRate >= 70
                              ? 'bg-yellow-500'
                              : occupancyRate > 0
                                ? 'bg-green-500'
                                : 'bg-gray-300'
                        }`}
                      />

                      {/* Requested rooms indicator */}
                      {dayData.requested > 0 && <div className='w-1.5 h-1.5 rounded-full bg-amber-400' />}
                    </div>
                  )}

                  {/* Loading indicator */}
                  {loading && isCurrentMonth && <div className='w-2 h-2 bg-gray-300 rounded-full animate-pulse' />}
                </div>
              )
            })}
          </div>
        </div>
      )
    }
    const renderDateDetails = () => {
      if (!selectedDate || loading) return null
      const dateString = format(selectedDate, 'yyyy-MM-dd')
      const dayData = calendarData?.days[dateString]
      if (!dayData) return null

      return (
        <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-40 p-2 sm:p-4'>
          <div className='bg-white rounded-lg shadow-lg w-full max-w-6xl max-h-[90vh] overflow-y-auto'>
            {/* Header */}
            <div className='sticky top-0 bg-white z-10 p-4 sm:p-6 border-b flex justify-between items-center'>
              <h2 className='text-lg sm:text-xl font-bold'>Bookings for {format(selectedDate, 'MMMM d, yyyy')}</h2>
              <button
                onClick={() => setShowDateDetails(false)}
                className='text-gray-600 hover:text-gray-900 text-2xl font-bold'
              >
                ×
              </button>
            </div>

            {loading ? (
              <div className='flex justify-center p-8'>
                <div className='animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500'></div>
              </div>
            ) : error ? (
              <div className='bg-red-100 text-red-700 p-4 rounded m-4'>Error: {error}</div>
            ) : (
              <div className='p-2 sm:p-4 space-y-4'>
                {/* Multi-line tabs for better mobile experience */}
                <div className='border-b border-gray-200/80 bg-gradient-to-b from-white to-gray-50/50 rounded-t-lg'>
                  <nav className='flex flex-wrap gap-1 px-1'>
                    {tabs.map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`
                      relative py-2 px-3 font-medium text-xs sm:text-sm transition-all duration-200 rounded-lg
                      ${
                        activeTab === tab.id
                          ? 'text-blue-600 bg-blue-50 border border-blue-200'
                          : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100/50 border border-transparent'
                      }
                    `}
                      >
                        <span className='relative z-10 flex items-center'>
                          {tab.label}
                          {tab.count > 0 && (
                            <span
                              className={`
                            ml-1 sm:ml-2 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] sm:text-xs rounded-full transition-all duration-200
                            ${activeTab === tab.id ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}
                          `}
                            >
                              {tab.count}
                            </span>
                          )}
                        </span>
                      </button>
                    ))}
                  </nav>
                </div>

                {/* Tab Content */}
                <div className='mt-4 sm:mt-6'>
                  {activeTab === 'checkin' && (
                    <div>
                      <h3 className='text-lg font-semibold mb-3'>Today Check-in ({todayCheckin.length})</h3>
                      {todayCheckin.length === 0 ? (
                        <p className='text-gray-500 text-center py-8'>No check-ins for this day.</p>
                      ) : (
                        <div className='space-y-3'>
                          {todayCheckin.map((booking, index) => (
                            <BookingCard key={booking.bookingref || index} booking={booking} type='checkin' />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'staying' && (
                    <div>
                      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-2'>
                        <h3 className='text-lg font-semibold'>Currently Staying Guests</h3>
                        <div className='flex space-x-4 text-sm'>
                          <div className='flex items-center'>
                            <span className='inline-block w-3 h-3 bg-blue-100 rounded-full mr-2'></span>
                            <span className='text-gray-600'>Normal Stay ({staying.length})</span>
                          </div>
                          <div className='flex items-center'>
                            <span className='inline-block w-3 h-3 bg-red-100 rounded-full mr-2'></span>
                            <span className='text-gray-600'>Overstay ({overstay.length})</span>
                          </div>
                        </div>
                      </div>
                      {combinedStayingGuests.length === 0 ? (
                        <p className='text-gray-500 text-center py-8'>No guests currently staying.</p>
                      ) : (
                        <div className='space-y-3'>
                          {combinedStayingGuests.map((booking, index) => (
                            <BookingCard
                              key={booking.bookingref || index}
                              booking={booking}
                              type='staying'
                              isOverstay={overstay.some(ov => ov.bookingref === booking.bookingref)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'checkout' && (
                    <div>
                      <h3 className='text-lg font-semibold mb-3'>Checked Out Today ({checkout.length})</h3>
                      {checkout.length === 0 ? (
                        <p className='text-gray-500 text-center py-8'>No check-outs for this day.</p>
                      ) : (
                        <div className='space-y-3'>
                          {checkout.map((booking, index) => (
                            <BookingCard key={booking.bookingref || index} booking={booking} type='checkout' />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'pending' && (
                    <div>
                      <h3 className='text-lg font-semibold mb-3'>Reserved ({pendingRequests.length})</h3>
                      {pendingRequests.length === 0 ? (
                        <p className='text-gray-500 text-center py-8'>No pending reservations for this day.</p>
                      ) : (
                        <div className='space-y-3'>
                          {pendingRequests.map((request, index) => (
                            <div
                              key={request.bookingref || index}
                              className='p-4 bg-yellow-50 rounded-lg border border-yellow-200'
                            >
                              <div className='flex justify-between items-start'>
                                <div className='flex-1'>
                                  <div className='font-medium text-gray-800'>{request.customer.name}</div>
                                  <div className='text-sm text-gray-600 mt-1'>
                                    <span className='font-medium'>Phone:</span> {request.customer.phoneNumber}
                                  </div>
                                  <div className='text-sm text-gray-600'>
                                    <span className='font-medium'>Rooms:</span> {request.rooms}
                                  </div>
                                  <div className='text-sm text-gray-600'>
                                    <span className='font-medium'>Requested Date:</span>{' '}
                                    {format(new Date(request.date), 'MMM d, yyyy')}
                                  </div>
                                </div>
                                <span className='inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800'>
                                  📋 Reserved
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'rooms' && (
                    <div className='space-y-4'>
                      <h3 className='text-lg font-semibold text-gray-800'>Available Rooms ({available.length})</h3>

                      <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4'>
                        {available.map(room => (
                          <div
                            key={room.id}
                            className={`
            relative rounded-lg p-4 text-center cursor-pointer transition-all duration-300
            border border-gray-200 hover:border-blue-400 
            hover:shadow-lg hover:scale-[1.02]
            bg-white hover:bg-gradient-to-b hover:from-white hover:to-blue-50
          `}
                          >
                            {/* Room Type Label */}
                            <span
                              className={`absolute -top-2 left-2 px-2 py-0.5 text-xs font-medium rounded-full 
              shadow-sm ${room.isAc ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}
                            >
                              {room.type.name}
                              {room.isAc && ' (AC)'}
                            </span>

                            {/* Capacity Badge */}
                            <span className='absolute -top-2 right-2 px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-800 shadow-sm'>
                              {room.occupancy} {room.occupancy > 1 ? 'persons' : 'person'}
                            </span>

                            {/* Room Number */}
                            <div className='flex flex-col items-center justify-center mt-2'>
                              <span className='text-2xl font-bold text-gray-800'>{room.roomNumber}</span>
                              <span className='text-xs text-gray-500'>{room.floor.name}</span>
                            </div>

                            {/* Price Table */}
                            <div className='mt-3 text-xs border border-gray-200 rounded-lg overflow-hidden shadow-sm'>
                              {/* Table Header */}
                              <div className='grid grid-cols-3 bg-gray-100 px-2 py-1 border-b border-gray-200'>
                                <span className='text-gray-700 font-medium text-left'>Type</span>
                                <span className='text-gray-700 font-medium text-center'>Walk-in</span>
                                <span className='text-blue-600 font-medium text-center'>Online</span>
                              </div>

                              {/* AC Row */}
                              <div className={`grid grid-cols-3 px-2 py-1 ${room.isAc ? 'bg-blue-50' : 'bg-white'}`}>
                                <span className='text-gray-600 text-left'>AC</span>
                                <span className='text-gray-800 font-medium text-center'>₹{room.acPrice}</span>
                                <span className='text-blue-600 text-center'>₹{room.online_acPrice}</span>
                              </div>

                              {/* Non-AC Row */}
                              <div className='grid grid-cols-3 px-2 py-1 bg-white'>
                                <span className='text-gray-600 text-left'>Non-AC</span>
                                <span className='text-gray-800 font-medium text-center'>₹{room.nonAcPrice}</span>
                                <span className='text-blue-600 text-center'>₹{room.online_nonAcPrice}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )
    }

    // New Booking Card Component for mobile-friendly display
    const BookingCard = ({ booking, type, isOverstay = false }) => {
      const [showDetails, setShowDetails] = useState(false)

      // Helper function to get the correct date based on tab type
      const getDisplayDate = () => {
        if (booking.bookedRooms?.[0]) {
          const room = booking.bookedRooms[0]
          if (type === 'checkin' && room.checkIn) {
            return format(new Date(new Date(room.checkIn).getTime() + 5.5 * 60 * 60 * 1000), 'MMM d, yyyy')
          } else if ((type === 'staying' || type === 'checkout') && room.checkOut) {
            return format(new Date(new Date(room.checkOut).getTime() + 5.5 * 60 * 60 * 1000), 'MMM d, yyyy')
          }
        }

        // Fallback to direct date properties if bookedRooms is not available
        if (type === 'checkin' && booking.checkInDate) {
          return format(new Date(booking.checkInDate), 'MMM d, yyyy')
        } else if ((type === 'staying' || type === 'checkout') && booking.checkOutDate) {
          return format(new Date(booking.checkOutDate), 'MMM d, yyyy')
        }

        return 'N/A'
      }

      // Helper function to get room numbers
      const getRoomNumbers = () => {
        if (booking.bookedRooms?.length > 0) {
          return booking.bookedRooms
            .map(room => room.room?.roomNumber)
            .filter(Boolean)
            .join(', ')
        }
        return booking.rooms || 'N/A'
      }

      // Helper function to get customer name
      const getCustomerName = () => {
        return booking.customer?.name || 'N/A'
      }

      // Helper function to get customer phone
      const getCustomerPhone = () => {
        return booking.customer?.phoneNumber || 'N/A'
      }

      const displayDate = getDisplayDate()
      const roomNumbers = getRoomNumbers()
      const customerName = getCustomerName()
      const customerPhone = getCustomerPhone()

      return (
        <>
          <div
            className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-md ${
              isOverstay
                ? 'bg-red-50 border-red-200'
                : type === 'checkin'
                  ? 'bg-green-50 border-green-200'
                  : type === 'checkout'
                    ? 'bg-blue-50 border-blue-200'
                    : 'bg-gray-50 border-gray-200'
            }`}
            onClick={() => setShowDetails(true)}
          >
            <div className='flex justify-between items-start'>
              <div className='flex-1'>
                <div className='flex items-center gap-2 mb-2'>
                  <h4 className='font-semibold text-gray-800'>{customerName}</h4>
                  {isOverstay && (
                    <span className='inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800'>
                      Overstay
                    </span>
                  )}
                </div>

                <div className='grid grid-cols-2 gap-2 text-sm'>
                  <div>
                    <span className='text-gray-600'>Phone:</span>
                    <div className='font-medium'>{customerPhone}</div>
                  </div>
                  <div>
                    <span className='text-gray-600'>Room:</span>
                    <div className='font-medium'>{roomNumbers}</div>
                  </div>
                  <div>
                    <span className='text-gray-600'>
                      {type === 'checkin' ? 'Check-in:' : type === 'staying' ? 'Expected Checkout:' : 'Checkout:'}
                    </span>
                    <div className='font-medium'>{displayDate}</div>
                  </div>
                  <div>
                    <span className='text-gray-600'>Booking Ref:</span>
                    <div className='font-medium text-xs'>{booking.bookingref || 'N/A'}</div>
                  </div>
                </div>

                {booking.totalAmount && (
                  <div className='mt-2'>
                    <span className='text-gray-600 text-sm'>Amount: </span>
                    <span className='font-semibold text-green-600'>₹{booking.totalAmount}</span>
                  </div>
                )}
              </div>

              <div className='flex flex-col items-end gap-1'>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    type === 'checkin'
                      ? 'bg-green-100 text-green-800'
                      : type === 'checkout'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {type === 'checkin' ? '✅ Check-in' : type === 'checkout' ? '🚪 Check-out' : '🏨 Staying'}
                </span>
                <ChevronRightIcon className='h-4 w-4 text-gray-400' />
              </div>
            </div>
          </div>

          {/* Booking Details Modal */}
          {showDetails && (
            <BookingDetailsModal
              booking={booking}
              type={type}
              isOverstay={isOverstay}
              displayDate={displayDate}
              roomNumbers={roomNumbers}
              onClose={() => setShowDetails(false)}
            />
          )}
        </>
      )
    }

    // Updated Booking Details Modal Component
    // const BookingDetailsModal = ({ booking, type, isOverstay, displayDate, roomNumbers, onClose }) => {
    //   // Helper function to get detailed room information
    //   const getRoomDetails = () => {
    //     if (booking.bookedRooms?.length > 0) {
    //       return booking.bookedRooms.map((room, index) => (
    //         <div key={index} className='flex justify-between py-1'>
    //           <span>Room {index + 1}:</span>
    //           <span className='font-medium'>{room.room?.roomNumber || 'N/A'}</span>
    //         </div>
    //       ))
    //     }
    //     return (
    //       <div className='flex justify-between py-1'>
    //         <span>Room:</span>
    //         <span className='font-medium'>{roomNumbers}</span>
    //       </div>
    //     )
    //   }

    //   // Helper function to get check-in date
    //   const getCheckInDate = () => {
    //     if (booking.bookedRooms?.[0]?.checkIn) {
    //       return format(
    //         new Date(new Date(booking.bookedRooms[0].checkIn).getTime() + 5.5 * 60 * 60 * 1000),
    //         'MMM d, yyyy'
    //       )
    //     }
    //     return booking.checkInDate ? format(new Date(booking.checkInDate), 'MMM d, yyyy') : 'N/A'
    //   }

    //   // Helper function to get check-out date
    //   const getCheckOutDate = () => {
    //     if (booking.bookedRooms?.[0]?.checkOut) {
    //       return format(
    //         new Date(new Date(booking.bookedRooms[0].checkOut).getTime() + 5.5 * 60 * 60 * 1000),
    //         'MMM d, yyyy'
    //       )
    //     }
    //     return booking.checkOutDate ? format(new Date(booking.checkOutDate), 'MMM d, yyyy') : 'N/A'
    //   }

    //   const checkInDate = getCheckInDate()
    //   const checkOutDate = getCheckOutDate()

    //   return (
    //     <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4'>
    //       <div className='bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto'>
    //         <div className='sticky top-0 bg-white border-b p-4 flex justify-between items-center'>
    //           <h3 className='text-lg font-semibold'>Booking Details</h3>
    //           <button onClick={onClose} className='text-gray-600 hover:text-gray-900 text-2xl font-bold'>
    //             ×
    //           </button>
    //         </div>

    //         <div className='p-4 space-y-4'>
    //           {/* Customer Info */}
    //           <div className='bg-gray-50 rounded-lg p-4'>
    //             <h4 className='font-semibold text-gray-800 mb-2'>Customer Information</h4>
    //             <div className='space-y-2 text-sm'>
    //               <div className='flex justify-between'>
    //                 <span className='text-gray-600'>Name:</span>
    //                 <span className='font-medium'>{booking.customer?.name || 'N/A'}</span>
    //               </div>
    //               <div className='flex justify-between'>
    //                 <span className='text-gray-600'>Phone:</span>
    //                 <span className='font-medium'>{booking.customer?.phoneNumber || 'N/A'}</span>
    //               </div>
    //               <div className='flex justify-between'>
    //                 <span className='text-gray-600'>Email:</span>
    //                 <span className='font-medium'>{booking.customer?.email || 'N/A'}</span>
    //               </div>
    //             </div>
    //           </div>

    //           {/* Booking Info */}
    //           <div className='bg-gray-50 rounded-lg p-4'>
    //             <h4 className='font-semibold text-gray-800 mb-2'>Booking Information</h4>
    //             <div className='space-y-2 text-sm'>
    //               <div className='flex justify-between'>
    //                 <span className='text-gray-600'>Booking Ref:</span>
    //                 <span className='font-medium'>{booking.bookingref || 'N/A'}</span>
    //               </div>

    //               {/* Room Information */}
    //               <div className='border-t pt-2 mt-2'>
    //                 <div className='font-medium text-gray-700 mb-1'>Room Information:</div>
    //                 {getRoomDetails()}
    //               </div>

    //               <div className='flex justify-between'>
    //                 <span className='text-gray-600'>Check-in:</span>
    //                 <span className='font-medium'>{checkInDate}</span>
    //               </div>
    //               <div className='flex justify-between'>
    //                 <span className='text-gray-600'>Check-out:</span>
    //                 <span className='font-medium'>{checkOutDate}</span>
    //               </div>

    //               {booking.totalAmount && (
    //                 <div className='flex justify-between border-t pt-2 mt-2'>
    //                   <span className='text-gray-600 font-medium'>Total Amount:</span>
    //                   <span className='font-semibold text-green-600'>₹{booking.totalAmount}</span>
    //                 </div>
    //               )}
    //             </div>
    //           </div>

    //           {/* Status */}
    //           <div className='flex justify-between items-center p-4 bg-blue-50 rounded-lg'>
    //             <span className='text-gray-700 font-medium'>Status:</span>
    //             <span
    //               className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
    //                 isOverstay
    //                   ? 'bg-red-100 text-red-800'
    //                   : type === 'checkin'
    //                     ? 'bg-green-100 text-green-800'
    //                     : type === 'checkout'
    //                       ? 'bg-blue-100 text-blue-800'
    //                       : 'bg-gray-100 text-gray-800'
    //               }`}
    //             >
    //               {isOverstay
    //                 ? '🚨 Overstay'
    //                 : type === 'checkin'
    //                   ? '✅ Today Check-in'
    //                   : type === 'checkout'
    //                     ? '🚪 Checked Out'
    //                     : '🏨 Currently Staying'}
    //             </span>
    //           </div>

    //           {/* Additional booking details if available */}
    //           {(booking.paymentStatus || booking.bookingSource) && (
    //             <div className='bg-gray-50 rounded-lg p-4'>
    //               <h4 className='font-semibold text-gray-800 mb-2'>Additional Information</h4>
    //               <div className='space-y-2 text-sm'>
    //                 {booking.paymentStatus && (
    //                   <div className='flex justify-between'>
    //                     <span className='text-gray-600'>Payment Status:</span>
    //                     <span
    //                       className={`font-medium ${
    //                         booking.paymentStatus === 'paid'
    //                           ? 'text-green-600'
    //                           : booking.paymentStatus === 'pending'
    //                             ? 'text-yellow-600'
    //                             : 'text-red-600'
    //                       }`}
    //                     >
    //                       {booking.paymentStatus}
    //                     </span>
    //                   </div>
    //                 )}
    //                 {booking.bookingSource && (
    //                   <div className='flex justify-between'>
    //                     <span className='text-gray-600'>Booking Source:</span>
    //                     <span className='font-medium'>{booking.bookingSource}</span>
    //                   </div>
    //                 )}
    //               </div>
    //             </div>
    //           )}
    //         </div>

    //         <div className='sticky bottom-0 bg-white border-t p-4'>
    //           <button
    //             onClick={onClose}
    //             className='w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors'
    //           >
    //             Close
    //           </button>
    //         </div>
    //       </div>
    //     </div>
    //   )
    // }

    const BookingDetailsModal = ({ booking, type, isOverstay, displayDate, roomNumbers, onClose }) => {
      // Helper function to get payment method name
      const getPaymentMethodName = method => {
        switch (method) {
          case 0:
            return 'Cash'
          case 1:
            return 'Card'
          case 2:
            return 'G Pay'
          default:
            return 'Unknown'
        }
      }

      // Helper function to format currency
      const formatCurrency = amount => {
        return new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          minimumFractionDigits: 2
        }).format(amount)
      }

      // Calculate total payments
      const calculateTotalPayments = () => {
        if (!booking.payments || booking.payments.length === 0) return 0
        return booking.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
      }

      // Get payment summary
      const getPaymentSummary = () => {
        if (!booking.payments || booking.payments.length === 0) {
          return <span className='text-red-600'>No payment recorded</span>
        }

        const total = calculateTotalPayments()
        const advanceCount = booking.payments.filter(p => p.isadvance).length
        const finalCount = booking.payments.filter(p => !p.isadvance).length

        return (
          <div>
            <div className='font-semibold text-green-600'>{formatCurrency(total)}</div>
            <div className='text-xs text-gray-500'>
              {advanceCount > 0 && `${advanceCount} advance payment${advanceCount > 1 ? 's' : ''}`}
              {advanceCount > 0 && finalCount > 0 && ' + '}
              {finalCount > 0 && `${finalCount} final payment${finalCount > 1 ? 's' : ''}`}
            </div>
          </div>
        )
      }

      // Helper function to get detailed room information
      const getRoomDetails = () => {
        if (booking.bookedRooms?.length > 0) {
          return booking.bookedRooms.map((room, index) => (
            <div key={index} className='flex justify-between py-1'>
              <span>Room {index + 1}:</span>
              <span className='font-medium'>{room.room?.roomNumber || 'N/A'}</span>
            </div>
          ))
        }
        return (
          <div className='flex justify-between py-1'>
            <span>Room:</span>
            <span className='font-medium'>{roomNumbers}</span>
          </div>
        )
      }

      // Helper function to get check-in date
      const getCheckInDate = () => {
        if (booking.bookedRooms?.[0]?.checkIn) {
          return format(
            new Date(new Date(booking.bookedRooms[0].checkIn).getTime() + 5.5 * 60 * 60 * 1000),
            'MMM d, yyyy'
          )
        }
        return booking.checkInDate ? format(new Date(booking.checkInDate), 'MMM d, yyyy') : 'N/A'
      }

      // Helper function to get check-out date
      const getCheckOutDate = () => {
        if (booking.bookedRooms?.[0]?.checkOut) {
          return format(
            new Date(new Date(booking.bookedRooms[0].checkOut).getTime() + 5.5 * 60 * 60 * 1000),
            'MMM d, yyyy'
          )
        }
        return booking.checkOutDate ? format(new Date(booking.checkOutDate), 'MMM d, yyyy') : 'N/A'
      }

      const checkInDate = getCheckInDate()
      const checkOutDate = getCheckOutDate()
      const totalPaid = calculateTotalPayments()

      return (
        <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4'>
          <div className='bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto'>
            <div className='sticky top-0 bg-white border-b p-4 flex justify-between items-center'>
              <h3 className='text-lg font-semibold'>Booking Details</h3>
              <button onClick={onClose} className='text-gray-600 hover:text-gray-900 text-2xl font-bold'>
                ×
              </button>
            </div>

            <div className='p-4 space-y-4'>
              {/* Customer Info */}
              <div className='bg-gray-50 rounded-lg p-4'>
                <h4 className='font-semibold text-gray-800 mb-2'>Customer Information</h4>
                <div className='space-y-2 text-sm'>
                  <div className='flex justify-between'>
                    <span className='text-gray-600'>Name:</span>
                    <span className='font-medium'>{booking.customer?.name || 'N/A'}</span>
                  </div>
                  <div className='flex justify-between'>
                    <span className='text-gray-600'>Phone:</span>
                    <span className='font-medium'>{booking.customer?.phoneNumber || 'N/A'}</span>
                  </div>
                  {booking.customer?.idNumber && (
                    <div className='flex justify-between'>
                      <span className='text-gray-600'>ID Number:</span>
                      <span className='font-medium'>{booking.customer.idNumber}</span>
                    </div>
                  )}
                  {booking.customer?.address && (
                    <div className='flex justify-between'>
                      <span className='text-gray-600'>Address:</span>
                      <span className='font-medium'>{booking.customer.address}</span>
                    </div>
                  )}
                  {booking.customer?.companyName && (
                    <div className='flex justify-between'>
                      <span className='text-gray-600'>Company:</span>
                      <span className='font-medium'>{booking.customer.companyName}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Booking Info */}
              <div className='bg-gray-50 rounded-lg p-4'>
                <h4 className='font-semibold text-gray-800 mb-2'>Booking Information</h4>
                <div className='space-y-2 text-sm'>
                  <div className='flex justify-between'>
                    <span className='text-gray-600'>Booking Ref:</span>
                    <span className='font-medium'>{booking.bookingref || 'N/A'}</span>
                  </div>

                  {/* Room Information */}
                  <div className='border-t pt-2 mt-2'>
                    <div className='font-medium text-gray-700 mb-1'>Room Information:</div>
                    {getRoomDetails()}
                  </div>

                  <div className='flex justify-between'>
                    <span className='text-gray-600'>Check-in:</span>
                    <span className='font-medium'>{checkInDate}</span>
                  </div>
                  <div className='flex justify-between'>
                    <span className='text-gray-600'>Check-out:</span>
                    <span className='font-medium'>{checkOutDate}</span>
                  </div>
                </div>
              </div>

              {/* Payment Information - Updated to match API data */}
              <div className='bg-gray-50 rounded-lg p-4'>
                <h4 className='font-semibold text-gray-800 mb-2'>Payment Information</h4>

                {/* Total Paid */}
                <div className='flex justify-between items-center mb-3 pb-2 border-b'>
                  <span className='text-gray-600 font-medium'>Total Paid:</span>
                  <span className='font-bold text-green-600'>{formatCurrency(totalPaid)}</span>
                </div>

                {/* Payment List */}
                {booking.payments && booking.payments.length > 0 ? (
                  <div className='space-y-3'>
                    {booking.payments.map((payment, index) => (
                      <div key={payment.id || index} className='bg-white rounded-lg p-3 border border-gray-200'>
                        <div className='flex justify-between items-start mb-2'>
                          <div>
                            <span className='font-semibold text-green-600'>{formatCurrency(payment.amount)}</span>
                            <span
                              className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                                payment.isadvance ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                              }`}
                            >
                              {payment.isadvance ? 'Advance' : 'Final'}
                            </span>
                          </div>
                          <span className='text-xs text-gray-500'>
                            {format(new Date(payment.date), 'dd/MM/yy HH:mm')}
                          </span>
                        </div>

                        <div className='grid grid-cols-2 gap-1 text-xs'>
                          <div>
                            <span className='text-gray-500'>Method:</span>{' '}
                            <span className='font-medium'>{getPaymentMethodName(payment.method)}</span>
                          </div>

                          {payment.method !== 0 && payment.transactionid && (
                            <div className='col-span-2'>
                              <span className='text-gray-500'>Transaction ID:</span>{' '}
                              <span className='font-medium text-xs break-all'>{payment.transactionid}</span>
                            </div>
                          )}

                          {payment.note && (
                            <div className='col-span-2 mt-1'>
                              <span className='text-gray-500'>Note:</span>{' '}
                              <span className='text-gray-700'>{payment.note}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className='text-center py-4 text-gray-500 text-sm'>No payment records found</div>
                )}
              </div>

              {/* Status */}
              <div className='flex justify-between items-center p-4 bg-blue-50 rounded-lg'>
                <span className='text-gray-700 font-medium'>Status:</span>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                    isOverstay
                      ? 'bg-red-100 text-red-800'
                      : type === 'checkin'
                        ? 'bg-green-100 text-green-800'
                        : type === 'checkout'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {isOverstay
                    ? '🚨 Overstay'
                    : type === 'checkin'
                      ? '✅ Today Check-in'
                      : type === 'checkout'
                        ? '🚪 Checked Out'
                        : '🏨 Currently Staying'}
                </span>
              </div>
            </div>

            <div className='sticky bottom-0 bg-white border-t p-4'>
              <button
                onClick={onClose}
                className='w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors'
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )
    }
    // Simple Chevron Right Icon component
    const ChevronRightIcon = ({ className }) => (
      <svg className={className} fill='none' stroke='currentColor' viewBox='0 0 24 24'>
        <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
      </svg>
    )

    return (
      <>
        {renderCalendar()}
        {loading && <TransparentLoader />}
        {showDateDetails && renderDateDetails()}
      </>
    )
  }
  return (
    <div className='min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4 sm:p-8'>
      <div className='max-w-full mx-auto space-y-6'>
        {/* Header - Show different headers based on screen size */}
        {screenSize === 'mobile' ? (
          <div className='text-center'>
            <h1 className='text-2xl font-bold text-gray-900 mb-2'>Booking Calendar</h1>
            <p className='text-sm text-gray-600'>Tap any date to view details</p>
            <div className='flex items-center justify-center gap-4 mt-3'>
              <div className='flex items-center gap-2'>
                <div className='w-3 h-3 bg-red-500 rounded-full' />
                <span className='text-sm text-gray-600'>Booked</span>
              </div>
              <div className='flex items-center gap-2'>
                <div className='w-3 h-3 bg-green-500 rounded-full' />
                <span className='text-sm text-gray-600'>Available</span>
              </div>
            </div>
          </div>
        ) : (
          <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
            <h1 className='text-2xl sm:text-3xl font-bold text-gray-900 text-center sm:text-left'>Booking Calendar</h1>
            <div className='flex items-center justify-center gap-4'>
              <div className='flex items-center gap-2'>
                <div className='w-3 h-3 bg-red-500 rounded-full' />
                <span className='text-sm text-gray-600'>Booked</span>
              </div>
              <div className='flex items-center gap-2'>
                <div className='w-3 h-3 bg-green-500 rounded-full' />
                <span className='text-sm text-gray-600'>Available</span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className='p-4 bg-red-50 border border-red-100 text-red-700 rounded-xl text-center'>Error: {error}</div>
        )}

        {screenSize === 'mobile' ? (
          <div className='w-full'>
            {/* Simplified MobileBookingCalendar without duplicate containers */}
            <MobileBookingCalendar />
          </div>
        ) : (
          <div className='bg-white rounded-2xl shadow-lg p-4 sm:p-6 w-full'>{renderCalendar()}</div>
        )}
      </div>

      {showmodal && <DailyBookingDetails date={selectedDate} onClose={() => setShowmodal(false)} />}
    </div>
  )
}
