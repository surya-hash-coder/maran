'use client'

import React, { useEffect, useState, useCallback, useMemo, useRef, ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import debounce from 'lodash/debounce'
import { TransparentLoader } from '@/components/transparent'
import {
    ArrowLeft,
    CalendarClock
} from 'lucide-react'
import { toast } from 'react-toastify'

// ---------------- TYPES ----------------

type HallStatus = 'AVAILABLE' | 'BOOKED' | 'BLOCKED' | 'REQUEST'
type SelectedHall = {
    id: number
    isAc: boolean
}
type BookingDetails = {
    id: number
    name: string
    mobile: string
    functionName: string
    start: string
    end: string
    status: string
}

interface Hall {
    id: number
    hallNumber: string
    status: HallStatus
    pricePerHour: number
    acPrice: number
    nonAcPrice: number
    expectedCheckIn?: string | null
    expectedCheckout?: string | null
    bookingDetails: BookingDetails | null
}

interface BankAccount {
    id: number
    name: string
}

interface FormState {
    name: string
    mobile: string
    function_name: string
    isadvance: boolean
    advance_amount: string
    payment_method: string
    transaction_id: string
    bankaccount_id: string
}

// ---------------- COMPONENT ----------------

export default function PartyHallPage() {
    const router = useRouter()

    const [loading, setLoading] = useState(false)
    const [halls, setHalls] = useState<Hall[]>([])
    const [selectedHalls, setSelectedHalls] = useState<SelectedHall[]>([])

    const [date, setDate] = useState('')
    const [time, setTime] = useState('')
    const [hours, setHours] = useState(1)

    const [startDateTime, setStartDateTime] = useState<Date | null>(null)
    const [endDateTime, setEndDateTime] = useState<Date | null>(null)

    const [taxPercent, setTaxPercent] = useState(0)

    const [paymentMethods, setPaymentMethods] = useState<BankAccount[]>([])

    const [form, setForm] = useState<FormState>({
        name: '',
        mobile: '',
        function_name: '',
        isadvance: false,
        advance_amount: '',
        payment_method: '',
        transaction_id: '',
        bankaccount_id: ''
    })

    const paymentMethodMap: Record<'cash' | 'card' | 'online', number> = {
        cash: 0,
        card: 1,
        online: 2
    }

    const [errors, setErrors] = useState<Record<string, string>>({})

    const lastFetchTime = useRef(0)
    const loaderTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
    const today = new Date().toISOString().split('T')[0]

    // ---------------- TIME CALC ----------------

    const calculateTimes = useCallback((d: string, t: string, hrs: number) => {
        if (!d || !t) return { start: null, end: null }

        const [h, m] = t.split(':').map(Number)

        if (isNaN(h) || isNaN(m)) {
            return { start: null, end: null }
        }

        const start = new Date(d)
        start.setHours(h, m, 0, 0)

        const end = new Date(start.getTime() + hrs * 60 * 60 * 1000)

        return { start, end }
    }, [])

    useEffect(() => {
        const { start, end } = calculateTimes(date, time, hours)
        setStartDateTime(start)
        setEndDateTime(end)
    }, [date, time, hours, calculateTimes])

    // ---------------- FETCH HALLS ----------------

    const fetchHalls = useCallback(async (start: Date, end: Date) => {
        const now = Date.now()
        lastFetchTime.current = now

        loaderTimeout.current = setTimeout(() => {
            setLoading(true)
        }, 300)

        try {
            const res = await fetch(
                `/api/party-hall/filter?startDateTime=${start.toISOString()}&endDateTime=${end.toISOString()}`
            )

            const data = await res.json()
            if (lastFetchTime.current === now) {
                setHalls(Array.isArray(data?.halls) ? data.halls : [])
                setTaxPercent(Number(data?.taxPercent ?? 0))
            }
        } catch (err) {
            console.error(err)
            setHalls([])
        } finally {
            if (loaderTimeout.current) clearTimeout(loaderTimeout.current)
            setLoading(false)
        }
    }, [])

    const debouncedFetch = useMemo(() => {
        return debounce((start: Date, end: Date) => {
            fetchHalls(start, end)
        }, 300)
    }, [fetchHalls])

    useEffect(() => {
        if (startDateTime && endDateTime) {
            debouncedFetch(startDateTime, endDateTime)
        }

        return () => {
            debouncedFetch.cancel()
        }
    }, [startDateTime, endDateTime, debouncedFetch])

    // ---------------- BANK FETCH ----------------

    useEffect(() => {
        const fetchBanks = async () => {
            try {
                const res = await fetch('/api/payments/banklist')
                const data = await res.json()
                setPaymentMethods(Array.isArray(data?.data) ? data.data : [])
            } catch {
                setPaymentMethods([])
            }
        }

        fetchBanks()
    }, [])

    // ---------------- HANDLERS ----------------
    const handleFormChange = useCallback(
        (field: keyof FormState) => (value: string | boolean) => {
            setForm(prev => {
                if (field === 'payment_method') {
                    return {
                        ...prev,
                        payment_method: value as string,
                        transaction_id: '',
                        bankaccount_id: ''
                    }
                }

                return {
                    ...prev,
                    [field]: value
                }
            })
        },
        []
    )

    const handleMobileChange = useCallback((value: string) => {
        const clean = value.replace(/[^\d]/g, '')
        if (clean.length <= 10) {
            setForm(prev => ({ ...prev, mobile: clean }))
        }
    }, [])

    const handleHoursChange = useCallback((value: string) => {
        const num = Number(value)
        if (!isNaN(num) && num >= 1 && num <= 24) {
            setHours(num)
        }
    }, [])

    const handleHallSelect = useCallback((hall: Hall) => {
        if (hall.status !== 'AVAILABLE') return

        setSelectedHalls(prev => {
            const exists = prev.find(h => h.id === hall.id)

            if (exists) {
                return prev.filter(h => h.id !== hall.id)
            }

            return [...prev, { id: hall.id, isAc: false }]
        })
    }, [])

    // ---------------- PRICING ----------------
    const pricing = useMemo(() => {
        const subtotal = selectedHalls.reduce((sum, selected) => {
            const hall = halls.find(h => h.id === selected.id)
            if (!hall) return sum

            const base = Number(hall.nonAcPrice || 0)

            const price = selected.isAc ? Number(hall.acPrice || base + base * 0.2) : base

            return sum + price * hours
        }, 0)

        const tax = (subtotal * taxPercent) / 100
        const total = subtotal + tax

        return {
            subtotal: Number(subtotal.toFixed(2)),
            tax: Number(tax.toFixed(2)),
            total: Number(total.toFixed(2))
        }
    }, [selectedHalls, halls, hours, taxPercent])

    // ---------------- VALIDATION ----------------

    const validateForm = () => {
        const newErrors: Record<string, string> = {}

        if (!form.name.trim()) newErrors.name = 'Name required'
        if (!/^\d{10}$/.test(form.mobile)) newErrors.mobile = 'Invalid mobile'
        if (selectedHalls.length === 0) newErrors.hall = 'Select hall'
        if (!form.function_name.trim()) newErrors.function_name = 'Function required'

        const advance = form.advance_amount === '' ? NaN : Number(form.advance_amount)

        if (form.isadvance) {
            const advance = form.advance_amount === '' ? NaN : Number(form.advance_amount)

            // Advance amount validation
            if (isNaN(advance) || advance <= 0) {
                newErrors.advance_amount = 'Invalid advance'
            } else if (advance > pricing.total) {
                newErrors.advance_amount = 'Exceeds total'
            }

            // Payment method required
            if (!form.payment_method) {
                newErrors.payment_method = 'Select method'
            }

            // ✅ Only for CARD & ONLINE
            if (['card', 'online'].includes(form.payment_method)) {
                if (!form.transaction_id) {
                    newErrors.transaction_id =
                        form.payment_method === 'card' ? 'Transaction number required' : 'Transaction ID required'
                }

                if (!form.bankaccount_id) {
                    newErrors.bankaccount_id = 'Select bank'
                }
            }
        }

        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    // ---------------- SUBMIT ----------------

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        console.log('SUBMIT CLICKED')
        e.preventDefault()

        if (!validateForm()) {
            console.log('validation failed', errors)
            return
        }

        try {
            setLoading(true)

            const fd = new FormData()

            fd.append('name', form.name)
            fd.append('mobile', form.mobile)
            fd.append('function_name', form.function_name)

            fd.append('f_amount', String(pricing.total))
            fd.append('tax', String(pricing.tax))
            fd.append('tax_percentage', String(taxPercent))

            if (startDateTime) fd.append('startDateTime', startDateTime.toISOString())
            if (endDateTime) fd.append('endDateTime', endDateTime.toISOString())

            fd.append('hallId', String(selectedHalls[0]?.id))
            // selectedHalls.forEach(h => {
            //   fd.append('hallIds[]', String(h.id))
            // })

            fd.append('isadvance', String(form.isadvance))
            fd.append('advance_amount', form.advance_amount ? form.advance_amount : '0')
            const method =
                form.payment_method && form.payment_method in paymentMethodMap
                    ? paymentMethodMap[form.payment_method as keyof typeof paymentMethodMap]
                    : null

            if (method !== null) {
                fd.append('payment_method', String(method))
            }

            if (method !== null && [1, 2].includes(method)) {
                fd.append('transaction_id', form.transaction_id)
                fd.append('bankaccount_id', form.bankaccount_id)
            }

            fd.append('function_date', date)
            fd.append('function_time', time)

            const token = localStorage.getItem('token')

            const res = await fetch('/api/party-hall', {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: fd
            })

            const data = await res.json()

            if (!res.ok) throw new Error(data?.message || 'Booking failed')

            toast.success('Booking success')

            setSelectedHalls([])
            setForm({
                name: '',
                mobile: '',
                function_name: '',
                isadvance: false,
                advance_amount: '',
                payment_method: '',
                transaction_id: '',
                bankaccount_id: ''
            })
        } catch (err: any) {
            toast.error(err.message || 'Something went wrong')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className='min-h-screen bg-gradient-to-br from-slate-50 to-slate-100'>
            {loading && <TransparentLoader />}

            <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'>
                {/* Header */}
                <div className='flex items-center mb-8'>
                    <button onClick={() => router.back()} className='p-2 rounded-full hover:bg-white/80 transition-colors'>
                        <ArrowLeft className='w-5 h-5 text-slate-600' />
                    </button>
                    <h1 className='text-2xl font-semibold tracking-tight text-slate-900 ml-3'>Party Hall Booking</h1>
                </div>

                <div className='bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden'>
                    <form onSubmit={handleSubmit}>
                        <div className='p-6 md:p-8 space-y-8'>
                            {/* Customer */}
                            <div>
                                <h2 className='text-lg font-semibold text-slate-900 mb-5 pb-2'>Customer Details</h2>

                                <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
                                    <InputField
                                        label='Full Name'
                                        value={form.name}
                                        onChange={handleFormChange('name')}
                                        error={errors.name}
                                        required
                                    />

                                    <InputField
                                        label='Mobile Number'
                                        value={form.mobile}
                                        onChange={handleMobileChange}
                                        error={errors.mobile}
                                        required
                                    />

                                    <InputField
                                        label='Function Name'
                                        value={form.function_name}
                                        onChange={handleFormChange('function_name')}
                                        error={errors.function_name}
                                        required
                                    />
                                </div>
                            </div>

                            {/* Schedule */}
                            <div className=' border-gray-200 pt-3'>
                                <div className='flex items-center justify-between mb-5'>
                                    <h2 className='text-lg font-semibold text-gray-900'>Schedule <span className='text-sm font-normal text-gray-500'>(select both date and time to halls appear)</span></h2>
                                </div>

                                <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
                                    {/* Date Picker */}
                                    <div className='space-y-1.5'>
                                        <label className='block text-sm font-medium text-gray-700'>
                                            Date <span className='text-red-500'>*</span>
                                        </label>
                                        <InputField
                                            type='date'
                                            value={date}
                                            onChange={setDate}
                                            min={today}
                                            required
                                            aria-label='Event date'
                                        />
                                    </div>

                                    {/* Time Picker */}
                                    <div className='space-y-1.5'>
                                        <label className='block text-sm font-medium text-gray-700'>
                                            Start Time <span className='text-red-500'>*</span>
                                        </label>
                                        <InputField type='time' value={time} onChange={setTime} required aria-label='Start time' />
                                    </div>

                                    {/* Duration Input */}
                                    <div className='space-y-1.5'>
                                        <label className='block text-sm font-medium text-gray-700'>Duration (hours)</label>
                                        <InputField
                                            type='number'
                                            value={hours}
                                            onChange={handleHoursChange}
                                            min='0'
                                            placeholder='e.g., 1.5'
                                            aria-label='Duration in hours'
                                        />
                                    </div>

                                    {/* End Time Display */}
                                    <div className='space-y-1.5'>
                                        <label className='block text-sm font-medium text-gray-700'>End Time</label>
                                        <div className='bg-gray-50 rounded-lg px-4 py-2.5 min-h-[42px] flex items-center border border-gray-200'>
                                            {endDateTime ? (
                                                <div className='flex flex-col'>
                                                    <span className='text-sm font-medium text-gray-900'>
                                                        {endDateTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                    <span className='text-xs text-gray-500'>
                                                        {endDateTime.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className='text-sm text-gray-400 italic'>—</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Halls */}
                            <div>
                                <h2 className='text-lg font-semibold text-gray-900 mb-4'>Available Halls</h2>

                                <div className='flex gap-4 overflow-x-auto'>
                                    {halls.map(hall => {
                                        const selected = selectedHalls.find(h => h.id === hall.id)

                                        const isAvailable = hall.status === 'AVAILABLE'
                                        const isBlocked = hall.status === 'BLOCKED'
                                        const isBooked = hall.status === 'BOOKED'

                                        const basePrice = Number(hall.nonAcPrice || 0)
                                        const acPrice = Number(hall.acPrice || basePrice + basePrice * 0.2)

                                        const nonAcTax = (basePrice * taxPercent) / 100
                                        const acTax = (acPrice * taxPercent) / 100

                                        const formattedCheckout = hall.bookingDetails?.end
                                            ? new Date(hall.bookingDetails.end).toLocaleString('en-IN', {
                                                day: 'numeric',
                                                month: 'short',
                                                hour: 'numeric',
                                                minute: '2-digit',
                                                hour12: true
                                            })
                                            : null

                                        return (
                                            <div
                                                key={hall.id}
                                                onClick={() => isAvailable && handleHallSelect(hall)}
                                                className={`relative p-4 border rounded-lg min-w-[200px] transition-all
            ${selected
                                                        ? 'bg-blue-100 border-blue-500'
                                                        : isBlocked
                                                            ? 'bg-yellow-50 border-yellow-400'
                                                            : isBooked
                                                                ? 'bg-gray-50 border-gray-200 cursor-not-allowed'
                                                                : 'bg-white hover:border-blue-300 cursor-pointer'
                                                    }`}
                                            >
                                                {/* Status Badge */}
                                                <span
                                                    className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium
              ${isAvailable
                                                            ? 'bg-gray-200 border text-green-800'
                                                            : isBlocked
                                                                ? 'bg-gray-200 border text-yellow-800'
                                                                : 'bg-gray-200 border text-red-800'
                                                        }`}
                                                >
                                                    {isAvailable ? 'Available' : isBlocked ? 'Blocked' : 'Booked'}
                                                </span>

                                                {/* Hall Name */}
                                                <div className='font-semibold mb-2'>Hall No: {hall.hallNumber}</div>

                                                {/* Price */}
                                                <div className='text-sm space-y-1'>
                                                    <div>
                                                        Non-AC: ₹{basePrice} + ₹{nonAcTax.toFixed(2)} tax
                                                    </div>
                                                    <div>
                                                        AC: ₹{acPrice.toFixed(2)} + ₹{acTax.toFixed(2)} tax
                                                    </div>
                                                </div>

                                                {/* AC Toggle */}
                                                {selected && isAvailable && (
                                                    <label className='flex gap-2 items-center mt-2' onClick={e => e.stopPropagation()}>
                                                        <input
                                                            type='checkbox'
                                                            checked={selected.isAc}
                                                            onChange={e => {
                                                                const checked = e.target.checked
                                                                setSelectedHalls(prev =>
                                                                    prev.map(h => (h.id === hall.id ? { ...h, isAc: checked } : h))
                                                                )
                                                            }}
                                                        />
                                                        AC
                                                    </label>
                                                )}
                                                {/*Check out info*/}
                                                {isBooked && formattedCheckout && (
                                                    <div className='mt-3 flex items-center gap-2 text-xs text-red-600 bg-red-50 px-2 py-1.5 rounded'>
                                                        <CalendarClock className='w-3 h-3' />
                                                        <span>Available after: {formattedCheckout}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>

                                {errors.hall && <p className='text-red-500 text-sm'>{errors.hall}</p>}
                            </div>

                            {/* Pricing */}
                            {selectedHalls.length > 0 && (
                                <div className='flex gap-8 items-baseline'>
                                    <span>Subtotal: ₹{pricing.subtotal}</span>
                                    <span>
                                        Tax({taxPercent}%): ₹{pricing.tax}
                                    </span>
                                    <span className='font-bold'>Total: ₹{pricing.total}</span>
                                </div>
                            )}

                            {/* Advance */}
                            <div className='border-gray-200 pt-3'>
                                {/* Header with Checkbox */}
                                <div className='flex items-center justify-between mb-4'>
                                    <label className='flex items-center gap-3 cursor-pointer group'>
                                        <input
                                            type='checkbox'
                                            checked={form.isadvance}
                                            onChange={e => handleFormChange('isadvance')(e.target.checked)}
                                            className='w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 focus:ring-2 cursor-pointer'
                                        />
                                        <span className='text-sm font-medium text-gray-700 group-hover:text-gray-900 transition-colors'>
                                            Advance Payment
                                        </span>
                                    </label>
                                </div>

                                {/* Conditional Form Fields */}
                                {form.isadvance && (
                                    <div className='bg-gray-50 rounded-lg p-5 space-y-4 border border-gray-200'>
                                        {/* First Row */}
                                        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                                            {/* Advance Amount */}
                                            <InputField
                                                type='number'
                                                value={form.advance_amount}
                                                onChange={handleFormChange('advance_amount')}
                                                error={errors.advance_amount}
                                                placeholder='0.00'
                                                label='Advance Amount *'
                                                min={0}
                                                max={pricing.total}
                                                required
                                            />

                                            {/* Payment Method */}
                                            <div className='flex flex-col'>
                                                <label className='text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5'>
                                                    Payment Method <span className='text-red-500'>*</span>
                                                </label>
                                                <select
                                                    value={form.payment_method}
                                                    onChange={e => handleFormChange('payment_method')(e.target.value)}
                                                    className='w-full h-12 px-4 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all'
                                                >
                                                    <option value=''>Select method</option>
                                                    <option value='cash'>Cash</option>
                                                    <option value='card'>Card</option>
                                                    <option value='online'>Online</option>
                                                </select>
                                            </div>
                                        </div>

                                        {/* Transaction + Bank (only for card & online) */}
                                        {['card', 'online'].includes(form.payment_method) && (
                                            <div className='grid grid-cols-1 md:grid-cols-2 gap-4 pt-2'>
                                                <InputField
                                                    value={form.transaction_id}
                                                    onChange={handleFormChange('transaction_id')}
                                                    error={errors.transaction_id}
                                                    label={form.payment_method === 'card' ? 'Transaction Number *' : 'Transaction ID *'}
                                                    placeholder={
                                                        form.payment_method === 'card' ? 'Enter transaction number' : 'Enter transaction ID'
                                                    }
                                                    required
                                                />

                                                {/* Bank Account (for both card & online) */}
                                                <div className='flex flex-col'>
                                                    <label className='text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5'>
                                                        Bank Account <span className='text-red-500'>*</span>
                                                    </label>
                                                    <select
                                                        value={form.bankaccount_id}
                                                        onChange={e => handleFormChange('bankaccount_id')(e.target.value)}
                                                        className='w-full h-12 px-4 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all'
                                                    >
                                                        <option value=''>Select bank</option>
                                                        {paymentMethods.map(b => (
                                                            <option key={b.id} value={b.id}>
                                                                {b.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Submit */}
                        <div className='p-6 bg-slate-50 flex justify-center'>
                            <button
                                type='submit'
                                disabled={selectedHalls.length === 0}
                                className='px-8 py-3 bg-indigo-500 text-white rounded disabled:bg-gray-300'
                            >
                                Confirm Booking
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
}

// Props interface for InputField
interface InputFieldProps {
    label?: string
    value?: string | number
    onChange?: (value: string) => void
    type?: string
    placeholder?: string
    icon?: React.ReactNode
    disabled?: boolean
    min?: number | string
    max?: number
    maxLength?: number
    step?: number
    error?: string
    required?: boolean
}

// Memoized Input Component
const InputField = React.memo(function InputField({
    label,
    value,
    onChange,
    type = 'text',
    placeholder = '',
    icon = null,
    disabled = false,
    min,
    max,
    maxLength,
    step,
    error,
    required
}: InputFieldProps) {
    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        let val = e.target.value

        if (type === 'number') {
            if (val === '') {
                onChange?.('')
                return
            }

            let num = Number(val)

            if (!isNaN(num)) {
                if (min !== undefined && num < Number(min)) {
                    num = Number(min)
                }

                if (max !== undefined && num > Number(max)) {
                    num = Number(max)
                }

                val = String(num)
            }
        }

        onChange?.(val)
    }

    return (
        <div className='flex flex-col'>
            <label className='text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5'>
                {icon}
                {label}
                {required}
            </label>
            <div className='relative'>
                <input
                    type={type}
                    value={value ?? ''}
                    onChange={handleChange}
                    disabled={disabled}
                    placeholder={placeholder}
                    min={min}
                    max={max}
                    maxLength={maxLength}
                    step={step}
                    className={`
            w-full h-12 px-4 rounded-lg border text-sm
            focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent
            transition-all
            ${error ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-slate-200 bg-white hover:border-slate-300'
                        }
            ${disabled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : ''}
          `}
                />
            </div>
            {error && <p className='text-red-500 text-xs mt-1'>{error}</p>}
        </div>
    )
})
