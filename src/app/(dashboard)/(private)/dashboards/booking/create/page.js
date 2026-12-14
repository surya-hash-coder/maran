'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { Suspense } from 'react'
import { TransparentLoader } from '@/components/transparent'
import 'react-day-picker/dist/style.css'
import { useSearchParams } from 'next/navigation'
import AddCustomerModal from '@/components/dashboard/booking/customermodal'
import CameraModal from '@/components/camero'
import { Users, ChevronUp, ChevronDown, Camera, X } from 'lucide-react'
import { ClipboardList, CalendarCheck, RefreshCw, Lock, BedDouble, Clock, AlertTriangle } from 'lucide-react'
import { format, toZonedTime } from 'date-fns-tz'
import { isSameDay, parseISO } from 'date-fns'
import { toast } from 'react-toastify'
import { set } from 'lodash'
const INDIA_TIMEZONE = 'Asia/Kolkata'
export default function BookingPage() {
  const searchParams = useSearchParams()
  const bookingData = searchParams.get('bookingData')
  const [taxper, settaxper] = useState('')
  const router = useRouter()
  const [stay, setstay] = useState(1)
  const now = new Date()
  const [advancePaymentReference, setAdvancePaymentReference] = useState('')
  const [checkInDate, setCheckInDate] = useState(() => {
    const initialCheckIn = new Date(now)
    initialCheckIn.setHours(now.getHours(), now.getMinutes(), 0, 0)
    return initialCheckIn
  })
  const paymentMethod = [
    { id: 0, name: 'Cash' },
    { id: 1, name: 'Card' },
    { id: 2, name: 'Online' }
  ]
  const [paymentMethods, setPaymentMethods] = useState([])
  const [selectedMethod, setSelectedMethod] = useState(null)
  const [checkInTime, setCheckInTime] = useState(() => {
  const initialCheckIn = toZonedTime(new Date(), INDIA_TIMEZONE)
  return `${String(initialCheckIn.getHours()).padStart(2, '0')}:${String(initialCheckIn.getMinutes()).padStart(2, '0')}`
})

  const isToday = checkInDate.toDateString() === new Date().toDateString()
  const [rooms, setRooms] = useState([])
  const [customername, setcustomername] = useState('')
  const [customerid, setcustomerid] = useState('')
  const [requestbookid, setrequestbookid] = useState('')
  const [customerphone, setcustomerphone] = useState('')
  const [customercompany, setcustomercompany] = useState('')
  const [selectedPurpose, setSelectedPurpose] = useState(null)
  const [selectedBookingType, setSelectedBookingType] = useState(null)
  const [isonline, setisonline] = useState(false)
  const [mmt, setmmt] = useState(false)
  const [extrabedprice, setextrabedprice] = useState('')
  const [isLoading, setisLoading] = useState(false)
  const [numberOfRooms, setNumberOfRooms] = useState(1)
  const [selectedRooms, setSelectedRooms] = useState([])
  const [arriveFrom, setarriveFrom] = useState('')
  const [openModal, setOpenModal] = useState(false)
  const [expandedRooms, setExpandedRooms] = useState([])
  const [purposelist, setpurposelist] = useState([])
  const [bookinglist, setbookinglist] = useState([])
  const [currentRoomIndex, setCurrentRoomIndex] = useState(null)
  const [isAdvance, setIsAdvance] = useState(false)
  // const [isAdvance1, setIsAdvance1] = useState(false)
  // const [advanceamount1, setAdvanceAmount1] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [request, setRequest] = useState(0)
  const [requestDetail, setRequestDetail] = useState([])
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [inputErrors, setInputErrors] = useState([])
  const [advancePaymentMethod, setAdvancePaymentMethod] = useState('')
  const [existingPayments, setExistingPayments] = useState([])
  const [ready, setReady] = useState(false)
  const [advanceamount, setAdvanceAmount] = useState('')
  const [showCamera, setShowCamera] = useState(false)
  const [bookid, setbookid] = useState('')
  const [includeTax, setIncludeTax] = useState(true)
  const [selectedRequestBooking, setSelectedRequestBooking] = useState(null)
  const [requestAvailability, setrequestAvailability] = useState({ date: '', totalRooms: 0, bookings: [] })
  const totalRoomPrice = selectedRooms.reduce((sum, room) => {
    const base = isonline
      ? room.acSelected
        ? Number(room.online_acPrice)
        : Number(room.online_nonAcPrice)
      : room.acSelected
        ? Number(room.acPrice)
        : Number(room.nonAcPrice)
    const extra = room.extraBed ? Number(room.extraBedPrice || 0) : 0
    return sum + (base + extra) * stay
  }, 0)

  // Calculate tax
  const taxAmount = includeTax ? totalRoomPrice * (parseFloat(taxper) / 100) : 0

  // Gross total (before any payments)
  const grossTotal = totalRoomPrice + taxAmount

  // Calculate total already paid from existing payments
  const totalExistingPayments = existingPayments.reduce((sum, payment) => sum + payment.amount, 0)

  // Calculate remaining balance AFTER existing payments
  const remainingBalance = Math.max(0, grossTotal - totalExistingPayments)

  const getDateTimeString = (date, time) => {
    const [hours, minutes] = time.split(':')
    const newDate = new Date(date)
    newDate.setHours(parseInt(hours), parseInt(minutes), 0, 0)
    return newDate.toISOString()
  }

  const getCheckInDateTime = () => {
    const [hours, minutes] = checkInTime.split(':').map(Number)

    const date = new Date(checkInDate)
    date.setHours(hours, minutes, 0, 0)

    return date
  }

  const getCheckOutDateTime = () => {
    const checkout = new Date(getCheckInDateTime())
    checkout.setDate(checkout.getDate() + Number(stay))
    return checkout
  }

  function getCheckInUTCISO() {
    return getCheckInDateTime().toISOString()
  }

  // const grandTotal = grossTotal - (isAdvance1 ? advanceamount1 : 0)

  useEffect(() => {
    const booking = bookingData ? JSON.parse(bookingData) : null
    const fetchrequest = async () => {
      if (booking) {
        try {
          const resp = await fetch(`/api/request-booking/detail?id=${booking}`)
          if (!resp.ok) throw new Error('Failed to fetch booking')
          const data = await resp.json()

          console.log('request booking', data.id)
          setbookid(data.id)
          setrequestbookid(data.id)
          setcustomername(data.customer.name)
          setcustomerphone(data.customer.phoneNumber || '')
          setNumberOfRooms(data.rooms || 1)
          setcustomerid(data.customer.id || '')
          setcustomercompany(data.customer.companyName || '')
          setSelectedCustomer(data.customer || null)
          setCheckInDate(new Date(data.date))

          // FIX: Safely handle payments array
          if (data.payments && Array.isArray(data.payments) && data.payments.length > 0) {
            // Set all existing payments
            setExistingPayments(data.payments)
          } else {
            // No existing payments
            setExistingPayments([])
          }
        } catch (error) {
          console.error('Error fetching booking details:', error)
        }
      }
    }
    fetchrequest()
    setReady(true)
  }, [bookingData])

  useEffect(() => {
    setExpandedRooms(selectedRooms.map(() => true))
  }, [selectedRooms])

  useEffect(() => {
    const fetchBookingOptions = async () => {
      try {
        const response = await fetch('/api/booking-options')
        const data = await response.json()
        setbookinglist(data.bookingTypes)
        setpurposelist(data.purposes)
        const resp = await fetch(`/api/tax?name=room`)
        const da = await resp.json()
        settaxper(da)
        console.log('tex percentage', da)
      } catch (error) {
        console.error('Error loading options:', error)
        return { purposes: [], bookingTypes: [] }
      }
    }
    fetchBookingOptions()
  }, [])

 const handleStayChange = e => {
  const inputValue = e.target.value
  if (inputValue === '') {
    setstay(0) // Or keep it 1, but don't make it a string
    return
  }
  if (/^[1-9]\d*$/.test(inputValue)) {
    setstay(parseInt(inputValue, 10))
  }
}

    if (/^[1-9]\d*$/.test(inputValue)) {
      const numericValue = parseInt(inputValue, 10)
      setstay(numericValue)
    }
  }

  useEffect(() => {
    if (!ready) return

    async function fetchRoomsByFloor() {
      try {
        setisLoading(true)
        const datetimeString = getDateTimeString(checkInDate, checkInTime)

        const response = await fetch(`/api/room/filter?checkInDateTime=${encodeURIComponent(getCheckInUTCISO())}`)
        const data = await response.json()
        setRooms(data)

        const res = await fetch('/api/extrabed')
        const da = await res.json()
        const resp1 = await fetch(`/api/payments/banklist`)
        const data1 = await resp1.json()
        setPaymentMethods(data1.data)
        console.log('extrabed', da[0].price)
        setextrabedprice(da[0].price)
      } catch (error) {
        console.log('error', error)
      } finally {
        setisLoading(false)
      }
    }

    fetchRoomsByFloor()
  }, [checkInDate, checkInTime, ready])

  // Build an exact instant from IST inputs, independent of the browser's timezone.
  // dateStr = 'YYYY-MM-DD', timeStr = 'HH:mm'
  const istToInstant = (dateStr, timeStr) => new Date(`${dateStr}T${timeStr}:00+05:30`)

  useEffect(() => {
    if (!checkInDate) return

    const controller = new AbortController()

    async function fetchRequests() {
      try {
        setisLoading(true)

        // getCheckInDateTime() must return the real check-in instant (IST date + IST time).
        // If you keep the date and time as strings, use istToInstant(dateStr, timeStr) instead.
        const params = new URLSearchParams({ date: getCheckInDateTime().toISOString() })
        if (requestbookid) params.set('exclude', String(requestbookid))

        const response = await fetch(`/api/request-booking/check?${params.toString()}`, {
          signal: controller.signal,
          cache: 'no-store'
        })
        if (!response.ok) throw new Error(`Request failed: ${response.status}`)
        const data = await response.json()

        setRequest(data.totalRooms)
        setRequestDetail(data.bookings)
        setrequestAvailability({
          date: data.date,
          totalRooms: data.totalRooms,
          bookings: data.bookings.map(booking => ({
            id: booking.id,
            reference: booking.reference || '',
            stay: booking.stay || 1,
            date: booking.date,
            customerId: booking.customerId,
            customerName: booking.customerName,
            isonline: booking.isonline,
            ismmt: booking.ismmt,
            phoneNumber: booking.phoneNumber,
            rooms: booking.rooms || [],
            payments: booking.payments || [],
            totalPaid: booking.totalPaid || 0,
            hasPayments: booking.hasPayments || false
          }))
        })
      } catch (error) {
        if (error.name !== 'AbortError') console.error('error in request booking', error)
      } finally {
        if (!controller.signal.aborted) setisLoading(false)
      }
    }

    fetchRequests()
    return () => controller.abort() // ignore stale responses when date/time changes quickly
  }, [checkInDate, checkInTime, requestbookid])

  const toggleAccordion = index => {
    setExpandedRooms(prev => {
      const newState = [...prev]
      newState[index] = !newState[index]
      return newState
    })
  }
  const formatDateToInput = date => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')

    return `${y}-${m}-${d}`
  }

  const formatDateToDDMMYYYY = date => {
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const year = date.getFullYear()
    return `${day}-${month}-${year}`
  }

  const handleManualDateChange = e => {
    try {
      const [y, m, d] = e.target.value.split('-').map(Number)
      const newDate = new Date(y, m - 1, d)
      if (!isNaN(newDate.getTime())) {
        setCheckInDate(newDate)
      }
    } catch (error) {
      console.error('Invalid date format')
    }
  }

  const handleManualTimeChange = e => {
    const newTime = e.target.value
    const [hours, minutes] = newTime.split(':').map(Number)

    // Validate time for today
    // if (isToday) {
    //   const selectedTime = new Date(checkInDate)
    //   selectedTime.setHours(hours, minutes)
    //   if (selectedTime < new Date()) {
    //     alert('Cannot select past times for today')
    //     return
    //   }
    // }

    setCheckInTime(newTime)
  }

  // Toggle occupancy details for a specific room
  const toggleOccupancyDetails = roomIndex => {
    setSelectedRooms(prevRooms =>
      prevRooms.map((room, index) =>
        index === roomIndex ? { ...room, showOccupancyDetails: !room.showOccupancyDetails } : room
      )
    )
  }

  // Handle occupancy data changes
  const handleOccupancyChange = (roomIndex, field, value) => {
    setSelectedRooms(prevRooms =>
      prevRooms.map((room, index) => (index === roomIndex ? { ...room, [field]: value } : room))
    )
  }

  // Open camera for specific room
  const openCameraForRoom = roomIndex => {
    setShowCamera(true)
    setCurrentRoomIndex(roomIndex)
  }

  // Handle captured image for specific room
  const handleCapturedImageForRoom = (roomIndex, imageFile) => {
    handleOccupancyChange(roomIndex, 'capturedImage', imageFile)
    setShowCamera(false)
    setCurrentRoomIndex(null)
  }

  const handleOnlineChange = e => {
    const isChecked = e.target.checked
    setisonline(isChecked)
    if (isChecked) {
      setmmt(false)
    }
  }

  const handleMmtChange = e => {
    const isChecked = e.target.checked
    setmmt(isChecked)
    if (isChecked) {
      setisonline(false)
    }
  }

  const handleSubmit1 = async e => {
    e.preventDefault()
    try {
      // Start loading
      setisLoading(true)
      // ==== 1. VALIDATION ====
      if (!checkInDate || !checkInTime) {
        alert('Please select a check-in date and time.')
        return
      }
      if (selectedRooms.length === 0) {
        alert('Please select at least one room.')
        return
      }
      if (!customerid || !customername || !customerphone) {
        console.log(customerid, customername, customerphone)
        alert('Please provide customer details.')
        return
      }
      if (!arriveFrom) {
        alert('Please type where the customer is arrived from')
        return
      }
      if (!selectedBookingType || selectedBookingType === 0) {
        alert('Please select a booking type.')
        return
      }
      if (isAdvance) {
        if (!advancePaymentMethod) {
          alert('Please select a payment method for advance')
          return
        }
        if (!advanceamount || parseFloat(advanceamount) <= 0) {
          alert('Please enter a valid advance amount')
          return
        }
        if (parseFloat(advanceamount) > remainingBalance) {
          alert(`Advance amount cannot exceed remaining balance of ₹${remainingBalance.toFixed(2)}`)
          return
        }
        if (advancePaymentMethod !== '0' && !selectedMethod) {
          alert('Please select the bank account for advance payment')
          return
        }
      }

      // ==== 2. BUILD CHECK-IN AND CHECK-OUT DATES ====
      // const [hours, minutes] = checkInTime.split(':')
      // checkIn.setHours(Number(hours), Number(minutes), 0, 0)

      function formatISTLocalDateTime(date) {
  const istDate = toZonedTime(date, 'Asia/Kolkata');
  return [
    istDate.getFullYear(),
    String(istDate.getMonth() + 1).padStart(2, '0'),
    String(istDate.getDate()).padStart(2, '0'),
    'T',
    String(istDate.getHours()).padStart(2, '0'),
    ':',
    String(istDate.getMinutes()).padStart(2, '0'),
    ':00.000'
  ].join('')
}
      // ==== 3. CONSTRUCT PAYLOAD ====
      const constructFormDataPayload = () => {
        const formData = new FormData()

        const checkIn = getCheckInDateTime()
        const checkOut = getCheckOutDateTime()

        // Basic booking details
        formData.append('checkIn', formatISTLocalDateTime(checkIn))
        formData.append('checkOut', formatISTLocalDateTime(checkOut))
        formData.append('stay', stay)
        formData.append('customerId', Number(customerid))
        formData.append('customerphone', customerphone)
        // formData.append('occupancy', selectedRooms.length)
        formData.append('bookingTypeId', selectedBookingType?.toString() || '')
        formData.append('purposeOfVisitId', selectedPurpose?.toString() || '')
        formData.append('bookingReferenceId', null)
        formData.append('arriveFrom', arriveFrom)
        formData.append('bookingid', bookid)
        formData.append('extrabedprice', extrabedprice)
        formData.append('transaction', advancePaymentReference)
        formData.append('bank', advancePaymentMethod !== '0' ? selectedMethod : null)
        formData.append('type', true)
        formData.append('isonline', isonline)
        formData.append('ismmt', mmt)
        formData.append('taxIncluded', includeTax)
        formData.append('requestbookingid', requestbookid)
        if (parseInt(advanceamount) > 0) {
          formData.append('advance', advanceamount)
          formData.append('advancePaymentMethod', advancePaymentMethod)
        }

        // Room arrays
        const newRoomsOnly = selectedRooms.filter(room => !room.alreadyCheckedIn)
        newRoomsOnly.forEach((room, index) => {
          formData.append(`roomIds[${index}]`, room.id)
          formData.append(`extraBeds[${index}]`, room.extraBed ? 1 : 0)
          formData.append(`adults[${index}]`, room.adults)
          formData.append(`children[${index}]`, room.children)
          formData.append(`isAcs[${index}]`, room.acSelected)
          formData.append(`isCheckInNow[${index}]`, room.isCheckInNow ?? false)
        })

        //console.log(newRoomsOnly.map(r => r.id))

        // Occupancy details (only for rooms that have them)
        let occupancyCount = 0
        selectedRooms.forEach((room, index) => {
          if (
            // room.showOccupancyDetails &&
            room.occupantName ||
            room.occupantAddress ||
            room.occupantPhone ||
            room.capturedImage
          ) {
            // Basic occupancy info
            formData.append(`occupancyDetails[${occupancyCount}][roomIndex]`, index)
            formData.append(`occupancyDetails[${occupancyCount}][roomId]`, room.id)

            if (room.occupantName) {
              formData.append(`occupancyDetails[${occupancyCount}][occupantName]`, room.occupantName)
            }
            if (room.occupantAddress) {
              formData.append(`occupancyDetails[${occupancyCount}][occupantAddress]`, room.occupantAddress)
            }
            if (room.occupantPhone) {
              formData.append(`occupancyDetails[${occupancyCount}][occupantPhone]`, room.occupantPhone)
            }

            // Image file
            if (room.capturedImage) {
              formData.append(`occupancyImages[${occupancyCount}]`, room.capturedImage, `room_${room.id}_occupant.jpg`)
            }

            occupancyCount++
          }
        })

        return formData
      }

      // ==== 4. SEND API REQUEST ====
      const formData = constructFormDataPayload()
      console.log('FormData contents:')
      for (let [key, value] of formData.entries()) {
        console.log(key, value)
      }
      const token = localStorage.getItem('token')
      // Send API request with FormData
      const res = await axios.post('/api/booking', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      // ==== 5. HANDLE SUCCESS ====
      alert(res.data.message || 'Booking successful')
      router.push('/dashboards/booking')
      setOpenModal(false)

      // Optional: Clear form
      setSelectedRooms([])
      setarriveFrom('')
      setcustomerid('')
      setcustomername('')
      setcustomerphone('')
      setcustomercompany('')
      setAdvanceAmount(0)
    } catch (error) {
      console.error('Booking error:', error)
      alert(error?.response?.data?.message || 'Booking failed')
    } finally {
      setisLoading(false)
    }
  }

  const handleAcChange = (index, checked) => {
    setSelectedRooms(prev => prev.map((room, i) => (i === index ? { ...room, acSelected: checked } : room)))
  }

  const handleGuestChange = (index, field, value) => {
    const updatedRooms = [...selectedRooms]
    const room = updatedRooms[index]
    const otherField = field === 'adults' ? 'children' : 'adults'
    const currentOtherValue = room[otherField] || 0
    const totalGuests = field === 'adults' ? value + currentOtherValue : value + room.adults

    // Clear existing errors for this field
    setInputErrors(prev => prev.filter(error => !(error.index === index && error.field === field)))

    if (totalGuests > room.occupancy) {
      const allowedValue = room.occupancy - currentOtherValue
      const message = `Maximum ${allowedValue} ${field} allowed (${room.occupancy} total guests)`

      // Set error state
      setInputErrors(prev => [...prev, { index, field, message }])

      // Apply the limit
      updatedRooms[index] = {
        ...room,
        [field]: Math.max(0, allowedValue)
      }
    } else {
      updatedRooms[index] = {
        ...room,
        [field]: value
      }
    }
    setSelectedRooms(updatedRooms)
  }

  const handleCheckInNowChange = (index, value) => {
    setSelectedRooms(prev => prev.map((room, i) => (i === index ? { ...room, isCheckInNow: value } : room)))
  }
  const handleExtraBedChange = (index, checked) => {
    setSelectedRooms(prev => prev.map((room, i) => (i === index ? { ...room, extraBed: checked } : room)))
  }

  const handleRemoveRoom = index => {
    setSelectedRooms(prev => prev.filter((_, i) => i !== index))
  }

  const formatDateDMY = dateString => {
    if (!dateString) return ''

    const date = new Date(dateString)
    if (isNaN(date.getTime())) return ''

    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const year = date.getFullYear()

    return `${day}/${month}/${year}`
  }
  const handleResetForm = () => {
    // Reset customer info
    setcustomerid('')
    setcustomername('')
    setcustomerphone('')
    setarriveFrom('')

    // Reset dropdown selections
    setSelectedBookingType(null)
    setSelectedPurpose(null)

    // Reset room selections
    setSelectedRooms([])

    // Reset date/time to current
    const now = new Date()
    now.setHours(now.getHours(), now.getMinutes(), 0, 0)

    // Reset check-in date and time
    setCheckInDate(new Date(now))
    setCheckInTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)

    // Reset check-out date (next day)
    // const checkout = new Date(now)
    // checkout.setDate(checkout.getDate() + 1)
  }

  const handleBookingClick = booking => {
    console.log('Clicked booking:', booking)
    if (selectedRequestBooking === booking.id) {
      // Deselect
      setSelectedRequestBooking(null)
      setcustomerid('')
      setcustomername('')
      setcustomerphone('')
      setbookid('')
      setSelectedRooms([])
      setNumberOfRooms(0)
      setExistingPayments([])
      setmmt(false)
    } else {
      // Select the clicked booking
      setSelectedRequestBooking(booking.id)
      setcustomerid(booking.customerId)
      setcustomername(booking.customerName)
      setcustomerphone(booking.phoneNumber)
      setbookid(booking.id)
      setmmt(booking.ismmt || false)
      setstay(Number(booking.stay))
      //setCheckOut(toZonedTime(booking.rooms[0].checkOut), 'Asia/Kolkata')

      // FIX: Safely set existing payments
      if (booking.payments && Array.isArray(booking.payments) && booking.payments.length > 0) {
        setExistingPayments(booking.payments)
      } else {
        setExistingPayments([])
      }

      // Map rooms
      const bookingRooms = booking.rooms
        .map((roomItem, i) => {
          const roomNumber = typeof roomItem === 'object' ? roomItem.roomNumber : roomItem
          const isAlreadyCheckedIn = typeof roomItem === 'object' ? roomItem.isCheckIn : false
          const roomObj = rooms.find(r => r.roomNumber === roomNumber)
          if (roomObj) {
            return {
              ...roomObj,
              acSelected: true,
              adults: 1,
              children: 0,
              extraBed: false,
              isCheckInNow: !isAlreadyCheckedIn, // don't auto-check-in already checked rooms
              alreadyCheckedIn: isAlreadyCheckedIn // lock the UI for these rooms
            }
          }
          return null
        })
        .filter(Boolean)

      setSelectedRooms(bookingRooms)
      setNumberOfRooms(booking.rooms.length)
    }
  }

  return (
    <Suspense fallback={<TransparentLoader />}>
      <div className='min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-6'>
        {isLoading && <TransparentLoader />}

        <form
          onSubmit={e => {
            e.preventDefault()
          }}
          className='max-w-7xl mx-auto bg-white rounded-2xl shadow-xl p-8'
        >
          <div className='py-4 flex items-center justify-between border-b'>
            <h1 className='text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2'>
              <CalendarCheck className='w-8 h-8 text-indigo-600' />
              <span>New Booking</span>
            </h1>

            <button
              onClick={() => {
                handleResetForm()
              }}
              className='flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors'
            >
              <RefreshCw className='w-4 h-4' />
              <span>Reset Form</span>
            </button>
          </div>
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
            {/* Left Side - Booking Details */}
            <div className='lg:col-span-2 p-4 bg-white shadow rounded-xl space-y-6'>
              {/* Date and Time Inputs */}
              <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                <div>
                  <label className='block mb-1 text-sm font-medium text-gray-700'>Check-in Date</label>
                  <input
                    type='date'
                    value={formatDateToInput(checkInDate)}
                    onChange={handleManualDateChange}
                    // min={formatDateToInput(new Date())} // Prevent past dates
                    max={new Date().toISOString().split('T')[0]}
                    className='w-full px-3 py-2 border rounded-lg'
                  />
                </div>
                <div>
                  <label className='block mb-1 text-sm font-medium text-gray-700'>Check-in Time</label>
                  <input
                    type='time'
                    value={checkInTime}
                    onChange={handleManualTimeChange}
                    className='w-full px-3 py-2 border rounded-lg'
                    // min={isToday ? currentTime : undefined}
                  />
                </div>
                <div>
                  <label className='block mb-1 text-sm font-medium text-gray-700'>Check-out (auto)</label>
                  <input
                    type='text'
                    value={formatDateToDDMMYYYY(getCheckOutDateTime())}
                    disabled
                    className='w-full px-3 py-2 border bg-gray-100 rounded-lg'
                  />
                </div>
              </div>
              <div className='flex flex-col md:flex-row gap-4'>
                {/* Number of days input */}
                <div className='flex flex-col'>
                  <label className='text-sm font-medium text-gray-700 mb-1'>Number of days</label>
                  <input
                    type='number'
                    min='1'
                    value={stay}
                    onChange={handleStayChange}
                    className='w-24 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                  />
                  <p className='text-xs text-gray-500 mt-1'>
                    Check-out will be: {getCheckOutDateTime().toLocaleDateString('en-IN')}
                  </p>
                </div>

                {/* Request cards */}
                <div className='flex-1'>
                  <div className='flex items-center gap-2 mb-2'>
                    <ClipboardList className='w-4 h-4 text-gray-600' />
                    <h3 className='text-sm font-medium text-gray-700'>Booking Requests</h3>
                  </div>

                  {requestAvailability.bookings?.length === 0 ? (
                    <div className='flex flex-col items-center justify-center p-4 border border-dashed border-gray-300 rounded-lg bg-gray-50 text-center'>
                      <CalendarCheck className='w-8 h-8 text-gray-400 mb-2' />
                      <p className='text-sm text-gray-500'>No booking requests for this date</p>
                      <p className='text-xs text-gray-400 mt-1'>All rooms are available</p>
                    </div>
                  ) : (
                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-1'>
                      {requestAvailability.bookings.map(booking => (
                        <div
                          key={booking.id}
                          onClick={() => handleBookingClick(booking)}
                          className={`border rounded-lg p-4 cursor-pointer transition-all ${
                            selectedRequestBooking === booking.id
                              ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                              : 'border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          <div className='flex justify-between items-start gap-2'>
                            <div className='truncate'>
                              <p className='font-medium text-gray-800 truncate'>{booking.customerName}</p>
                              <p className='text-sm text-gray-600 truncate'>{booking.phoneNumber}</p>
                            </div>
                            <span className='bg-indigo-100 text-indigo-800 text-xs px-2 py-1 rounded-full whitespace-nowrap'>
                              {booking.rooms.length} {booking.rooms.length > 1 ? 'rooms' : 'room'}
                            </span>
                          </div>

                          <div className='mt-3'>
                            <div className='flex flex-wrap gap-1'>
                              {booking.rooms.slice(0, 3).map((room, i) => (
                                <span key={i} className='bg-white border border-gray-200 text-xs px-2 py-1 rounded'>
                                  {typeof room === 'object' ? room.roomNumber : room}
                                </span>
                              ))}
                              {booking.rooms.length > 3 && (
                                <span className='text-xs text-gray-500'>+{booking.rooms.length - 3} more</span>
                              )}
                            </div>
                            <p className='text-xs text-gray-500 mt-2'>
                              {new Date(booking.date).toLocaleString([], {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className='flex flex-col w-full'>
                {/* Available Rooms */}
                <div className='grid grid-cols-2 md:grid-cols-4 gap-4 mt-4'>
                  {rooms.map(room => {
                    const isSelected = selectedRooms.find(r => r.id === room.id)
                    const isBooked = room.status === 'BOOKED'
                    const isRequest = room.status === 'REQUEST'
                    const isBlocked = room.status === 'BLOCKED'
                    const isAvailable = room.status === 'AVAILABLE'

                    const handleSelect = () => {
                      if (isSelected) {
                        setSelectedRooms(selectedRooms.filter(r => r.id !== room.id))
                      } else {
                        setSelectedRooms([
                          ...selectedRooms,
                          {
                            ...room,
                            acSelected: true,
                            adults: 1,
                            children: 0,
                            extraBed: false,
                            isCheckInNow: true
                          }
                        ])
                      }
                    }

                    const icon = isBooked ? (
                      <BedDouble className='text-yellow-50' size={20} />
                    ) : isRequest ? (
                      <Clock className='text-purple-50' size={20} />
                    ) : isBlocked ? (
                      <Lock className='text-pink-50' size={20} />
                    ) : (
                      <BedDouble className='text-green-50' size={20} />
                    )

                    return (
                      <div key={room.id} className='relative'>
                        <button
                          onClick={handleSelect}
                          disabled={isBooked || isRequest}
                          className={`flex items-center h-14 p-0 rounded-lg overflow-hidden border-2 transition-all w-full shadow-sm
              ${
                isBooked
                  ? 'bg-yellow-100 border-yellow-300 cursor-not-allowed'
                  : isRequest
                    ? 'bg-purple-100 border-purple-300 cursor-not-allowed'
                    : isBlocked
                      ? isSelected
                        ? 'bg-gradient-to-r from-pink-500 to-rose-300 border-pink-700 shadow-[0_0_10px_rgba(236,72,153,0.6)]'
                        : 'bg-gradient-to-r from-gray-100 to-pink-100 border-pink-300 hover:border-pink-500'
                      : isSelected
                        ? 'bg-blue-100 border-blue-500 shadow-lg'
                        : 'bg-white border-gray-200 hover:border-green-500'
              }`}
                        >
                          {/* Left color + icon */}
                          <div
                            className={`w-10 h-full flex items-center justify-center ${
                              isBooked
                                ? 'bg-yellow-500'
                                : isRequest
                                  ? 'bg-purple-500'
                                  : isBlocked
                                    ? 'bg-gradient-to-b from-gray-600 to-pink-600'
                                    : 'bg-green-500'
                            }`}
                          >
                            {icon}
                          </div>

                          {/* Room number */}
                          <span
                            className={`flex-1 text-xl font-bold ${
                              isSelected
                                ? isBlocked
                                  ? 'text-pink-900' // special color for selected blocked
                                  : 'text-blue-800'
                                : isBooked
                                  ? 'text-yellow-900'
                                  : isRequest
                                    ? 'text-purple-900'
                                    : isBlocked
                                      ? 'text-pink-800'
                                      : 'text-green-800'
                            }`}
                          >
                            {room.roomNumber}
                          </span>
                        </button>

                        {/* Blocked info display */}
                        {isBlocked && room.expectedCheckIn && room.expectedCheckout && (
                          <div className='text-[10px] text-pink-700 font-medium mt-1 text-center leading-tight'>
                            {isSameDay(parseISO(room.expectedCheckIn), parseISO(room.expectedCheckout)) ? (
                              <div>
                                {format(parseISO(room.expectedCheckIn), 'dd-MM-yyyy')}
                                <div className='text-[8px]'>
                                  {format(parseISO(room.expectedCheckIn), 'hh:mm a')} -{' '}
                                  {format(parseISO(room.expectedCheckout), 'hh:mm a')}
                                </div>
                              </div>
                            ) : (
                              <>
                                <div>{format(parseISO(room.expectedCheckIn), 'dd-MM-yyyy hh:mm a')}</div>
                                <div className='text-[8px]'>to</div>
                                <div>{format(parseISO(room.expectedCheckout), 'dd-MM-yyyy hh:mm a')}</div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className='col-span-2 flex items-center gap-16 mt-4'>
                <div className='col-span-2 flex items-center gap-2 mt-2'>
                  <input
                    type='checkbox'
                    checked={isonline}
                    onChange={handleOnlineChange}
                    id='online'
                    className='form-checkbox'
                  />
                  <label htmlFor='online' className='text-sm font-medium'>
                    Online Booking
                  </label>
                </div>
                <div className='col-span-2 flex items-center gap-2 mt-2'>
                  <input type='checkbox' checked={mmt} onChange={handleMmtChange} id='mmt' className='form-checkbox' />
                  <label htmlFor='mmt' className='text-sm font-medium'>
                    Make my trip Booking
                  </label>
                </div>
              </div>
              {/* Selected Rooms Details Accordion */}
              {selectedRooms.map((room, index) => {
                const basePrice = isonline
                  ? room.acSelected
                    ? Number(room.online_acPrice)
                    : Number(room.online_nonAcPrice)
                  : room.acSelected
                    ? Number(room.acPrice)
                    : Number(room.nonAcPrice)
                const extraBedPrice = room.extraBed ? Number(room.extraBedPrice || 0) : 0
                const totalPrice = basePrice + extraBedPrice
                const maxOccupancy = room.occupancy
                const isLocked = room.alreadyCheckedIn === true

                return (
                  <div
                    key={room.id}
                    className={`border rounded-xl p-4 mt-4 shadow-lg bg-white transition-all ${
                      isLocked ? 'border-green-300 bg-green-50 opacity-80' : 'border-gray-200'
                    }`}
                  >
                    {/* Header */}
                    <div
                      className='flex items-center justify-between'
                      onClick={() => !isLocked && toggleAccordion(index)}
                    >
                      <div className='flex items-center gap-3'>
                        <div className={`p-2 rounded-lg ${isLocked ? 'bg-green-100' : 'bg-blue-50'}`}>
                          <BedDouble className={`w-5 h-5 ${isLocked ? 'text-green-600' : 'text-blue-500'}`} />
                        </div>
                        <div>
                          <div className='flex items-center gap-2'>
                            <h4 className='text-lg font-semibold text-gray-800'>Room #{room.roomNumber}</h4>
                            {isLocked && (
                              <span className='flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium'>
                                <Lock className='w-3 h-3' /> Checked In
                              </span>
                            )}
                          </div>
                          <div className='flex gap-4 mt-0.5'>
                            <p className='text-sm text-gray-500'>₹{totalPrice}</p>
                            <p className='text-sm text-gray-400'>Max {maxOccupancy} guests</p>
                          </div>
                        </div>
                      </div>

                      <div className='flex items-center gap-3'>
                        {/* Check-in Now toggle — hidden if already checked in */}
                        {!isLocked && (
                          <label
                            className='flex items-center gap-2 cursor-pointer select-none'
                            onClick={e => e.stopPropagation()}
                          >
                            <div className='relative'>
                              <input
                                type='checkbox'
                                checked={room.isCheckInNow ?? true}
                                onChange={e => handleCheckInNowChange(index, e.target.checked)}
                                id={`checkin-${room.id}`}
                                className='sr-only'
                              />
                              <div
                                className={`w-10 h-5 rounded-full transition-colors ${
                                  room.isCheckInNow ? 'bg-blue-500' : 'bg-gray-300'
                                }`}
                              />
                              <div
                                className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                                  room.isCheckInNow ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </div>
                            <span className='text-sm font-medium text-gray-700'>Check-in Now</span>
                          </label>
                        )}

                        {!isLocked && (
                          <div className='flex items-center gap-2'>
                            <button
                              onClick={e => {
                                e.stopPropagation()
                                handleRemoveRoom(index)
                              }}
                              className='flex items-center justify-center gap-1 text-red-400 hover:text-red-600 transition-colors p-1 rounded min-w-[70px]'
                            >
                              <X className='w-4 h-4' />
                              <span className='text-sm'>Remove</span>
                            </button>

                            <button
                              onClick={e => {
                                e.stopPropagation()
                                toggleAccordion(index)
                              }}
                              className='flex items-center justify-center gap-1 text-gray-400 hover:text-gray-600 transition-colors p-1 rounded min-w-[60px]'
                            >
                              {expandedRooms[index] ? (
                                <>
                                  <ChevronUp className='w-4 h-4' />
                                  <span className='text-sm'>Hide</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className='w-4 h-4' />
                                  <span className='text-sm'>Details</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Locked room info strip */}
                    {isLocked && (
                      <div className='mt-3 flex items-center gap-2 text-sm text-green-700 bg-green-100 rounded-lg px-3 py-2'>
                        <Clock className='w-4 h-4 shrink-0' />
                        <span>This room was checked in earlier and cannot be modified.</span>
                      </div>
                    )}

                    {/* Accordion Body — hidden for locked rooms */}
                    {!isLocked && expandedRooms[index] && (
                      <div className='grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-4 border-t'>
                        {/* Adults */}
                        <div>
                          <label className='block text-sm font-medium mb-1'>Adults</label>
                          <input
                            type='number'
                            min='1'
                            value={room.adults}
                            onChange={e => handleGuestChange(index, 'adults', Math.max(1, Number(e.target.value)))}
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-300 ${
                              room.adults + room.children > maxOccupancy ? 'border-red-500' : 'border-gray-300'
                            }`}
                          />
                        </div>

                        {/* Children */}
                        <div>
                          <label className='block text-sm font-medium mb-1'>Children</label>
                          <input
                            type='number'
                            min='0'
                            value={room.children}
                            onChange={e => handleGuestChange(index, 'children', Math.max(0, Number(e.target.value)))}
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-300 ${
                              room.adults + room.children > maxOccupancy ? 'border-red-500' : 'border-gray-300'
                            }`}
                          />
                        </div>

                        {parseInt(room.adults) + parseInt(room.children) > maxOccupancy && (
                          <div className='col-span-2 flex items-center gap-2 text-red-500 text-sm bg-red-50 rounded-lg px-3 py-2'>
                            <AlertTriangle className='w-4 h-4 shrink-0' />
                            Total guests exceed capacity. Max allowed: {maxOccupancy}.
                          </div>
                        )}

                        {/* AC Selection */}
                        <div className='col-span-2 flex items-center gap-3 p-3 bg-gray-50 rounded-lg'>
                          <input
                            type='checkbox'
                            checked={room.acSelected || false}
                            onChange={e => handleAcChange(index, e.target.checked)}
                            id={`ac-${room.id}`}
                            className='w-4 h-4 text-blue-600 rounded'
                          />
                          <label htmlFor={`ac-${room.id}`} className='text-sm font-medium cursor-pointer'>
                            AC Room
                            <span className='ml-2 text-gray-500 font-normal'>
                              AC ₹{isonline ? room.online_acPrice : room.acPrice} / Non-AC ₹
                              {isonline ? room.online_nonAcPrice : room.nonAcPrice}
                            </span>
                          </label>
                        </div>

                        {/* Extra Bed */}
                        <div className='col-span-2 flex items-center gap-3 p-3 bg-gray-50 rounded-lg'>
                          <input
                            type='checkbox'
                            checked={room.extraBed || false}
                            onChange={e => handleExtraBedChange(index, e.target.checked)}
                            id={`extraBed-${room.id}`}
                            className='w-4 h-4 text-blue-600 rounded'
                          />
                          <label htmlFor={`extraBed-${room.id}`} className='text-sm font-medium cursor-pointer'>
                            Extra Bed
                            <span className='ml-2 text-gray-500 font-normal'>+₹{room.extraBedPrice || 0}</span>
                          </label>
                        </div>

                        {/* Total Price */}
                        <div className='col-span-2 flex items-center justify-between bg-blue-50 rounded-lg px-4 py-3'>
                          <span className='text-sm font-medium text-blue-800'>Room Total</span>
                          <span className='text-lg font-bold text-blue-900'>₹{totalPrice.toFixed(2)}</span>
                        </div>

                        {/* Occupancy Details Toggle */}
                        <div className='col-span-2 border-t pt-4'>
                          <button
                            type='button'
                            onClick={() => toggleOccupancyDetails(index)}
                            className='flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors'
                          >
                            <Users className='w-4 h-4' />
                            <span className='text-sm font-medium'>
                              {room.showOccupancyDetails ? 'Hide Occupancy Details' : 'Add Occupancy Details'}
                            </span>
                            {room.showOccupancyDetails ? (
                              <ChevronUp className='w-4 h-4' />
                            ) : (
                              <ChevronDown className='w-4 h-4' />
                            )}
                          </button>

                          {room.showOccupancyDetails && (
                            <div className='mt-4 space-y-4 bg-gray-50 p-4 rounded-lg'>
                              <h4 className='text-sm font-semibold text-gray-800'>
                                Occupancy Details — Room #{room.roomNumber}
                              </h4>

                              <div>
                                <label className='block text-sm font-medium mb-1'>Full Name</label>
                                <input
                                  value={room.occupantName || ''}
                                  onChange={e => handleOccupancyChange(index, 'occupantName', e.target.value)}
                                  className='w-full p-2.5 border border-gray-300 rounded-lg text-sm'
                                  placeholder='Occupant name'
                                />
                              </div>

                              <div>
                                <label className='block text-sm font-medium mb-1'>Address</label>
                                <input
                                  value={room.occupantAddress || ''}
                                  onChange={e => handleOccupancyChange(index, 'occupantAddress', e.target.value)}
                                  className='w-full p-2.5 border border-gray-300 rounded-lg text-sm'
                                  placeholder='Occupant address'
                                />
                              </div>

                              <div>
                                <label className='block text-sm font-medium mb-1'>Phone</label>
                                <input
                                  value={room.occupantPhone || ''}
                                  onChange={e => handleOccupancyChange(index, 'occupantPhone', e.target.value)}
                                  className='w-full p-2.5 border border-gray-300 rounded-lg text-sm'
                                  placeholder='Occupant phone'
                                />
                              </div>

                              <div>
                                <label className='block text-sm font-medium mb-1'>Photo</label>
                                {room.capturedImage ? (
                                  <div className='relative inline-block'>
                                    <img
                                      src={URL.createObjectURL(room.capturedImage)}
                                      alt='Captured occupant'
                                      className='w-32 h-32 object-cover rounded-lg border'
                                    />
                                    <button
                                      type='button'
                                      onClick={() => handleOccupancyChange(index, 'capturedImage', null)}
                                      className='absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1'
                                    >
                                      <X className='w-3 h-3' />
                                    </button>
                                  </div>
                                ) : (
                                  <div
                                    className='border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:bg-gray-100 transition-colors'
                                    onClick={() => openCameraForRoom(index)}
                                  >
                                    <Camera className='w-6 h-6 text-gray-400 mx-auto mb-1' />
                                    <p className='text-xs text-gray-500'>Tap to take photo</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
              {/* Billing Summary Section */}
              {selectedRooms.length > 0 && (
                <div className='mt-8 border-t pt-6 bg-white shadow-lg rounded-xl p-6'>
                  <h3 className='text-xl font-semibold mb-4 text-gray-800'>Billing Summary</h3>

                  {/* Show existing payments if any */}
                  {existingPayments.length > 0 && (
                    <div className='mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200'>
                      <h4 className='font-medium text-blue-800 mb-2'>Previous Payments</h4>
                      <div className='space-y-2 text-sm'>
                        {existingPayments.map((payment, index) => (
                          <div key={payment.id || index} className='flex justify-between text-blue-700'>
                            <span>
                              {payment.methodName || 'Payment'}
                              {payment.isAdvance ? ' (Advance)' : ''}
                              {payment.date && ` - ${formatDateDMY(payment.date)}`}
                              {payment.note && ` - ${payment.note}`}
                            </span>
                            <span className='font-medium'>₹{payment.amount.toFixed(2)}</span>
                          </div>
                        ))}
                        <div className='flex justify-between font-medium text-blue-900 pt-2 border-t border-blue-300'>
                          <span>Total Already Paid</span>
                          <span>₹{totalExistingPayments.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Room-wise breakdown */}
                  <div className='space-y-4'>
                    {selectedRooms.map((room, index) => {
                      const basePrice = isonline
                        ? room.acSelected
                          ? Number(room.online_acPrice)
                          : Number(room.online_nonAcPrice)
                        : room.acSelected
                          ? Number(room.acPrice)
                          : Number(room.nonAcPrice)
                      const extraBedPrice = room.extraBed ? Number(room.extraBedPrice || 0) : 0
                      const total = basePrice + extraBedPrice

                      return (
                        <div key={index} className='flex justify-between text-sm text-gray-700'>
                          <span>
                            Room #{room.roomNumber} ({room.acSelected ? 'AC' : 'Non-AC'}
                            {room.extraBed ? ', Extra Bed' : ''})
                          </span>
                          <span>₹{total.toFixed(2)}</span>
                        </div>
                      )
                    })}
                  </div>

                  {/* Tax checkbox */}
                  <div className='mt-6 mb-4'>
                    <label className='flex items-center cursor-pointer'>
                      <input
                        type='checkbox'
                        checked={includeTax}
                        onChange={e => setIncludeTax(e.target.checked)}
                        className='mr-2 h-4 w-4 text-indigo-600 rounded'
                      />
                      <span className='text-gray-700'>Include Tax ({taxper}%)</span>
                    </label>
                  </div>

                  {/* Summary calculations */}
                  <div className='border-t pt-4 text-sm text-gray-800 space-y-2'>
                    <div className='flex justify-between'>
                      <span>Subtotal {stay > 1 ? `(${stay} days)` : '(1 day)'}</span>
                      <span>₹{totalRoomPrice.toFixed(2)}</span>
                    </div>

                    {includeTax && (
                      <div className='flex justify-between'>
                        <span>Tax ({taxper}%)</span>
                        <span>₹{taxAmount.toFixed(2)}</span>
                      </div>
                    )}

                    <div className='flex justify-between font-medium text-lg pt-2 border-t'>
                      <span>Gross Total</span>
                      <span>₹{grossTotal.toFixed(2)}</span>
                    </div>

                    {/* Show deduction if there are existing payments */}
                    {totalExistingPayments > 0 && (
                      <div className='flex justify-between text-green-700'>
                        <span>Less: Already Paid</span>
                        <span>- ₹{totalExistingPayments.toFixed(2)}</span>
                      </div>
                    )}

                    {/* Remaining balance after existing payments */}
                    <div className='flex justify-between font-semibold text-base pt-2 border-t'>
                      <span>Remaining Balance</span>
                      <span>₹{remainingBalance.toFixed(2)}</span>
                    </div>

                    {/* Show new advance payment if selected */}
                    {/* {isAdvance && newAdvanceAmount > 0 && (
                      <>
                        <div className='flex justify-between text-blue-700 mt-2'>
                          <span>
                            Advance Payment Now (
                            {paymentMethod.find(m => m.id.toString() === advancePaymentMethod)?.name || 'Payment'})
                          </span>
                          <span>- ₹{newAdvanceAmount.toFixed(2)}</span>
                        </div>

                        <div className='flex justify-between font-bold text-lg pt-2 border-t border-gray-400'>
                          <span>Final Amount Due</span>
                          <span>₹{finalAmountDue.toFixed(2)}</span>
                        </div>
                      </>
                    )} */}
                  </div>

                  {/* Advance Payment Checkbox - Only show if there's remaining balance */}
                  {remainingBalance > 0 && (
                    <div className='flex items-center gap-2 mt-4'>
                      <input
                        type='checkbox'
                        id='advance'
                        className='form-checkbox'
                        checked={isAdvance}
                        onChange={e => setIsAdvance(e.target.checked)}
                      />
                      <label htmlFor='advance' className='text-sm font-medium'>
                        Pay Advance Now
                      </label>
                    </div>
                  )}

                  {/* Additional Advance Amount if selected */}
                  {isAdvance && remainingBalance > 0 && (
                    <div className='space-y-4 mt-4'>
                      {/* Payment Method Dropdown */}
                      <div className='flex items-center justify-between text-sm text-gray-700'>
                        <label className='mb-1 font-medium'>Payment Method</label>
                        <select
                          value={advancePaymentMethod}
                          onChange={e => setAdvancePaymentMethod(e.target.value)}
                          className='w-full md:w-64 px-4 py-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-2 focus:ring-[#C59F56] focus:border-[#C59F56]'
                        >
                          <option value='' disabled>
                            Select Method
                          </option>
                          {paymentMethod.map(method => (
                            <option key={method.id} value={method.id}>
                              {method.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Advance Amount Input */}
                      <div className='flex items-center justify-between text-sm text-gray-700'>
                        <label className='mb-1 font-medium'>Advance Amount</label>
                        <div className='flex items-center gap-2'>
                          <span className='text-lg text-gray-700'>₹</span>
                          <input
                            type='number'
                            min={0}
                            max={remainingBalance} // FIX: Cap at actual remaining balance
                            value={advanceamount}
                            onChange={e => {
                              const value = e.target.value
                              const numValue = parseFloat(value) || 0

                              if (numValue > remainingBalance) {
                                // Auto-cap to remaining balance
                                setAdvanceAmount(remainingBalance.toString())
                                toast.warning(`Advance amount capped to ₹${remainingBalance.toFixed(2)}`)
                              } else {
                                setAdvanceAmount(value)
                              }
                            }}
                            className='w-full md:w-64 px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-[#C59F56] focus:border-[#C59F56]'
                            placeholder='Enter amount'
                          />
                        </div>
                      </div>

                      {/* Bank details for non-cash payments */}
                      {advancePaymentMethod && advancePaymentMethod !== '0' && (
                        <>
                          <div className='flex items-center justify-between text-sm text-gray-700'>
                            <label className='mb-1 font-medium'>
                              {advancePaymentMethod === '1' ? 'Transaction Number' : 'Transaction ID'}
                            </label>
                            <input
                              type='text'
                              value={advancePaymentReference}
                              onChange={e => setAdvancePaymentReference(e.target.value)}
                              className='w-full md:w-64 px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-[#C59F56] focus:border-[#C59F56]'
                              placeholder={
                                advancePaymentMethod === '1' ? 'Enter transaction number' : 'Enter transaction ID'
                              }
                            />
                          </div>
                          <div className='flex items-center justify-between text-sm text-gray-700'>
                            <label className='mb-1 font-medium'>Bank Account</label>
                            <select
                              value={selectedMethod || ''}
                              onChange={e => setSelectedMethod(e.target.value)}
                              className='w-full md:w-64 px-4 py-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-2 focus:ring-[#C59F56] focus:border-[#C59F56]'
                            >
                              <option value='' disabled>
                                Select Bank Account
                              </option>
                              {paymentMethods.map(method => (
                                <option key={method.id} value={method.id}>
                                  {method.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <div className='mt-6'>
                    <button
                      onClick={e => handleSubmit1(e)}
                      className='w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition'
                    >
                      {existingPayments.length > 0 ? 'Complete Booking' : 'Book Now'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Side - Customer Details */}
            <div className='lg:col-span-1 space-y-5'>
              <h2 className='text-2xl font-bold text-gray-800'>Customer Details</h2>
              <p className='text-sm text-gray-500'>
                Fields marked with <span className='text-red-500'>*</span> are required
              </p>
              <div className='space-y-4'>
                {/* Phone Number Search */}
                <div>
                  <label className='block text-sm font-medium mb-1'>Phone Number</label>
                  <div className='relative'>
                    <div className='flex gap-2'>
                      <input
                        value={customerphone}
                        onChange={async e => {
                          setcustomerphone(e.target.value)
                          if (e.target.value.length >= 3) {
                            const res = await fetch(`/api/customers/search?phone=${e.target.value}`)
                            const data = await res.json()
                            setSearchResults(data)
                          }
                        }}
                        className={`w-full p-3 border rounded-lg pr-10 ${
                          customerphone && !customerid ? 'border-red-500' : ''
                        }`}
                        placeholder='Search by phone number'
                      />
                      <button
                        type='button'
                        onClick={() => {
                          if (!customerid) {
                            setOpenModal(true)
                          } else {
                            setcustomerid('')
                            setcustomername('')
                            setcustomerphone('')
                            setcustomercompany('')
                          }
                        }}
                        className={`px-4 rounded-lg ${
                          customerid ? 'bg-red-400 hover:bg-red-600 text-white' : 'bg-gray-100 hover:bg-gray-200'
                        }`}
                      >
                        {customerid ? 'x' : '+'}
                      </button>
                    </div>

                    {/* Add error message when needed */}
                    {customerphone && !customerid && (
                      <p className='text-red-500 text-xs mt-1'>
                        Customer not found. Please add a new customer by clicking the "+" button.
                      </p>
                    )}

                    {/* Search Results Dropdown */}
                    {searchResults.length > 0 && customerphone && (
                      <div className='absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg'>
                        {searchResults.map(customer => (
                          <div
                            key={customer.id}
                            onClick={() => {
                              setSelectedCustomer(customer)
                              setcustomerid(customer.id)
                              setcustomername(customer.name)
                              setcustomercompany(customer.companyName)
                              setcustomerphone(customer.phoneNumber)
                              setSearchResults([])
                            }}
                            className='p-2 hover:bg-gray-100 cursor-pointer'
                          >
                            {customer.name} - {customer.phoneNumber}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Show customer details if selected */}
                {customerid && (
                  <>
                    <div>
                      <label className='block text-sm font-medium mb-1'>Full Name</label>
                      <input value={customername} className='w-full p-3 border rounded-lg bg-gray-50' readOnly />
                    </div>

                    <div>
                      <label className='block text-sm font-medium mb-1'>Company Name</label>
                      <input value={customercompany} className='w-full p-3 border rounded-lg bg-gray-50' readOnly />
                    </div>
                  </>
                )}

                {/* Other Fields (keep existing code) */}
                <div className='space-y-4'>
                  {/* Helper text at the top */}

                  {/* Purpose of Visit */}
                  <div>
                    <label className='block text-sm font-medium mb-1'>
                      Purpose of Visit <span className='text-red-500'>*</span>
                    </label>
                    <select
                      value={selectedPurpose || ''}
                      onChange={e => setSelectedPurpose(Number(e.target.value))}
                      className='w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                      required
                    >
                      <option value='' disabled selected>
                        Select purpose
                      </option>
                      {purposelist?.map(i => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Arrived From */}
                  <div>
                    <label className='block text-sm font-medium mb-1'>
                      Arrived From <span className='text-red-500'>*</span>
                    </label>
                    <input
                      value={arriveFrom}
                      onChange={e => setarriveFrom(e.target.value)}
                      className='w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                      required
                    />
                  </div>

                  {/* Booking Type */}
                  <div>
                    <label className='block text-sm font-medium mb-1'>
                      Booking Type <span className='text-red-500'>*</span>
                    </label>
                    <select
                      value={selectedBookingType || ''}
                      onChange={e => setSelectedBookingType(Number(e.target.value))}
                      className='w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500'
                      required
                    >
                      <option value='' disabled selected>
                        Select booking type
                      </option>
                      {bookinglist?.map(i => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
        <CameraModal
          isOpen={showCamera}
          onClose={() => {
            setShowCamera(false)
            setCurrentRoomIndex(null)
          }}
          onCapture={file => {
            if (currentRoomIndex !== null) {
              handleCapturedImageForRoom(currentRoomIndex, file)
            }
          }}
        />

        <AddCustomerModal
          isOpen={openModal}
          onClose={() => setOpenModal(false)}
          initialPhone={customerphone}
          initialName={customername}
          onSave={newCustomer => {
            setcustomerid(newCustomer.id)
            setcustomername(newCustomer.name)
            setcustomerphone(newCustomer.phone)
            setcustomercompany(newCustomer.company)
          }}
        />
      </div>
    </Suspense>
  )

