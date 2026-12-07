'use client'
import { useState, useEffect } from 'react'
import {
    X,
    Calendar,
    User,
    Bed,
    Phone,
    Mail,
    Home,
    Loader2,
    Save,
    Snowflake,
    Sun,
    IndianRupee,
    AlertTriangle,
    Info
} from 'lucide-react'
import { toast } from 'react-toastify'
import { TransparentLoader } from '@/components/transparent'


interface Room {
    id: number
    roomNumber: string
    acPrice: number
    online_acPrice: number
    online_nonAcPrice: number
    mmt_acPrice?: number
    mmt_nonAcPrice?: number
    nonAcPrice: number
    type: { id: number; name: string }
    floor: { id: number; name: string }
}

interface BookedRoom {
    id: number
    roomId: number
    checkIn: string
    checkOut: string
    adults: number
    children: number
    extraBeds: number
    extraBedPrice?: number
    isAc: boolean
    bookedPrice: number
    tax?: string
    tax_percentage?: string | number
    room: Room
}

interface Customer {
    id: number
    name: string
    phoneNumber: string
    email?: string
}

interface Booking {
    id: number
    bookingref: string
    isonline: boolean
    ismmt: boolean
    customer?: Customer
    customerName?: string
    customerPhone?: string
    customerEmail?: string
    arriveFrom?: string
    date: string
    bookingstatus: number
    bookedRooms: BookedRoom[]
}

interface ExtraBedChange {
    bookingRoomId: number
    oldExtraBeds: number
    newExtraBeds: number
    extraBedPrice: number
}

interface AddExtraBedModalProps {
    booking: Booking
    onClose: () => void
    onSave: (data: any) => void
    onOpen?: () => void
}

function toDatetimeLocal(value: string | Date) {
    const date = new Date(value)
    const tzOffset = date.getTimezoneOffset() * 60000
    return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16)
}

function formatDateWithDay(value: string) {
    const d = new Date(value)
    return d.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    })
}

function getTimeOnly(value: string) {
    const d = new Date(value)
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

const AddExtraBedModal: React.FC<AddExtraBedModalProps> = ({ booking, onClose, onSave, onOpen }) => {
    const [formData, setFormData] = useState<any>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [extraBedChanges, setExtraBedChanges] = useState<ExtraBedChange[]>([])
    const [bookingType, setBookingType] = useState<'normal' | 'online' | 'mmt'>('normal')

    // Determine booking type
    useEffect(() => {
        if (booking.isonline) setBookingType('online')
        else if (booking.ismmt) setBookingType('mmt')
        else setBookingType('normal')
    }, [booking])

    // Fetch fresh booking details
    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await fetch(`/api/bookings?id=${booking.id}`)
                if (!response.ok) throw new Error('Failed to fetch booking details')
                const data = await response.json()

                setFormData({
                    ...data,
                    date: toDatetimeLocal(data.date),
                    bookedRooms: (data.bookedRooms || []).map((room: any) => ({
                        ...room,
                        checkIn: toDatetimeLocal(room.checkIn),
                        checkOut: toDatetimeLocal(room.checkOut)
                    }))
                })
                if (onOpen) onOpen()
            } catch (err) {
                console.error('Error fetching data:', err)
                setError('Failed to load booking details')
            } finally {
                setIsLoading(false)
            }
        }
        fetchData()
    }, [booking.id])

    const handleExtraBedChange = (roomIndex: number, value: number) => {
        const newValue = Math.max(0, Number(value) || 0)
        const room = formData.bookedRooms[roomIndex]
        const oldValue = Number(room.extraBeds) || 0

        // Update formData
        const updatedRooms = [...formData.bookedRooms]
        updatedRooms[roomIndex] = { ...room, extraBeds: newValue }
        setFormData((prev: any) => ({ ...prev, bookedRooms: updatedRooms }))

        // Track changes for existing (persisted) rooms only
        if (room.id) {
            const existingIndex = extraBedChanges.findIndex(c => c.bookingRoomId === room.id)
            const change: ExtraBedChange = {
                bookingRoomId: room.id,
                oldExtraBeds: oldValue,
                newExtraBeds: newValue,
                extraBedPrice: Number(room.extraBedPrice || 0)
            }
            if (existingIndex >= 0) {
                const updated = [...extraBedChanges]
                updated[existingIndex] = change
                setExtraBedChanges(updated)
            } else {
                setExtraBedChanges(prev => [...prev, change])
            }
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (extraBedChanges.length === 0) {
            toast.info('No extra bed changes to save')
            return
        }
        setIsSaving(true)
        try {
            const response = await fetch(`/api/bookings/extra-bed?bookingId=${booking.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ extraBedChanges })
            })
            if (!response.ok) throw new Error('Failed to update extra beds')
            const data = await response.json()
            toast.success('Extra beds updated successfully')
            onSave(data)
        } catch (err) {
            console.error('Error updating extra beds:', err)
            toast.error('Failed to update extra beds')
            setError('Failed to update extra beds')
        } finally {
            setIsSaving(false)
        }
    }

    const getRoomPrice = (room: Room, isAc: boolean) => {
        if (bookingType === 'online') return isAc ? room.online_acPrice : room.online_nonAcPrice
        if (bookingType === 'mmt') return isAc ? room.mmt_acPrice || room.acPrice : room.mmt_nonAcPrice || room.nonAcPrice
        return isAc ? room.acPrice : room.nonAcPrice
    }

    if (error) {
        return (
            <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50'>
                <div className='bg-white rounded-lg p-6 max-w-md'>
                    <h3 className='text-red-500 font-medium mb-2'>Error</h3>
                    <p className='mb-4'>{error}</p>
                    <button onClick={onClose} className='px-4 py-2 bg-gray-100 rounded-md hover:bg-gray-200'>
                        Close
                    </button>
                </div>
            </div>
        )
    }

    if (!formData) return null

    const customerName = formData.customer?.name || formData.customerName || '—'
    const customerPhone = formData.customer?.phoneNumber || formData.customerPhone || '—'
    const customerEmail = formData.customer?.email || formData.customerEmail || '—'
    const totalNewExtraBeds = formData.bookedRooms.reduce((sum: number, r: any) => sum + (Number(r.extraBeds) || 0), 0)

    return (
        <div className='fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4'>
            <div className='bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto'>
                {isLoading ? (
                    <TransparentLoader />
                ) : (
                    <>
                        {/* Header */}
                        <div className='sticky top-0 bg-white z-10 border-b p-6 flex justify-between items-center'>
                            <div className='flex items-center space-x-3'>
                                <Bed className='w-6 h-6 text-blue-600' />
                                <h2 className='text-2xl font-bold text-gray-800'>
                                    Add Extra Bed — #{booking.bookingref}
                                </h2>
                            </div>
                            <button
                                onClick={onClose}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors'
                            >
                                <X className='w-6 h-6' />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className='p-6 space-y-8'>

                            {/* Customer Details (read-only) */}
                            <div className='bg-gray-50/50 p-5 rounded-xl border border-gray-200'>
                                <h3 className='font-semibold text-gray-800 mb-4 flex items-center'>
                                    <User className='w-5 h-5 text-blue-600 mr-2' />
                                    Customer Details
                                </h3>
                                <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                                    <div className='space-y-1'>
                                        <label className='block text-xs font-medium text-gray-600'>Full Name</label>
                                        <div className='relative'>
                                            <User className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                            <input
                                                type='text'
                                                value={customerName}
                                                disabled
                                                className='w-full pl-10 p-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                            />
                                        </div>
                                    </div>
                                    <div className='space-y-1'>
                                        <label className='block text-xs font-medium text-gray-600'>Phone Number</label>
                                        <div className='relative'>
                                            <Phone className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                            <input
                                                type='tel'
                                                value={customerPhone}
                                                disabled
                                                className='w-full pl-10 p-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                            />
                                        </div>
                                    </div>
                                    <div className='space-y-1'>
                                        <label className='block text-xs font-medium text-gray-600'>Email</label>
                                        <div className='relative'>
                                            <Mail className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                            <input
                                                type='email'
                                                value={customerEmail}
                                                disabled
                                                className='w-full pl-10 p-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className='grid grid-cols-1 md:grid-cols-3 gap-4 mt-4'>
                                    <div className='space-y-1'>
                                        <label className='block text-xs font-medium text-gray-600'>Booking Date</label>
                                        <div className='relative'>
                                            <Calendar className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                            <input
                                                type='text'
                                                value={formData.date ? `${formatDateWithDay(formData.date)} • ${getTimeOnly(formData.date)}` : '—'}
                                                disabled
                                                className='w-full pl-10 p-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                            />
                                        </div>
                                    </div>
                                    <div className='space-y-1'>
                                        <label className='block text-xs font-medium text-gray-600'>Arrival From</label>
                                        <input
                                            type='text'
                                            value={formData.arriveFrom || '—'}
                                            disabled
                                            className='w-full p-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                        />
                                    </div>
                                    <div className='space-y-1'>
                                        <label className='block text-xs font-medium text-gray-600'>Booking Type</label>
                                        <input
                                            type='text'
                                            value={bookingType === 'online' ? 'Online' : bookingType === 'mmt' ? 'MMT' : 'Normal'}
                                            disabled
                                            className='w-full p-2.5 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Rooms — only Extra Beds editable */}
                            <div className='pt-4 border-t border-gray-200'>
                                <div className='flex items-center justify-between mb-4'>
                                    <div className='flex items-center space-x-3'>
                                        <Bed className='w-5 h-5 text-blue-600' />
                                        <h3 className='text-lg font-semibold text-gray-800'>
                                            Booked Rooms ({formData.bookedRooms.length})
                                        </h3>
                                    </div>
                                    <div className='text-sm text-gray-600'>
                                        Total Extra Beds: <span className='font-semibold text-gray-800'>{totalNewExtraBeds}</span>
                                    </div>
                                </div>

                                <div className='space-y-5'>
                                    {formData.bookedRooms.map((room: any, index: number) => {
                                        const currentExtraBeds = Number(room.extraBeds) || 0
                                        const change = extraBedChanges.find(c => c.bookingRoomId === room.id)
                                        const changed = change && change.oldExtraBeds !== change.newExtraBeds
                                        const selectedRoom: Room | undefined = room.room
                                        const roomPrice = selectedRoom ? getRoomPrice(selectedRoom, room.isAc) : room.bookedPrice

                                        return (
                                            <div
                                                key={room.id ?? index}
                                                className={`border rounded-xl overflow-hidden bg-white shadow-sm ${changed ? 'border-amber-300' : 'border-gray-200'
                                                    }`}
                                            >
                                                {/* Room header */}
                                                <div className='p-5 bg-gray-50 border-b flex justify-between items-center flex-wrap gap-3'>
                                                    <div className='flex items-center space-x-3'>
                                                        <Home className='w-5 h-5 text-gray-500' />
                                                        <h4 className='font-medium text-gray-800'>
                                                            Room {index + 1} — {room.room?.roomNumber || 'Not Selected'}
                                                            {room.room?.type?.name && (
                                                                <span className='ml-2 text-sm text-gray-500'>({room.room.type.name})</span>
                                                            )}
                                                        </h4>
                                                    </div>

                                                </div>

                                                <div className='p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
                                                    {/* Check In (read-only) */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Check-In</label>
                                                        <div className='relative'>
                                                            <Calendar className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                                            <input
                                                                type='text'
                                                                value={`${formatDateWithDay(room.checkIn)} • ${getTimeOnly(room.checkIn)}`}
                                                                disabled
                                                                className='w-full pl-10 p-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Check Out (read-only) */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Check-Out</label>
                                                        <div className='relative'>
                                                            <Calendar className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                                            <input
                                                                type='text'
                                                                value={`${formatDateWithDay(room.checkOut)} • ${getTimeOnly(room.checkOut)}`}
                                                                disabled
                                                                className='w-full pl-10 p-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* AC/Non-AC read-only */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Room Mode</label>
                                                        <div className='flex items-center gap-2 px-3 py-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700'>
                                                            {room.isAc ? (
                                                                <>
                                                                    <Snowflake className='w-4 h-4 text-blue-500' />
                                                                    AC
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Sun className='w-4 h-4 text-amber-500' />
                                                                    Non-AC
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Price read-only */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Room Price</label>
                                                        <div className='relative'>
                                                            <IndianRupee className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                                            <input
                                                                type='text'
                                                                value={roomPrice}
                                                                disabled
                                                                className='w-full pl-10 p-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Adults read-only */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Adults</label>
                                                        <input
                                                            type='number'
                                                            value={room.adults || 0}
                                                            disabled
                                                            className='w-full p-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                                        />
                                                    </div>

                                                    {/* Children read-only */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Children</label>
                                                        <input
                                                            type='number'
                                                            value={room.children || 0}
                                                            disabled
                                                            className='w-full p-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                                        />
                                                    </div>

                                                    {/* Extra Bed Price read-only (displayed if present) */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-medium text-gray-600'>Extra Bed Price</label>
                                                        <div className='relative'>
                                                            <IndianRupee className='absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400' />
                                                            <input
                                                                type='text'
                                                                value={room.extraBedPrice ?? '—'}
                                                                disabled
                                                                className='w-full pl-10 p-2 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed'
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* ✅ ONLY EDITABLE FIELD: Extra Beds */}
                                                    <div className='space-y-1'>
                                                        <label className='block text-xs font-semibold text-blue-700'>
                                                            Extra Beds <span className='text-blue-500'>(editable)</span>
                                                        </label>
                                                        <div className='flex items-center gap-2'>
                                                            <button
                                                                type='button'
                                                                onClick={() => handleExtraBedChange(index, currentExtraBeds - 1)}
                                                                disabled={currentExtraBeds <= 0}
                                                                className='w-9 h-9 flex items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold'
                                                            >
                                                                −
                                                            </button>
                                                            <input
                                                                type='number'
                                                                min='0'
                                                                value={currentExtraBeds}
                                                                onChange={e => handleExtraBedChange(index, parseInt(e.target.value) || 0)}
                                                                onWheel={e => (e.target as HTMLInputElement).blur()}
                                                                className='w-full p-2 text-sm text-center border-2 border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white'
                                                            />
                                                            <button
                                                                type='button'
                                                                onClick={() => handleExtraBedChange(index, currentExtraBeds + 1)}
                                                                className='w-9 h-9 flex items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 font-bold'
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            {/* Footer */}
                            <div className='sticky bottom-0 bg-white pt-6 border-t border-gray-200 flex justify-end space-x-4'>
                                <button
                                    type='button'
                                    onClick={onClose}
                                    className='px-6 py-2.5 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    disabled={isSaving || extraBedChanges.length === 0}
                                    className='px-6 py-2.5 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2'
                                >
                                    {isSaving ? (
                                        <>
                                            <Loader2 className='w-4 h-4 animate-spin' />
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Save className='w-4 h-4' />
                                            <span>Save Extra Beds</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </div>
        </div>
    )
}

export default AddExtraBedModal
