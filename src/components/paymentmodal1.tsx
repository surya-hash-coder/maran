'use client'

import { useState, useEffect } from 'react'
import { X, Wallet, CreditCard, Smartphone, IndianRupee, Building2 } from 'lucide-react'

interface PaymentModalProps {
  bookingId: number
  booking: any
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
  const [amount, setAmount] = useState<string>('')
  const [method, setMethod] = useState<number>(0) // 0 cash, 1 card, 2 online
  const [transactionId, setTransactionId] = useState('')
  const [bankAccountId, setBankAccountId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [bankList, setBankList] = useState<any[]>([])

  useEffect(() => {
    if (isOpen) {
      setAmount('')
      setMethod(0)
      setTransactionId('')
      setBankAccountId('')
      setNote('')
      setError(null)

      const banklist = async () => {
        try {
          const res = await fetch('/api/payments/banklist')
          const data = await res.json()
          setBankList(data.data || [])
        } catch (error) {
          console.error('Failed to load banks', error)
        }
      }

      banklist()
    }
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const numericAmount = Number(amount)

    if (!numericAmount || numericAmount <= 0) {
      return setError('Enter valid amount')
    }

    if (method === 1 || method === 2) {
      if (!transactionId.trim()) return setError('Transaction ID required')
      if (!bankAccountId) return setError('Select bank')
    }

    try {
      setLoading(true)

      const res = await fetch('/api/payments/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId,
          amount: Number(amount),
          method,
          transactionid: transactionId,
          bankAccountId: bankAccountId || null,
          note
        })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || 'Payment failed')
      }

      onPaymentSuccess()
      onClose()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className='fixed inset-0 bg-black/40 flex items-center justify-center z-50'>
      {/* Half modal */}
      <div className='bg-white w-full max-w-lg rounded-xl shadow-xl'>
        {/* Header */}
        <div className='flex justify-between items-center p-4 border-b'>
          <h2 className='text-lg font-semibold'>Add Payment</h2>
          <button onClick={onClose}>
            <X className='w-5 h-5 text-gray-500' />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className='p-4 space-y-4'>
          {/* Amount */}
          <div>
            <label className='text-sm font-medium'>Amount</label>
            <div className='relative mt-1'>
              <IndianRupee className='absolute left-2 top-3 w-4 h-4 text-gray-400' />
              <input
                type='text'
                inputMode='numeric'
                value={amount}
                onChange={e => {
                  const val = e.target.value

                  if (!/^\d*$/.test(val)) return

                  if (val === '') {
                    setAmount('')
                    return
                  }

                  const num = Number(val)

                  if (num > max) {
                    setAmount(String(max))
                  } else {
                    setAmount(val)
                  }
                }}
                className='w-full pl-7 p-2 border rounded'
                placeholder={`Max ₹${max}`}
              />
            </div>
          </div>
          <div className='text-xs text-gray-500 mt-1'>Remaining: ₹{Math.max(0, max - Number(amount || 0))}</div>

          {/* Method */}
          <div>
            <label className='text-sm font-medium'>Method</label>
            <div className='grid grid-cols-3 gap-2 mt-2'>
              <button
                type='button'
                onClick={() => setMethod(0)}
                className={`p-2 border rounded ${method === 0 && 'bg-blue-100 border-blue-500'}`}
              >
                <Wallet className='w-4 h-4 mx-auto' /> Cash
              </button>

              <button
                type='button'
                onClick={() => setMethod(1)}
                className={`p-2 border rounded ${method === 1 && 'bg-blue-100 border-blue-500'}`}
              >
                <CreditCard className='w-4 h-4 mx-auto' /> Card
              </button>

              <button
                type='button'
                onClick={() => setMethod(2)}
                className={`p-2 border rounded ${method === 2 && 'bg-blue-100 border-blue-500'}`}
              >
                <Smartphone className='w-4 h-4 mx-auto' /> Online
              </button>
            </div>
          </div>

          {/* Card / Online Fields */}
          {(method === 1 || method === 2) && (
            <>
              <div>
                <label className='text-sm font-medium'>{method === 1 ? 'Transaction Number' : 'Transaction ID'}</label>
                <input
                  value={transactionId}
                  onChange={e => setTransactionId(e.target.value)}
                  className='w-full p-2 border rounded mt-1'
                />
              </div>

              <div>
                <label className='text-sm font-medium'>Bank</label>
                <select
                  value={bankAccountId}
                  onChange={e => setBankAccountId(e.target.value)}
                  disabled={bankList.length === 0}
                  className='w-full p-2 border rounded mt-1'
                >
                  <option value=''>Select Bank</option>
                  {/* map your bank accounts */}
                  {bankList.map(bank => (
                    <option key={bank.id} value={bank.id}>
                      {bank.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Error */}
          {error && <div className='text-red-600 text-sm'>{error}</div>}

          {/* Footer */}
          <div className='flex justify-end gap-2 pt-2'>
            <button type='button' onClick={onClose} className='px-3 py-2 border rounded'>
              Cancel
            </button>

            <button type='submit' disabled={loading} className='px-3 py-2 bg-blue-600 text-white rounded'>
              {loading ? 'Saving...' : `Pay ₹${amount || 0}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
