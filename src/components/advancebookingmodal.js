'use client'
import { X, User, Phone, Calendar, Home, CreditCard, FileText, Clock, XCircle, Loader2 } from 'lucide-react'
import { CheckCircle, AlertCircle, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'

const formatDateTime = (date) => {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date(date))
}

// Skeleton loader for room details
const RoomSkeleton = () => (
  <div className="border rounded-lg p-5 animate-pulse">
    <div className="h-5 bg-gray-200 rounded w-1/4 mb-5" />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i}>
          <div className="h-3 w-16 bg-gray-200 rounded mb-2" />
          <div className="h-5 w-full bg-gray-200 rounded" />
        </div>
      ))}
    </div>
  </div>
)

const BookingDetailsModal = ({ booking, onClose }) => {
  const [bookingDetails, setBookingDetails] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const fetchBookingDetails = async () => {
      if (!booking?.id) return
      setIsLoading(true)
      try {
        const response = await fetch(`/api/bookings?id=${booking.id}`)
        if (!response.ok) throw new Error('Failed to fetch booking details')
        const data = await response.json()
        setBookingDetails(data)
      } catch (error) {
        console.error(error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchBookingDetails()
  }, [booking?.id])

  // Safely extract room numbers
  const roomNumbers =
    bookingDetails?.bookedRooms
      ?.map((room) => room.room?.roomNumber)
      .filter(Boolean)
      .join(', ') || 'N/A'

  // Booking type
  const bookingType = booking?.isonline ? 'Online' : booking?.ismmt ? 'MMT' : 'Normal'

  // Status mapping (keys match booking.bookingstatus)
  const statusInfo = {
    0: { text: 'Checked Out', icon: <CheckCircle className="w-4 h-4" />, color: 'bg-green-100 text-green-800' },
    1: { text: 'Checked In', icon: <AlertCircle className="w-4 h-4" />, color: 'bg-blue-100 text-blue-800' },
    2: { text: 'Advance', icon: <Wallet className="w-4 h-4" />, color: 'bg-yellow-100 text-yellow-800' },
    3: { text: 'Cancelled', icon: <XCircle className="w-4 h-4" />, color: 'bg-red-100 text-red-800' },
  }
  const currentStatus = statusInfo[booking?.bookingstatus] || {
    text: 'Unknown',
    icon: null,
    color: 'bg-gray-100 text-gray-800',
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white/90 backdrop-blur-sm border-b border-gray-200 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6 text-blue-600" />
              <h2 className="text-xl font-bold text-gray-800">Booking Details</h2>
              <span className="text-sm font-mono bg-gray-100 px-3 py-1 rounded-full text-gray-600">
                {booking?.bookingref || 'N/A'}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${currentStatus.color}`}
            >
              {currentStatus.icon}
              {currentStatus.text}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
              {bookingType}
            </span>
            <span className="text-sm text-gray-500 flex items-center gap-1">
              <Clock className="w-4 h-4" />
              Created: {booking?.createdAt ? new Date(booking.createdAt).toLocaleDateString('en-IN') : 'N/A'}
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          {/* Customer & Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer Information */}
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-600" />
                Customer Information
              </h3>
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-medium text-gray-500">Name:</span>{' '}
                  <span className="font-medium">{booking?.customerName || 'N/A'}</span>
                </p>
                <p>
                  <span className="font-medium text-gray-500">Phone:</span>{' '}
                  <span className="font-medium">{booking?.customerPhone || 'N/A'}</span>
                </p>
                <p>
                  <span className="font-medium text-gray-500">Booked By:</span>{' '}
                  <span className="font-medium">{booking?.bookedBy || 'N/A'}</span>
                </p>
              </div>
            </div>

            {/* Booking Summary */}
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                Booking Summary
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-500">Booking Date</span>
                  <p className="font-medium">
                    {booking?.date ? new Date(booking.date).toLocaleString('en-IN') : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Rooms</span>
                  <p className="font-medium">{booking?.rooms || 0}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-gray-500">Room Numbers</span>
                  <p className="font-medium truncate">{roomNumbers}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Room Details */}
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Home className="w-5 h-5 text-blue-600" />
              Room Details
            </h3>

            {isLoading ? (
              <div className="space-y-4">
                <RoomSkeleton />
                <RoomSkeleton />
              </div>
            ) : bookingDetails?.bookedRooms?.length > 0 ? (
              <div className="space-y-4">
                {bookingDetails.bookedRooms.map((room, index) => (
                  <div
                    key={room.id || index}
                    className="border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition bg-white overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between bg-gray-50 px-5 py-3 border-b border-gray-200">
                      <span className="font-semibold text-gray-800">Room {index + 1}</span>
                      <span className="text-blue-600 font-semibold bg-blue-50 px-3 py-1 rounded-full text-sm">
                        {room.room?.roomNumber || 'N/A'}
                      </span>
                    </div>

                    <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500">Room Type</p>
                        <p className="font-medium">{room.isAc ? 'AC' : 'Non AC'}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Adults</p>
                        <p className="font-medium">{room.adults || 0}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Children</p>
                        <p className="font-medium">{room.children || 0}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Extra Bed</p>
                        <p className="font-medium">{room.extraBed || 0}</p>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-gray-500">Check In</p>
                        <p className="font-medium text-xs">
                          {room.checkIn ? formatDateTime(room.checkIn) : '-'}
                        </p>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-gray-500">Check Out</p>
                        <p className="font-medium text-xs">
                          {room.checkOut ? formatDateTime(room.checkOut) : '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Stay</p>
                        <p className="font-medium">{room.stayed ?? '-'} Days</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                No room details available
              </div>
            )}
          </div>

          {/* Payment Information */}
          {booking?.payments?.length > 0 && (
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                Payment Information
              </h3>

              <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-200">
                <span className="text-gray-600">Total Paid</span>
                <span className="text-lg font-bold text-gray-800">
                  ₹{booking.paymentTotal?.toLocaleString('en-IN') || 0}
                </span>
              </div>

              <div className="space-y-3">
                {booking.payments.map((payment, index) => (
                  <div
                    key={payment.id || index}
                    className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm hover:shadow transition"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <p className="font-semibold text-gray-800 text-lg">
                          ₹{Number(payment.amount).toLocaleString('en-IN')}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                          {payment.method === 0
                            ? 'Cash'
                            : payment.method === 1
                            ? 'Card'
                            : payment.method === 2
                            ? 'Online'
                            : 'Unknown'}
                        </p>
                      </div>
                      <span className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-medium">
                        Payment #{index + 1}
                      </span>
                    </div>

                    <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-3 text-sm text-gray-600">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-blue-500" />
                        <span>{formatDateTime(payment.date)}</span>
                      </div>
                      {payment.transactionid && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-gray-400">|</span>
                          <span>Transaction ID:</span>
                          <span className="font-mono font-medium">{payment.transactionid}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
            <h3 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              Booking Timeline
            </h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="bg-blue-100 p-1.5 rounded-full mt-0.5">
                  <Calendar className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-800">Booking Created</p>
                  <p className="text-sm text-gray-500">
                    {booking?.createdAt ? new Date(booking.createdAt).toLocaleString('en-IN') : 'N/A'}
                  </p>
                </div>
              </div>

              {booking?.bookingstatus === 1 && (
                <div className="flex items-start gap-3">
                  <div className="bg-green-100 p-1.5 rounded-full mt-0.5">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800">Checked In</p>
                    <p className="text-sm text-gray-500">
                      {booking?.checkInTime ? new Date(booking.checkInTime).toLocaleString('en-IN') : 'N/A'}
                    </p>
                  </div>
                </div>
              )}

              {booking?.bookingstatus === 0 && (
                <div className="flex items-start gap-3">
                  <div className="bg-gray-100 p-1.5 rounded-full mt-0.5">
                    <XCircle className="w-4 h-4 text-gray-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800">Checked Out</p>
                    <p className="text-sm text-gray-500">
                      {booking?.checkOutTime ? new Date(booking.checkOutTime).toLocaleString('en-IN') : 'N/A'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="sticky bottom-0 bg-white/90 backdrop-blur-sm border-t border-gray-200 px-6 py-4 flex flex-wrap justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
          >
            Close
          </button>
          {/* Action buttons can be added here if needed */}
        </div>
      </div>
    </div>
  )
}

export default BookingDetailsModal
