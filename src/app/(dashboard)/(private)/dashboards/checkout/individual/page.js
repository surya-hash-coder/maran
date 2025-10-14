'use client'
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'react-toastify'
import { TransparentLoader } from '@/components/transparent'

export default function IndividualCheckoutPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const bookingId = searchParams.get('id')

  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [rooms, setRooms] = useState([])
  const [selectedRooms, setSelectedRooms] = useState([])
  const [bookingInfo, setBookingInfo] = useState(null)

  useEffect(() => {
    if (bookingId) {
      fetchEligibleRooms()
    }
  }, [bookingId])

  const fetchEligibleRooms = async () => {
    try {
      const response = await fetch(`/api/checkout/partial?bookingId=${bookingId}`)
      const result = await response.json()

      if (result.success) {
        setRooms(result.data.eligibleRooms)
        setBookingInfo(result.data)
      } else {
        toast.error(result.error || 'Failed to load rooms')
      }
    } catch (error) {
      toast.error('Error fetching room data')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const toggleRoomSelection = roomId => {
    setSelectedRooms(prev => (prev.includes(roomId) ? prev.filter(id => id !== roomId) : [...prev, roomId]))
  }

  const handleCheckout = async () => {
    if (selectedRooms.length === 0) {
      toast.warning('Please select at least one room to checkout')
      return
    }

    // Check if user is trying to checkout all rooms
    if (selectedRooms.length === rooms.length) {
      toast.warning('You are checking out all rooms. Redirecting to complete checkout...')
      setTimeout(() => {
        router.push(`/dashboards/checkout/details?id=${bookingId}`)
      }, 1500)
      return
    }

    try {
      setProcessing(true)

      const response = await fetch('/api/checkout/partial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          bookingId: parseInt(bookingId),
          roomIds: selectedRooms
        })
      })

      const result = await response.json()

      if (result.success) {
        toast.success(result.data.message)

        // If all rooms are now checked out, go back
        if (result.data.allRoomsCheckedOut) {
          setTimeout(() => router.push('/dashboards/checkout'), 1500)
        } else {
          // Refresh the room list
          setSelectedRooms([])
          fetchEligibleRooms()
        }
        router.push('/dashboards/checkout')
      } else {
        toast.error(result.error || 'Checkout failed')
      }
    } catch (error) {
      toast.error('Error processing checkout')
      console.error(error)
    } finally {
      setProcessing(false)
    }
  }

  const formatCurrency = amount => {
    const value = typeof amount === 'string' ? parseFloat(amount) : amount
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(value)
  }

  const formatDate = dateString => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  }

  const calculateStayDuration = checkInDate => {
    const checkIn = new Date(checkInDate)
    const today = new Date()
    const durationInMs = today.getTime() - checkIn.getTime()
    return Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))
  }

  if (loading) {
    return <TransparentLoader />
  }

  if (!bookingInfo || rooms.length === 0) {
    return (
      <div className='container mx-auto p-4'>
        <div className='text-center text-gray-500 py-10'>
          <p className='text-lg'>No rooms available for checkout</p>
          <button
            onClick={() => router.back()}
            className='mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600'
          >
            Go Back
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className='container mx-auto p-4 max-w-4xl'>
      <div className='flex items-center justify-between mb-6'>
        <button
          onClick={() => router.back()}
          className='px-4 py-2 text-gray-600 hover:text-gray-800 border rounded-lg hover:bg-gray-50'
        >
          ← Back
        </button>
        <h1 className='text-2xl font-bold'>Individual Room Checkout</h1>
      </div>

      {/* Booking Summary */}
      <div className='bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6'>
        <div className='flex justify-between items-center'>
          <div>
            <p className='text-sm text-gray-600'>Booking ID: {bookingId}</p>
            <p className='text-sm text-gray-600 mt-1'>
              Total Rooms: {bookingInfo.totalRooms} | Checked Out: {bookingInfo.checkedOutRooms}
            </p>
          </div>
          <div className='text-right'>
            <p className='text-sm font-semibold text-blue-700'>
              {selectedRooms.length} Room{selectedRooms.length !== 1 ? 's' : ''} Selected
            </p>
          </div>
        </div>
      </div>

      {/* Room List */}
      <div className='space-y-4 mb-6'>
        {rooms.map(room => {
          const isSelected = selectedRooms.includes(room.roomId)
          const stayDuration = calculateStayDuration(room.checkIn)
          const basePrice = parseFloat(room.bookedPrice)
          const extraBedTotal = room.extraBeds > 0 ? parseFloat(room.extraBedPrice) * room.extraBeds : 0
          const estimatedTotal = (basePrice + extraBedTotal) * stayDuration

          return (
            <div
              key={room.roomId}
              onClick={() => toggleRoomSelection(room.roomId)}
              className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
                isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              <div className='flex items-start justify-between'>
                <div className='flex-1'>
                  <div className='flex items-center gap-3 mb-2'>
                    <div
                      className={`w-6 h-6 rounded border-2 flex items-center justify-center ${
                        isSelected ? 'bg-blue-500 border-blue-500' : 'border-gray-300'
                      }`}
                    >
                      {isSelected && <span className='text-white text-sm'>✓</span>}
                    </div>
                    <div>
                      <h3 className='text-lg font-semibold text-gray-800'>Room {room.roomNumber}</h3>
                      <p className='text-sm text-gray-500'>{room.roomType}</p>
                    </div>
                  </div>

                  <div className='ml-9 space-y-1'>
                    <p className='text-sm text-gray-600'>
                      Check-in: <span className='font-medium'>{formatDate(room.checkIn)}</span>
                    </p>
                    <p className='text-sm text-gray-600'>
                      Stay Duration:{' '}
                      <span className='font-medium'>
                        {stayDuration} day{stayDuration > 1 ? 's' : ''}
                      </span>
                    </p>
                    <p className='text-sm text-gray-600'>
                      Rate: <span className='font-medium'>{formatCurrency(basePrice)}/night</span>
                    </p>
                    {room.extraBeds > 0 && (
                      <p className='text-sm text-gray-600'>
                        Extra Beds:{' '}
                        <span className='font-medium'>
                          {room.extraBeds} × {formatCurrency(room.extraBedPrice)}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className='text-right'>
                  <p className='text-sm text-gray-500'>Estimated Total</p>
                  <p className='text-xl font-bold text-green-600'>{formatCurrency(estimatedTotal)}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Action Buttons */}
      <div className='sticky bottom-0 bg-white border-t pt-4 pb-2'>
        <div className='flex gap-3'>
          {/* <button
            onClick={() => setSelectedRooms(rooms.map(r => r.roomId))}
            className='flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium'
          >
            Select All
          </button> */}
          <button
            onClick={() => setSelectedRooms([])}
            className='flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium'
          >
            Clear Selection
          </button>
          <button
            onClick={handleCheckout}
            disabled={processing || selectedRooms.length === 0}
            className={`flex-1 px-4 py-3 rounded-lg font-medium ${
              processing || selectedRooms.length === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 text-white hover:bg-blue-600'
            }`}
          >
            {processing ? 'Processing...' : `Checkout (${selectedRooms.length})`}
          </button>
        </div>
      </div>
    </div>
  )
}
