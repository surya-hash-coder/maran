'use client'

import { useState, useEffect } from 'react'
import axios from 'axios'
import { X, CreditCard, Wallet, Building2, AlertCircle, CheckCircle, IndianRupee } from 'lucide-react'

const AddPaymentModal = ({ booking, max, onClose, onSuccess, isOpen }: any) => {
  const [loading, setLoading] = useState(false)
  const [bankAccounts, setBankAccounts] = useState([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [paymentDate, setPaymentDate] = useState<Date | null>(new Date())

  const [form, setForm] = useState({
    amount: '',
    method: 0,
    transactionid: '',
    note: '',
    bankAccountId: ''
  })

  // Fetch bank accounts on mount
  useEffect(() => {
    const fetchBankAccounts = async () => {
      try {
        const response = await fetch('/api/payments/banklist')
        const data = await response.json()
        console.log('Bank accounts:', data.data)
        setBankAccounts(data.data || [])
      } catch (err) {
        console.error('Failed to fetch bank accounts', err)
      }
    }
    fetchBankAccounts()
  }, [])

  // Reset form when modal opens with new booking
  useEffect(() => {
    if (isOpen) {
      setForm({
        amount: '',
        method: 0,
        transactionid: '',
        note: '',
        bankAccountId: ''
      })
      setPaymentDate(new Date())
      setErrors({})
      setTouched({})
    }
  }, [isOpen, booking?.id])

  const handleChange = (key: any, value: any) => {
    if (key === 'amount') {
      // Handle amount field with auto-correction
      let numericValue = value.replace(/[^0-9.]/g, '')

      // Prevent multiple decimal points
      const decimalCount = (numericValue.match(/\./g) || []).length
      if (decimalCount > 1) {
        numericValue = numericValue.slice(0, numericValue.lastIndexOf('.'))
      }

      let amount = numericValue === '' ? '' : parseFloat(numericValue)

      // Auto-correct if amount exceeds max
      if (typeof amount === 'number' && amount && max && amount > max) {
        amount = max
        numericValue = max.toString()
        setErrors(prev => ({
          ...prev,
          amount: `Amount adjusted to maximum allowed (₹${max})`
        }))
        setTimeout(() => {
          setErrors(prev => ({ ...prev, amount: '' }))
        }, 3000)
      }
      // Validate if amount is a number and <= 0
      else if (typeof amount === 'number' && amount <= 0) {
        setErrors(prev => ({
          ...prev,
          amount: 'Amount must be greater than 0'
        }))
      }
      // Clear error if amount is valid
      else if (typeof amount === 'number' && amount > 0) {
        setErrors(prev => ({ ...prev, amount: '' }))
      }

      setForm(prev => ({
        ...prev,
        [key]: numericValue
      }))
    } else {
      setForm(prev => ({
        ...prev,
        [key]: value
      }))

      // Clear error for this field if it exists
      if (errors[key]) {
        setErrors(prev => ({ ...prev, [key]: '' }))
      }
    }
  }
  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }))

    // Validate on blur
    if (field === 'amount') {
      if (!form.amount || Number(form.amount) <= 0) {
        setErrors(prev => ({ ...prev, amount: 'Please enter a valid amount' }))
      } else if (max && Number(form.amount) > max) {
        setErrors(prev => ({ ...prev, amount: `Amount cannot exceed ₹${max}` }))
      } else {
        setErrors(prev => ({ ...prev, amount: '' }))
      }
    }
  }

  const handleSetMaxAmount = () => {
    if (max && max > 0) {
      setForm(prev => ({ ...prev, amount: max.toString() }))
      setErrors(prev => ({ ...prev, amount: '' }))
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!form.amount || Number(form.amount) <= 0) {
      newErrors.amount = 'Please enter a valid amount'
    } else if (max && Number(form.amount) > max) {
      newErrors.amount = `Amount cannot exceed ₹${max}`
    }

    if (form.method === undefined || form.method === null) {
      newErrors.method = 'Please select a payment method'
    }

    if ((form.method === 1 || form.method === 2) && !form.transactionid) {
      newErrors.transactionid = 'Please enter transaction ID'
    }

    if ((form.method === 1 || form.method === 2) && !form.bankAccountId) {
      newErrors.bankAccountId = 'Please select a bank account'
    }

    if (!paymentDate) {
      newErrors.paymentDate = 'Please select payment date and time'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validateForm()) {
      // Scroll to first error
      const firstError = document.querySelector('.error-message')
      if (firstError) {
        firstError.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }

    try {
      setLoading(true)

      // Calculate checkout date
      let checkOutDate = null
      if (booking.checkOut) {
        checkOutDate = booking.checkOut
      } else if (booking.date && booking.stay) {
        const checkoutDate = new Date(booking.date)
        checkoutDate.setDate(checkoutDate.getDate() + parseInt(booking.stay))
        checkOutDate = checkoutDate.toISOString()
      }

      await axios.post('/api/payments/add', {
        bookingId: booking.id,
        amount: Number(form.amount),
        method: Number(form.method),
        transactionid: form.transactionid || null,
        note: form.note || null,
        bankAccountId: form.bankAccountId || null,
        paymentDate: paymentDate?.toISOString(),
        startDateTime: booking.date,
        endDateTime: checkOutDate
      })

      onSuccess?.()
      onClose?.()
    } catch (err: any) {
      console.error(err)
      const errorMessage = err?.response?.data?.message || 'Payment failed'
      setErrors({ submit: errorMessage })
      setTimeout(() => {
        setErrors({})
      }, 5000)
    } finally {
      setLoading(false)
    }
  }

  const methodOptions = [
    { value: 0, label: 'Cash', icon: <Wallet className='w-4 h-4' />, color: 'bg-green-600' },
    { value: 1, label: 'Card', icon: <CreditCard className='w-4 h-4' />, color: 'bg-blue-600' },
    { value: 2, label: 'Online', icon: <Building2 className='w-4 h-4' />, color: 'bg-purple-600' }
  ]

  if (!isOpen) return null

  const pendingAmount = max || 0
  const enteredAmount = Number(form.amount) || 0
  const remainingAfterPayment = pendingAmount - enteredAmount

  return (
    <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fadeIn'>
      <div className='bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slideUp'>
        {/* Header */}
        <div className='border-b p-5 flex justify-between items-center bg-gradient-to-r from-blue-50 to-white'>
          <h2 className='text-xl font-semibold flex items-center gap-2 text-gray-800'>
            <CreditCard className='text-blue-600' />
            Add Payment
          </h2>
          <button onClick={onClose} className='p-1 hover:bg-gray-100 rounded-full transition-colors'>
            <X className='w-5 h-5 text-gray-500' />
          </button>
        </div>

        {/* Body */}
        <div className='p-6 space-y-5'>
          {/* Booking Info */}
          <div className='bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-lg border border-gray-200'>
            <div className='grid grid-cols-2 gap-3'>
              <div>
                <p className='text-xs text-gray-500 mb-1'>Booking ID</p>
                <p className='font-medium text-gray-800'>{booking.bookingref || booking.id}</p>
              </div>
              <div>
                <p className='text-xs text-gray-500 mb-1'>Customer</p>
                <p className='font-medium text-gray-800'>{booking.customerName}</p>
              </div>
              <div className='col-span-2'>
                <p className='text-xs text-gray-500 mb-1'>Pending Amount</p>
                <p className='text-2xl font-bold text-blue-600'>₹{pendingAmount.toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Date and time of payment */}
          <div>
            <label className='text-sm font-medium text-gray-700 mb-1 block'>
              Select payment date and time <span className='text-red-500'>*</span>
            </label>
            <input
              type="datetime-local"
              value={
                paymentDate
                  ? new Date(paymentDate.getTime() - paymentDate.getTimezoneOffset() * 60000)
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
              onChange={(e) =>
                setPaymentDate(e.target.value ? new Date(e.target.value) : null)
              }
              max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16)}
              className="w-full rounded-md border px-3 py-2"
            />
          </div>
          {/* Amount */}
          <div>
            <label className='text-sm font-medium text-gray-700 mb-1 block'>
              Amount <span className='text-red-500'>*</span>
            </label>
            <div className='relative'>
              <div className='absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none'>
                <IndianRupee className='h-5 w-5 text-gray-400' />
              </div>
              <input
                type='text'
                inputMode='numeric'
                value={form.amount}
                onChange={e => handleChange('amount', e.target.value)}
                onBlur={() => handleBlur('amount')}
                className={`w-full pl-8 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-all ${
                  errors.amount && touched.amount
                    ? 'border-red-300 focus:ring-red-200 focus:border-red-500'
                    : 'border-gray-300 focus:ring-blue-200 focus:border-blue-500'
                }`}
                placeholder='Enter amount'
              />
            </div>
            {pendingAmount > 0 && (
              <div className='flex justify-between items-center mt-1'>
                <p className='text-xs text-gray-500'>Maximum: ₹{pendingAmount.toLocaleString()}</p>
                <button
                  type='button'
                  onClick={handleSetMaxAmount}
                  className='text-xs text-blue-600 hover:text-blue-700 font-medium'
                >
                  Set Max Amount
                </button>
              </div>
            )}
            {enteredAmount > 0 && enteredAmount <= pendingAmount && (
              <div className='mt-2 p-2 bg-blue-50 rounded-lg border border-blue-100'>
                <p className='text-xs text-blue-700 flex items-center gap-1'>
                  <CheckCircle className='w-3 h-3' />
                  Remaining after payment: ₹{Math.max(0, remainingAfterPayment).toLocaleString()}
                </p>
              </div>
            )}
            {errors.amount && touched.amount && (
              <p className='error-message mt-1 text-xs text-red-500 flex items-center gap-1'>
                <AlertCircle className='w-3 h-3' />
                {errors.amount}
              </p>
            )}
          </div>

          {/* Payment Method */}
          <div>
            <label className='text-sm font-medium text-gray-700 mb-2 block'>
              Payment Method <span className='text-red-500'>*</span>
            </label>
            <div className='grid grid-cols-3 gap-3'>
              {methodOptions.map(m => (
                <button
                  key={m.value}
                  type='button'
                  onClick={() => handleChange('method', m.value)}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                    form.method === m.value
                      ? `${m.color} text-white border-transparent shadow-md transform scale-105`
                      : 'bg-white border-gray-200 hover:border-gray-300 hover:shadow-sm'
                  }`}
                >
                  <div className={`${form.method === m.value ? 'text-white' : 'text-gray-600'}`}>{m.icon}</div>
                  <span className='text-sm font-medium'>{m.label}</span>
                </button>
              ))}
            </div>
            {errors.method && (
              <p className='mt-1 text-xs text-red-500 flex items-center gap-1'>
                <AlertCircle className='w-3 h-3' />
                {errors.method}
              </p>
            )}
          </div>

          {/* Transaction + Bank (Only for card/online) */}
          {(form.method === 1 || form.method === 2) && (
            <>
              <div>
                <label className='text-sm font-medium text-gray-700 mb-1 block'>
                  Transaction ID <span className='text-red-500'>*</span>
                </label>
                <input
                  type='text'
                  value={form.transactionid}
                  onChange={e => handleChange('transactionid', e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-all ${
                    errors.transactionid
                      ? 'border-red-300 focus:ring-red-200 focus:border-red-500'
                      : 'border-gray-300 focus:ring-blue-200 focus:border-blue-500'
                  }`}
                  placeholder='Enter transaction ID'
                />
                {errors.transactionid && (
                  <p className='mt-1 text-xs text-red-500 flex items-center gap-1'>
                    <AlertCircle className='w-3 h-3' />
                    {errors.transactionid}
                  </p>
                )}
              </div>

              <div>
                <label className='text-sm font-medium text-gray-700 mb-1 block'>
                  Bank Account <span className='text-red-500'>*</span>
                </label>
                <select
                  value={form.bankAccountId}
                  onChange={e => handleChange('bankAccountId', e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-all ${
                    errors.bankAccountId
                      ? 'border-red-300 focus:ring-red-200 focus:border-red-500'
                      : 'border-gray-300 focus:ring-blue-200 focus:border-blue-500'
                  }`}
                >
                  <option value=''>Select Bank Account</option>
                  {bankAccounts.map((bank: any) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.name}
                    </option>
                  ))}
                </select>
                {errors.bankAccountId && (
                  <p className='mt-1 text-xs text-red-500 flex items-center gap-1'>
                    <AlertCircle className='w-3 h-3' />
                    {errors.bankAccountId}
                  </p>
                )}
              </div>
            </>
          )}

          {/* Note */}
          <div>
            <label className='text-sm font-medium text-gray-700 mb-1 block'>
              Note <span className='text-gray-400'>(Optional)</span>
            </label>
            <input
              type='text'
              value={form.note}
              onChange={e => handleChange('note', e.target.value)}
              className='w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500 transition-all'
              placeholder='Add a note (e.g., payment reference)'
            />
          </div>

          {/* Submit Error */}
          {errors.submit && (
            <div className='p-3 bg-red-50 border border-red-200 rounded-lg'>
              <p className='text-sm text-red-600 flex items-center gap-2'>
                <AlertCircle className='w-4 h-4' />
                {errors.submit}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className='border-t p-5 bg-gray-50 flex justify-end gap-3'>
          <button
            onClick={onClose}
            className='px-5 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors font-medium'
          >
            Cancel
          </button>

          <button
            onClick={handleSubmit}
            disabled={loading}
            className='px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-sm'
          >
            {loading ? (
              <span className='flex items-center gap-2'>
                <svg
                  className='animate-spin h-4 w-4 text-white'
                  xmlns='http://www.w3.org/2000/svg'
                  fill='none'
                  viewBox='0 0 24 24'
                >
                  <circle className='opacity-25' cx='12' cy='12' r='10' stroke='currentColor' strokeWidth='4'></circle>
                  <path
                    className='opacity-75'
                    fill='currentColor'
                    d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                  ></path>
                </svg>
                Processing...
              </span>
            ) : (
              'Save Payment'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default AddPaymentModal
