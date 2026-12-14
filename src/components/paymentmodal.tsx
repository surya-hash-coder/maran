'use client'
import { useState, useEffect } from 'react'
import {
  X,
  Wallet,
  CreditCard,
  Smartphone,
  Calendar,
  User,
  Phone,
  FileText,
  IndianRupee,
  BookUser,
  Home,
  ArrowRight,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { toast } from 'react-toastify'

type Booking = {
  bookingref: string
  id: number
  checkIn: string
  checkOut: string
  occupancy: number
  customer?: { name: string; phoneNumber: string }
  room?: { roomNumber: string }
  bookedBy?: { name: string }
  stayedBy?: { name: string }
  user?: { name: string }
  roomNumbers?: string
}

interface PaymentModalProps {
  bookingId: number
  booking: Booking
  max: number
  isOpen: boolean
  onClose: () => void
  onPaymentSuccess: () => void
}

export default function PaymentModal({
  bookingId,
  booking,
  max,
  isOpen,
  onClose,
  onPaymentSuccess
}: PaymentModalProps) {
  const [amount, setAmount] = useState('')
  const paymentAmount = Number(amount) || 0
  const [method, setMethod] = useState<string>('CASH')
  const [note, setNote] = useState<string>('')
  const [trans, settrans] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [paymentDate, setPaymentDate] = useState<Date | null>(new Date())

  useEffect(() => {
    if (isOpen) {
      setAmount('')
      setMethod('CASH')
      setNote('')
      settrans('')
      setError(null)
      setPaymentDate(new Date())
    }
  }, [isOpen])

  const convertPaymentMethodToNumber = (method: string): number => {
    switch (method) {
      case 'CASH': return 0
      case 'CARD': return 1
      case 'ONLINE': return 2
      default: return 0
    }
  }

  const calculateNights = (checkIn: string | Date, checkOut: string | Date): number => {
    const oneDay = 24 * 60 * 60 * 1000
    const firstDate = new Date(checkIn)
    const secondDate = new Date(checkOut)
    const diffTime = Math.abs(secondDate.getTime() - firstDate.getTime())
    return Math.round(diffTime / oneDay)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (paymentAmount <= 0) {
      setError('Amount must be greater than 0')
      return
    }
    if (paymentAmount > max) {
      setError(`Amount must not exceed ₹${max}`)
      return
    }
    if ((method === 'CARD' || method === 'ONLINE') && trans.trim() === '') {
      setError('Transaction ID is required for CARD or ONLINE payments')
      return
    }
    if (!paymentDate || !datetimeValue) {
      setError('Please select payment date and time')
      return
    }
    setError(null)
    setIsLoading(true)

    try {
      const payload = {
        bookingId,
        amount: paymentAmount,
        method: convertPaymentMethodToNumber(method),
        transact: trans,
        note: note.trim(),
        paymentDate: datetimeValue
      }

      const res = await fetch('/api/bookings/add-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.message || 'Payment processing failed')
      }

      onPaymentSuccess()
      toast.success("Payment added succesdully")
      onClose()
    } catch (err: any) {
      console.error(err)
      toast.error(err)
      setError(err.message || 'An error occurred during payment')

    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  const nights = calculateNights(booking.checkIn, booking.checkOut)

  const datetimeValue = paymentDate
    ? new Date(paymentDate.getTime() - paymentDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16)
    : ''

  const maxDatetime = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)

  return (
    <div className='fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-6'>
      <div className='bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[95vh] sm:max-h-[92vh] overflow-y-auto sm:overflow-hidden flex flex-col'>

        {/* ============ HEADER ============ */}
        <div className='flex justify-between items-center px-6 py-4 border-b border-gray-200 bg-white shrink-0'>
          <div className='flex items-center gap-3'>
            <div className='bg-blue-100 p-2 rounded-lg'>
              <Wallet className='w-5 h-5 text-blue-600' />
            </div>
            <div>
              <h2 className='text-xl font-bold text-gray-900'>Process Payment</h2>
              <p className='text-xs text-gray-500'>Record a payment for this booking</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className='p-2 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors'
            disabled={isLoading}
            aria-label='Close'
          >
            <X className='w-5 h-5' />
          </button>
        </div>

        {/* ============ BODY: 2-COLUMN ============ */}
        <div className='flex-1 grid grid-cols-1 lg:grid-cols-5 min-h-0'>

          {/* ---- LEFT: SUMMARY (2/5 on desktop) ---- */}
          <div className='lg:col-span-2 bg-gradient-to-br from-blue-50 to-indigo-50 border-b lg:border-b-0 lg:border-r border-blue-100 p-6 overflow-y-auto'>
            <div className='flex items-center gap-2 mb-5'>
              <FileText className='w-4 h-4 text-blue-600' />
              <h3 className='font-semibold text-gray-900'>Booking Summary</h3>
            </div>

            <div className='space-y-4'>
              {/* Booking Ref */}
              <SummaryItem
                icon={<BookUser className='w-4 h-4 text-blue-600' />}
                label='Booking ID'
                value={`#${booking.bookingref}`}
              />

              {/* Room */}
              <SummaryItem
                icon={<Home className='w-4 h-4 text-blue-600' />}
                label='Room'
                value={booking.room?.roomNumber || booking.roomNumbers || 'N/A'}
              />

              {/* Guest */}
              <SummaryItem
                icon={<User className='w-4 h-4 text-blue-600' />}
                label='Guest'
                value={booking.customer?.name || booking.stayedBy?.name || 'N/A'}
              />

              {/* Contact */}
              <SummaryItem
                icon={<Phone className='w-4 h-4 text-blue-600' />}
                label='Contact'
                value={booking.customer?.phoneNumber || 'N/A'}
              />

              {/* Stay period */}
              <div className='flex items-start gap-3'>
                <div className='bg-white p-2 rounded-lg shadow-sm flex-shrink-0'>
                  <Calendar className='w-4 h-4 text-blue-600' />
                </div>
                <div className='min-w-0'>
                  <p className='text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5'>
                    Stay Period
                  </p>
                  <div className='flex items-center gap-2 flex-wrap'>
                    <div>
                      <p className='font-semibold text-gray-800 text-sm'>
                        {new Date(booking.checkIn).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short'
                        })}
                      </p>
                      <p className='text-xs text-gray-500'>
                        {new Date(booking.checkIn).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    <ArrowRight className='w-4 h-4 text-gray-400 shrink-0' />
                    <div>
                      <p className='font-semibold text-gray-800 text-sm'>
                        {new Date(booking.checkOut).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short'
                        })}
                      </p>
                      <p className='text-xs text-gray-500'>
                        {new Date(booking.checkOut).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                  <p className='text-xs text-blue-600 font-medium mt-1.5'>
                    {nights} {nights === 1 ? 'night' : 'nights'} stay
                  </p>
                </div>
              </div>
            </div>

            {/* Balance Due callout */}
            <div className='mt-6 bg-white rounded-xl p-4 border border-blue-200 shadow-sm'>
              <div className='flex items-center gap-2 mb-1'>
                <IndianRupee className='w-4 h-4 text-blue-600' />
                <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider'>
                  Balance Due
                </p>
              </div>
              <p className='text-3xl font-bold text-blue-600'>₹{max.toLocaleString('en-IN')}</p>
              <p className='text-xs text-gray-500 mt-1'>Includes all taxes and fees</p>
            </div>
          </div>

          {/* ---- RIGHT: FORM (3/5 on desktop) ---- */}
          <div className='lg:col-span-3 overflow-y-auto p-6'>
            <form onSubmit={handleSubmit} className='space-y-5'>

              {/* Row: Amount + Date */}
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                {/* Amount */}
                <div>
                  <label className='block text-sm font-medium text-gray-700 mb-1.5'>
                    Payment Amount <span className='text-red-500'>*</span>
                  </label>
                  <div className='relative'>
                    <div className='absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none'>
                      <IndianRupee className='h-4 w-4 text-gray-400' />
                    </div>
                    <input
                      type='text'
                      inputMode='decimal'
                      value={amount}
                      onChange={e => {
                        const value = e.target.value
                        if (!/^\d*\.?\d*$/.test(value)) return

                        const inputValue = Number(value)
                        setAmount(inputValue > max ? String(max) : value)
                      }}
                      placeholder={`Up to ₹${max}`}
                      className='w-full pl-9 pr-16 py-2.5 border rounded-lg border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white text-sm'
                      disabled={isLoading}
                    />
                    <div className='absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-gray-500'>
                      Max ₹{max}
                    </div>
                  </div>
                  <p className='mt-1 text-xs text-gray-500'>
                    Balance after: <span className='font-medium text-gray-700'>₹{max - paymentAmount}</span>
                  </p>
                </div>

                {/* Date */}
                <div>
                  <label className='block text-sm font-medium text-gray-700 mb-1.5'>
                    Payment Date &amp; Time <span className='text-red-500'>*</span>
                  </label>
                  <div className='relative'>
                    <div className='absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none'>
                      <Calendar className='h-4 w-4 text-gray-400' />
                    </div>
                    <input
                      type='datetime-local'
                      value={datetimeValue}
                      onChange={e => setPaymentDate(e.target.value ? new Date(e.target.value) : null)}
                      max={maxDatetime}
                      className='w-full pl-9 pr-3 py-2.5 border rounded-lg border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm'
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </div>

              {/* Payment method */}
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-1.5'>
                  Payment Method <span className='text-red-500'>*</span>
                </label>
                <div className='grid grid-cols-3 gap-2'>
                  <MethodButton
                    active={method === 'CASH'}
                    onClick={() => setMethod('CASH')}
                    icon={<Wallet className='w-4 h-4' />}
                    label='Cash'
                    disabled={isLoading}
                  />
                  <MethodButton
                    active={method === 'CARD'}
                    onClick={() => setMethod('CARD')}
                    icon={<CreditCard className='w-4 h-4' />}
                    label='Card'
                    disabled={isLoading}
                  />
                  <MethodButton
                    active={method === 'ONLINE'}
                    onClick={() => setMethod('ONLINE')}
                    icon={<Smartphone className='w-4 h-4' />}
                    label='Online'
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* Transaction ID — only for Card / Online */}
              {(method === 'CARD' || method === 'ONLINE') && (
                <div>
                  <label className='block text-sm font-medium text-gray-700 mb-1.5'>
                    Transaction ID <span className='text-red-500'>*</span>
                  </label>
                  <div className='relative'>
                    <div className='absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none'>
                      <CreditCard className='h-4 w-4 text-gray-400' />
                    </div>
                    <input
                      type='text'
                      value={trans}
                      onChange={e => settrans(e.target.value)}
                      placeholder='Enter transaction ID'
                      className='w-full pl-9 py-2.5 border rounded-lg border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm'
                      disabled={isLoading}
                    />
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-1.5'>
                  Notes
                  {/* <span className='text-gray-400 font-normal'>(optional)</span> */}
                </label>
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder='Any special instructions…'
                  className='w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm resize-none'
                  rows={2}
                  disabled={isLoading}
                />
              </div>

              {/* Error */}
              {error && (
                <div className='p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200 flex items-start gap-2'>
                  <AlertCircle className='w-4 h-4 mt-0.5 flex-shrink-0' />
                  <span>{error}</span>
                </div>
              )}

              {/* Footer actions */}
              <div className='flex justify-end gap-3 pt-4 border-t border-gray-200'>
                <button
                  type='button'
                  onClick={onClose}
                  className='px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-700 font-medium flex items-center transition-colors text-sm'
                  disabled={isLoading}
                >
                  Cancel
                </button>
                <button
                  type='submit'
                  className='px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 font-medium flex items-center transition-colors shadow-md text-sm disabled:opacity-60 disabled:cursor-not-allowed'
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className='w-4 h-4 mr-2 animate-spin' />
                      Processing…
                    </>
                  ) : (
                    <>
                      <Wallet className='w-4 h-4 mr-2' />
                      Pay ₹{paymentAmount || '0'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- Small reusable pieces ---------- */

function SummaryItem({
  icon,
  label,
  value
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className='flex items-start gap-3'>
      <div className='bg-white p-2 rounded-lg shadow-sm flex-shrink-0'>{icon}</div>
      <div className='min-w-0'>
        <p className='text-xs font-medium text-gray-500 uppercase tracking-wider mb-0.5'>{label}</p>
        <p className='font-semibold text-gray-800 text-sm truncate'>{value}</p>
      </div>
    </div>
  )
}

function MethodButton({
  active,
  onClick,
  icon,
  label,
  disabled
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      disabled={disabled}
      className={`py-2.5 px-2 border rounded-lg flex items-center justify-center gap-2 transition-colors text-sm font-medium ${active
        ? 'border-blue-500 bg-blue-50 text-blue-700'
        : 'border-gray-300 text-gray-700 hover:bg-gray-50'
        } disabled:opacity-50`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
