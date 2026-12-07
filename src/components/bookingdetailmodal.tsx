// 'use client'

// import { useEffect, useState } from 'react'
// import { useRouter, useSearchParams } from 'next/navigation'
// import { TransparentLoader } from '@/components/transparent'
// import {
//     ArrowDownLeft,
//     ArrowLeft,
//     ArrowUpRight,
//     Building,
//     CalendarDays,
//     CheckCircle2,
//     ClipboardList,
//     CreditCard,
//     DoorOpen,
//     MessageSquare,
//     X,
//     User,
//     Phone,
//     Building2,
//     IdCard,
//     MapPin
// } from 'lucide-react'

// interface Booking {
//     bookingref: string
//     activated?: boolean
//     createdAt?: string
//     checkIn?: string
//     checkOut?: string
//     bookingstatus: number
//     advance?: number
//     bookingType?: {
//         name: string
//     }
//     purposeOfVisit?: {
//         name: string
//     }
//     arriveFrom?: string
//     customer?: {
//         picture?: string
//         name: string
//         phone?: string
//         companyName?: string
//         idNumber?: string
//         address?: string
//     }
//     bookedRooms?: Array<{
//         roomName?: string
//         roomNumber?: string
//         floor?: string
//         maxOccupancy?: number
//         image?: string
//         acSelected?: boolean
//         adults?: number
//         children?: number
//         extraBed?: number
//         extraBedPrice?: number
//         price?: number
//     }>
//     payments?: Array<{
//         id: number
//         amount: number
//         method: number // 0: cash, 1: card, 2: online
//         date: string
//         transactionid?: string
//         note?: string
//     }>
// }

// interface BookingModalProps {
//     isOpen: boolean
//     onClose: () => void
//     bookingId: string
// }

// export default function BookingModal({ isOpen, onClose, bookingId }: BookingModalProps) {
//     const [booking, setBooking] = useState<Booking | null>(null)
//     const [loading, setLoading] = useState(true)
//     const [error, setError] = useState('')

//     useEffect(() => {
//         const fetchBooking = async () => {
//             try {
//                 if (!bookingId) return

//                 const response = await fetch(`/api/booking/details?id=${bookingId}`)
//                 if (!response.ok) throw new Error('Failed to fetch booking')
//                 const data = await response.json()
//                 setBooking(data)
//             } catch (err) {
//                 console.error('Error:', err)
//                 setError('Failed to load booking details')
//             } finally {
//                 setLoading(false)
//             }
//         }

//         if (isOpen) {
//             fetchBooking()
//         }
//     }, [isOpen, bookingId])

//     const formatDate = (dateString?: string) => {
//         if (!dateString) return 'N/A'
//         try {
//             const date = new Date(dateString)
//             return isNaN(date.getTime()) ? 'Invalid Date' : date.toLocaleDateString('en-IN')
//         } catch {
//             return 'Invalid Date'
//         }
//     }

//     const formatTime = (dateString?: string) => {
//         if (!dateString) return 'N/A'
//         try {
//             const date = new Date(dateString)
//             return isNaN(date.getTime()) ? 'Invalid Time' : date.toLocaleTimeString('en-IN')
//         } catch {
//             return 'Invalid Time'
//         }
//     }

//     if (!isOpen) return null

//     if (loading) return (
//         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
//             <TransparentLoader />
//         </div>
//     )

//     if (error) return (
//         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
//             <div className="bg-white rounded-lg p-6 max-w-md w-full">
//                 <div className="text-red-500 text-center">{error}</div>
//                 <button
//                     onClick={onClose}
//                     className="mt-4 w-full bg-gray-100 hover:bg-gray-200 py-2 rounded-lg transition-colors"
//                 >
//                     Close
//                 </button>
//             </div>
//         </div>
//     )

//     if (!booking) return (
//         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
//             <div className="bg-white rounded-lg p-6 max-w-md w-full">
//                 <div className="text-center">Booking not found</div>
//                 <button
//                     onClick={onClose}
//                     className="mt-4 w-full bg-gray-100 hover:bg-gray-200 py-2 rounded-lg transition-colors"
//                 >
//                     Close
//                 </button>
//             </div>
//         </div>
//     )

//     return (
//         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center p-4 overflow-y-auto z-50">
//             <div className="bg-gray-50 rounded-2xl shadow-xl max-w-6xl w-full my-8 max-h-[90vh] overflow-y-auto">
//                 {/* Modal Header */}
//                 <div className="sticky top-0 bg-gray-50 p-6 border-b flex justify-between items-center z-10">
//                     <div className="flex items-center gap-4">
//                         <button
//                             onClick={onClose}
//                             className="p-2 hover:bg-gray-100 rounded-full transition-all duration-200 hover:scale-105"
//                         >
//                             <X size={24} className="text-gray-600" />
//                         </button>
//                         <div>
//                             <h1 className="text-2xl font-bold text-gray-800">Booking #{booking.bookingref}</h1>
//                             <div className="flex items-center gap-2 mt-1">
//                                 {booking.activated !== undefined && (
//                                     <span
//                                         className={`px-2 py-1 rounded-full text-sm ${booking.activated ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
//                                             }`}
//                                     >
//                                         {booking.activated ? 'Active' : 'Upcoming'}
//                                     </span>
//                                 )}
//                                 {booking.createdAt && (
//                                     <span className="text-sm text-gray-500">Created {formatDate(booking.createdAt)}</span>
//                                 )}
//                             </div>
//                         </div>
//                     </div>
//                 </div>

//                 {/* Modal Content */}
//                 <div className="p-6">
//                     {/* Customer Card */}
//                     {booking.customer && (
//                         <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl shadow-lg p-6 mb-8 border border-gray-100">
//                             <div className="flex flex-col md:flex-row items-center gap-6">
//                                 {/* Customer Avatar */}
//                                 <div className="relative group">
//                                     {booking.customer.picture ? (
//                                         <img
//                                             src={`/uploads/${booking.customer.picture}`}
//                                             alt="Customer"
//                                             className="w-28 h-28 rounded-2xl object-cover border-4 border-white shadow-md transition-transform duration-300 group-hover:scale-105"
//                                         />
//                                     ) : (
//                                         <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-blue-200 to-purple-200 flex items-center justify-center text-4xl font-bold text-gray-600 border-4 border-white shadow-md transition-transform duration-300 group-hover:scale-105">
//                                             {booking.customer.name?.[0]?.toUpperCase() || '?'}
//                                         </div>
//                                     )}
//                                 </div>

//                                 {/* Customer Details */}
//                                 <div className="space-y-3 flex-1">
//                                     <div className="flex items-start justify-between gap-4">
//                                         <div>
//                                             <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
//                                                 <User className="text-blue-500" size={20} />
//                                                 {booking.customer.name || 'Unknown Customer'}
//                                             </h2>

//                                             <div className="flex flex-wrap items-center gap-4 mt-3">
//                                                 {booking.customer.phone && (
//                                                     <div className="flex items-center gap-2 text-gray-700">
//                                                         <div className="flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-md">
//                                                             <Phone className="text-blue-500" size={16} />
//                                                             <span className="text-md font-medium text-gray-500">Phone:</span>
//                                                             <span className="font-medium">{booking.customer.phone}</span>
//                                                         </div>
//                                                     </div>
//                                                 )}

//                                                 {booking.customer.companyName && (
//                                                     <div className="flex items-center gap-2 text-gray-700">
//                                                         <div className="flex items-center gap-1 bg-purple-50 px-2 py-1 rounded-md">
//                                                             <Building2 className="text-purple-500" size={16} />
//                                                             <span className="text-md font-medium text-gray-500">Company:</span>
//                                                             <span className="font-medium">{booking.customer.companyName}</span>
//                                                         </div>
//                                                     </div>
//                                                 )}

//                                                 {booking.customer.idNumber && (
//                                                     <div className="flex items-center gap-2 text-gray-700">
//                                                         <div className="flex items-center gap-1 bg-green-50 px-2 py-1 rounded-md">
//                                                             <IdCard className="text-green-500" size={16} />
//                                                             <span className="text-md font-medium text-gray-500">ID:</span>
//                                                             <span className="font-medium">{booking.customer.idNumber}</span>
//                                                         </div>
//                                                     </div>
//                                                 )}
//                                             </div>
//                                         </div>
//                                     </div>

//                                     {/* Additional Info */}
//                                     {booking.customer.address && (
//                                         <div className="flex items-start gap-2 text-gray-600 mt-2">
//                                             <div className="flex items-start gap-1 bg-rose-50 px-2 py-1 rounded-md">
//                                                 <MapPin className="flex-shrink-0 mt-0.5 text-rose-500" size={16} />
//                                                 <div>
//                                                     <span className="text-xs font-medium text-gray-500 block">Address:</span>
//                                                     <span className="text-sm">{booking.customer.address}</span>
//                                                 </div>
//                                             </div>
//                                         </div>
//                                     )}
//                                 </div>
//                             </div>
//                         </div>
//                     )}

//                     {/* Main Grid */}
//                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
//                         {/* Timeline Section */}
//                         <div className="lg:col-span-2 space-y-6">
//                             {/* Dates Card */}
//                             {(booking.checkIn || booking.checkOut) && (
//                                 <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-100">
//                                     <h3 className="text-lg font-semibold mb-6 flex items-center gap-2 text-gray-700">
//                                         <CalendarDays size={20} />
//                                         Booking Timeline
//                                     </h3>

//                                     <div className="flex items-center justify-between gap-4">
//                                         {/* Check-in Section */}
//                                         <div className="flex items-center gap-4 flex-1">
//                                             <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center shrink-0">
//                                                 <ArrowDownLeft size={24} className="text-green-600" />
//                                             </div>
//                                             <div>
//                                                 <p className="text-sm text-gray-500">Check-in</p>
//                                                 <p className="font-semibold">{formatDate(booking.checkIn)}</p>
//                                                 <p className="text-xs text-gray-500">{formatTime(booking.checkIn)}</p>
//                                             </div>
//                                         </div>

//                                         {/* Timeline Divider */}
//                                         {booking.bookingstatus === 0 ? (
//                                             <>
//                                                 <div className="flex flex-col items-center justify-center mx-4">
//                                                     <div className="w-8 border-t-2 border-dashed border-gray-200"></div>
//                                                     <span className="text-gray-400 text-sm mx-2">→</span>
//                                                     <div className="w-8 border-t-2 border-dashed border-gray-200"></div>
//                                                 </div>
//                                                 <div className="flex items-center gap-4 flex-1">
//                                                     <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
//                                                         <ArrowUpRight size={24} className="text-red-600" />
//                                                     </div>
//                                                     <div>
//                                                         <p className="text-sm text-gray-500">Check-out</p>
//                                                         <p className="font-semibold">{formatDate(booking.checkOut)}</p>
//                                                         <p className="text-xs text-gray-500">{formatTime(booking.checkOut)}</p>
//                                                     </div>
//                                                 </div>
//                                             </>
//                                         ) : null}
//                                     </div>
//                                 </div>
//                             )}

//                             {/* Rooms Section */}
//                             {booking.bookedRooms && booking.bookedRooms.length > 0 && (
//                                 <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-100">
//                                     <h3 className="text-lg font-semibold mb-6 flex items-center gap-2 text-gray-700">
//                                         <DoorOpen size={20} />
//                                         Booked Rooms ({booking.bookedRooms.length})
//                                     </h3>
//                                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                                         {booking.bookedRooms.map((room, index) => (
//                                             <div
//                                                 key={index}
//                                                 className="border rounded-xl p-4 hover:shadow-lg transition-all duration-200 group relative"
//                                             >
//                                                 <div className="flex items-start gap-4">
//                                                     <div className="w-16 h-16 bg-gray-100 rounded-lg overflow-hidden">
//                                                         {room.image && (
//                                                             <img
//                                                                 src={`/rooms/${room.image}`}
//                                                                 className="w-full h-full object-cover"
//                                                                 alt={room.roomName || 'Room'}
//                                                             />
//                                                         )}
//                                                     </div>
//                                                     <div className="flex-1">
//                                                         <h4 className="font-bold text-gray-800 group-hover:text-blue-600 transition">
//                                                             {room.roomName || 'Room'} ({room.roomNumber || 'N/A'})
//                                                         </h4>
//                                                         <p className="text-sm text-gray-500 mb-2">
//                                                             {room.floor || 'Floor N/A'} • Max {room.maxOccupancy || 0} guests
//                                                         </p>
//                                                         <div className="flex flex-wrap gap-2">
//                                                             <span
//                                                                 className={`px-2 py-1 rounded-full text-xs ${room.acSelected ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}
//                                                             >
//                                                                 {room.acSelected ? 'AC' : 'Non-AC'}
//                                                             </span>
//                                                             <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
//                                                                 Adults: {room.adults || 0}
//                                                             </span>
//                                                             <span className="px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-700">
//                                                                 Children: {room.children || 0}
//                                                             </span>
//                                                             {(room.extraBed || 0) !== 0 && (
//                                                                 <span className="px-2 py-1 rounded-full text-xs bg-pink-100 text-pink-700">
//                                                                     Extra Bed (+₹{room.extraBedPrice || 0})
//                                                                 </span>
//                                                             )}
//                                                         </div>
//                                                     </div>
//                                                 </div>
//                                                 <div className="mt-3 pt-3 border-t border-gray-100">
//                                                     <div className="flex justify-between items-center text-sm">
//                                                         <span className="text-gray-500">Total Price</span>
//                                                         <span className="font-semibold">₹{room.price || 0}</span>
//                                                     </div>
//                                                 </div>
//                                             </div>
//                                         ))}
//                                     </div>
//                                 </div>
//                             )}
//                         </div>

//                         {/* Sidebar */}
//                         <div className="space-y-6">
//                             {/* Booking Summary */}
//                             <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-100">
//                                 <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-gray-700">
//                                     <ClipboardList size={20} />
//                                     Booking Summary
//                                 </h3>
//                                 <div className="space-y-3">
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-gray-600">Booking Type:</span>
//                                         <span className="font-medium">{booking.bookingType?.name || 'N/A'}</span>
//                                     </div>
//                                     {booking.purposeOfVisit && (
//                                         <div className="flex justify-between items-center">
//                                             <span className="text-gray-600">Purpose:</span>
//                                             <span className="font-medium">{booking.purposeOfVisit.name}</span>
//                                         </div>
//                                     )}
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-gray-600">Arrival From:</span>
//                                         <span className="font-medium">{booking.arriveFrom || 'N/A'}</span>
//                                     </div>
//                                 </div>
//                             </div>

//                             {/* Payment Summary */}
//                             <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-100">
//                                 <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-gray-700">
//                                     <CreditCard size={20} />
//                                     Payment Summary
//                                 </h3>
//                                 <div className="space-y-4">
//                                     <div className="space-y-3">
//                                         <div className="flex justify-between items-center">
//                                             <span className="text-gray-600">Amount Paid:</span>
//                                             <span className={`font-medium ${(booking.advance || 0) > 0 ? 'text-green-600' : 'text-gray-500'}`}>
//                                                 ₹{booking.advance || 0}
//                                             </span>
//                                         </div>
//                                     </div>

//                                     {booking.payments && booking.payments.length > 0 && (
//                                         <div className="mt-4 border rounded-lg overflow-hidden">
//                                             <div className="bg-gray-50 p-3 border-b">
//                                                 <h3 className="font-medium text-gray-700">Payment History</h3>
//                                             </div>

//                                             <div className="divide-y">
//                                                 {booking.payments.map(payment => (
//                                                     <div key={payment.id} className="p-3">
//                                                         <div className="flex justify-between items-start">
//                                                             <div>
//                                                                 <p className="font-medium">₹{payment.amount}</p>
//                                                                 <p className="text-sm text-gray-500 mt-1">
//                                                                     {payment.method === 0 ? '💵 Cash' : payment.method === 1 ? '💳 Card' : '🌐 Online'}
//                                                                 </p>
//                                                             </div>
//                                                             <div className="text-right">
//                                                                 <p className="text-sm text-gray-500">{formatDate(payment.date)}</p>
//                                                                 {payment.transactionid && (
//                                                                     <p className="text-xs text-gray-400 mt-1">Ref: {payment.transactionid}</p>
//                                                                 )}
//                                                             </div>
//                                                         </div>
//                                                         {payment.note && <p className="text-sm text-gray-600 mt-2">Note: {payment.note}</p>}
//                                                     </div>
//                                                 ))}
//                                             </div>
//                                         </div>
//                                     )}

//                                     {(booking.advance || 0) > 0 && booking.createdAt && (
//                                         <div className="mt-4 bg-blue-50 p-3 rounded-lg flex items-center gap-3">
//                                             <CheckCircle2 size={18} className="text-blue-600" />
//                                             <span className="text-sm text-blue-700">Amount paid on {formatDate(booking.createdAt)}</span>
//                                         </div>
//                                     )}
//                                 </div>
//                             </div>
//                         </div>
//                     </div>
//                 </div>

//                 {/* Modal Footer */}
//                 <div className="sticky bottom-0 bg-gray-50 p-4 border-t flex justify-end gap-3">
//                     <button
//                         onClick={onClose}
//                         className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
//                     >
//                         Close
//                     </button>
//                 </div>
//             </div>
//         </div>
//     )
// }


'use client'

import { useEffect, useState } from 'react'
import { TransparentLoader } from '@/components/transparent'
import {
    ArrowDownLeft,
    ArrowUpRight,
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    CreditCard,
    DoorOpen,
    X,
    User,
    Phone,
    Building2,
    IdCard,
    MapPin,
    Wallet,
    Landmark,
    Globe,
    Hash,
    StickyNote,
    Bed,
    Users,
    Baby,
    Snowflake,
    Sun,
    IndianRupee,
    Clock,
    Briefcase,
    Navigation
} from 'lucide-react'

interface Booking {
    bookingref: string
    activated?: boolean
    createdAt?: string
    checkIn?: string
    checkOut?: string
    bookingstatus: number
    advance?: number
    bookingType?: { name: string }
    purposeOfVisit?: { name: string }
    arriveFrom?: string
    customer?: {
        picture?: string
        name: string
        phone?: string
        companyName?: string
        idNumber?: string
        address?: string
    }
    bookedRooms?: Array<{
        roomName?: string
        roomNumber?: string
        floor?: string
        maxOccupancy?: number
        image?: string
        acSelected?: boolean
        adults?: number
        children?: number
        extraBed?: number
        extraBedPrice?: number
        price?: number
    }>
    payments?: Array<{
        id: number
        amount: number
        method: number
        date: string
        transactionid?: string
        note?: string
    }>
}

interface BookingModalProps {
    isOpen: boolean
    onClose: () => void
    bookingId: string
}

const STATUS_MAP: Record<number, { label: string; classes: string; dot: string }> = {
    0: { label: 'Checked Out', classes: 'bg-blue-50 text-blue-700 ring-blue-200', dot: 'bg-blue-500' },
    1: { label: 'Checked In', classes: 'bg-green-50 text-green-700 ring-green-200', dot: 'bg-green-500' },
    2: { label: 'Advance', classes: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
    3: { label: 'Cancelled', classes: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-500' }
}

const PAYMENT_METHODS: Record<number, { label: string; icon: React.ReactNode; classes: string }> = {
    0: { label: 'Cash', icon: <Wallet size={14} />, classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
    1: { label: 'Card', icon: <Landmark size={14} />, classes: 'bg-blue-50 text-blue-700 ring-blue-200' },
    2: { label: 'Online', icon: <Globe size={14} />, classes: 'bg-purple-50 text-purple-700 ring-purple-200' }
}

export default function BookingModal({ isOpen, onClose, bookingId }: BookingModalProps) {
    const [booking, setBooking] = useState<Booking | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        const fetchBooking = async () => {
            try {
                if (!bookingId) return
                setLoading(true)
                const response = await fetch(`/api/booking/details?id=${bookingId}`)
                if (!response.ok) throw new Error('Failed to fetch booking')
                const data = await response.json()
                setBooking(data)
            } catch (err) {
                console.error('Error:', err)
                setError('Failed to load booking details')
            } finally {
                setLoading(false)
            }
        }
        if (isOpen) fetchBooking()
    }, [isOpen, bookingId])

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'N/A'
        try {
            const date = new Date(dateString)
            return isNaN(date.getTime())
                ? 'Invalid Date'
                : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        } catch {
            return 'Invalid Date'
        }
    }

    const formatTime = (dateString?: string) => {
        if (!dateString) return 'N/A'
        try {
            const date = new Date(dateString)
            return isNaN(date.getTime())
                ? 'Invalid Time'
                : date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
        } catch {
            return 'Invalid Time'
        }
    }

    if (!isOpen) return null

    /* ---------- Loading / Error / Empty states ---------- */
    if (loading)
        return (
            <div className='fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50'>
                <TransparentLoader />
            </div>
        )

    if (error)
        return (
            <div className='fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4'>
                <div className='bg-white rounded-xl p-6 max-w-md w-full shadow-xl'>
                    <div className='text-red-500 text-center font-medium'>{error}</div>
                    <button
                        onClick={onClose}
                        className='mt-4 w-full bg-gray-100 hover:bg-gray-200 py-2 rounded-lg transition-colors'
                    >
                        Close
                    </button>
                </div>
            </div>
        )

    if (!booking)
        return (
            <div className='fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4'>
                <div className='bg-white rounded-xl p-6 max-w-md w-full shadow-xl'>
                    <div className='text-center text-gray-600'>Booking not found</div>
                    <button
                        onClick={onClose}
                        className='mt-4 w-full bg-gray-100 hover:bg-gray-200 py-2 rounded-lg transition-colors'
                    >
                        Close
                    </button>
                </div>
            </div>
        )

    const status = STATUS_MAP[booking.bookingstatus] || {
        label: 'Unknown',
        classes: 'bg-gray-50 text-gray-700 ring-gray-200',
        dot: 'bg-gray-500'
    }

    const totalRooms = booking.bookedRooms?.length || 0
    const totalPayments = booking.payments?.reduce((sum, p) => sum + Number(p.amount || 0), 0) || 0

    return (
        <div className='fixed inset-0 bg-black/40 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto z-50'>
            <div className='bg-gray-50 rounded-2xl shadow-2xl max-w-6xl w-full my-8 max-h-[92vh] overflow-y-auto'>

                {/* ================= HEADER ================= */}
                <div className='sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-200 px-6 py-4 rounded-t-2xl'>
                    <div className='flex items-start justify-between gap-4'>
                        <div className='flex items-start gap-3'>
                            <button
                                onClick={onClose}
                                className='p-2 hover:bg-gray-100 rounded-full transition-colors mt-0.5'
                                aria-label='Close'
                            >
                                <X size={20} className='text-gray-600' />
                            </button>
                            <div>
                                <div className='flex items-center gap-3 flex-wrap'>
                                    <h1 className='text-xl sm:text-2xl font-bold text-gray-900 tracking-tight'>
                                        Booking #{booking.bookingref}
                                    </h1>
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ${status.classes}`}
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                                        {status.label}
                                    </span>
                                </div>
                                {booking.createdAt && (
                                    <p className='text-sm text-gray-500 mt-1 flex items-center gap-1.5'>
                                        <Clock size={14} />
                                        Created on {formatDate(booking.createdAt)}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* ================= QUICK SUMMARY STRIP ================= */}
                <div className='px-6 pt-6'>
                    <div className='grid grid-cols-2 md:grid-cols-4 gap-3'>
                        <SummaryTile
                            icon={<CalendarDays size={18} className='text-blue-600' />}
                            label='Check-In'
                            value={formatDate(booking.checkIn)}
                            sub={formatTime(booking.checkIn)}
                            accent='bg-blue-50'
                        />
                        <SummaryTile
                            icon={<CalendarDays size={18} className='text-purple-600' />}
                            label='Check-Out'
                            value={booking.bookingstatus === 0 ? formatDate(booking.checkOut) : '—'}
                            sub={booking.bookingstatus === 0 ? formatTime(booking.checkOut) : 'Not checked out'}
                            accent='bg-purple-50'
                        />
                        <SummaryTile
                            icon={<Bed size={18} className='text-green-600' />}
                            label='Rooms'
                            value={String(totalRooms)}
                            sub={totalRooms === 1 ? 'room booked' : 'rooms booked'}
                            accent='bg-green-50'
                        />
                        <SummaryTile
                            icon={<IndianRupee size={18} className='text-amber-600' />}
                            label='Amount Paid'
                            value={`₹${totalPayments.toLocaleString('en-IN')}`}
                            sub={booking.advance ? `Advance ₹${booking.advance}` : 'Total received'}
                            accent='bg-amber-50'
                        />
                    </div>
                </div>

                {/* ================= MAIN CONTENT ================= */}
                <div className='p-6 grid grid-cols-1 lg:grid-cols-3 gap-6'>

                    {/* ========== LEFT / MAIN COLUMN ========== */}
                    <div className='lg:col-span-2 space-y-6'>

                        {/* Guest Information */}
                        {booking.customer && (
                            <Card
                                title='Guest Information'
                                icon={<User size={18} className='text-blue-600' />}
                            >
                                <div className='flex flex-col sm:flex-row gap-5'>
                                    <div className='shrink-0'>
                                        {booking.customer.picture ? (
                                            <img
                                                src={`/uploads/${booking.customer.picture}`}
                                                alt={booking.customer.name}
                                                className='w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover border-2 border-white shadow-sm'
                                            />
                                        ) : (
                                            <div className='w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center text-3xl font-bold text-blue-600 border-2 border-white shadow-sm'>
                                                {booking.customer.name?.[0]?.toUpperCase() || '?'}
                                            </div>
                                        )}
                                    </div>

                                    <div className='flex-1 min-w-0 space-y-3'>
                                        <div>
                                            <h4 className='text-lg font-bold text-gray-900 truncate'>
                                                {booking.customer.name || 'Unknown Customer'}
                                            </h4>
                                        </div>

                                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-2.5'>
                                            {booking.customer.phone && (
                                                <InfoRow icon={<Phone size={14} />} label='Phone' value={booking.customer.phone} />
                                            )}
                                            {booking.customer.companyName && (
                                                <InfoRow
                                                    icon={<Building2 size={14} />}
                                                    label='Company'
                                                    value={booking.customer.companyName}
                                                />
                                            )}
                                            {booking.customer.idNumber && (
                                                <InfoRow icon={<IdCard size={14} />} label='ID Number' value={booking.customer.idNumber} />
                                            )}
                                            {booking.arriveFrom && (
                                                <InfoRow
                                                    icon={<Navigation size={14} />}
                                                    label='Arriving From'
                                                    value={booking.arriveFrom}
                                                />
                                            )}
                                        </div>

                                        {booking.customer.address && (
                                            <div className='flex items-start gap-2 bg-gray-50 rounded-lg p-3 text-sm'>
                                                <MapPin size={16} className='text-rose-500 mt-0.5 shrink-0' />
                                                <div>
                                                    <p className='text-xs font-medium text-gray-500 uppercase tracking-wide mb-0.5'>
                                                        Address
                                                    </p>
                                                    <p className='text-gray-700'>{booking.customer.address}</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </Card>
                        )}

                        {/* Stay Details */}
                        <Card title='Stay Details' icon={<ClipboardList size={18} className='text-blue-600' />}>
                            {/* Timeline */}
                            <div className='flex flex-col sm:flex-row items-stretch sm:items-center gap-3'>
                                <div className='flex-1 flex items-center gap-3 p-3 rounded-lg bg-green-50/60 border border-green-100'>
                                    <div className='w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center shrink-0'>
                                        <ArrowDownLeft size={20} className='text-green-600' />
                                    </div>
                                    <div>
                                        <p className='text-xs font-medium text-green-700 uppercase tracking-wide'>Check-In</p>
                                        <p className='font-semibold text-gray-900'>{formatDate(booking.checkIn)}</p>
                                        <p className='text-xs text-gray-500'>{formatTime(booking.checkIn)}</p>
                                    </div>
                                </div>

                                <div className='hidden sm:flex items-center justify-center px-2'>
                                    <ArrowUpRight size={18} className='text-gray-300' />
                                </div>

                                <div className='flex-1 flex items-center gap-3 p-3 rounded-lg bg-purple-50/60 border border-purple-100'>
                                    <div className='w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center shrink-0'>
                                        <ArrowUpRight size={20} className='text-purple-600' />
                                    </div>
                                    <div>
                                        <p className='text-xs font-medium text-purple-700 uppercase tracking-wide'>Check-Out</p>
                                        <p className='font-semibold text-gray-900'>
                                            {booking.bookingstatus === 0 ? formatDate(booking.checkOut) : 'Not checked out'}
                                        </p>
                                        <p className='text-xs text-gray-500'>
                                            {booking.bookingstatus === 0 ? formatTime(booking.checkOut) : '—'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Booking meta */}
                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5'>
                                <MetaTile
                                    icon={<Briefcase size={14} />}
                                    label='Booking Type'
                                    value={booking.bookingType?.name || 'N/A'}
                                />
                                {booking.purposeOfVisit && (
                                    <MetaTile
                                        icon={<ClipboardList size={14} />}
                                        label='Purpose of Visit'
                                        value={booking.purposeOfVisit.name}
                                    />
                                )}
                            </div>
                        </Card>

                        {/* Rooms */}
                        {booking.bookedRooms && booking.bookedRooms.length > 0 && (
                            <Card
                                title={`Booked Rooms (${booking.bookedRooms.length})`}
                                icon={<DoorOpen size={18} className='text-blue-600' />}
                            >
                                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                                    {booking.bookedRooms.map((room, index) => (
                                        <div
                                            key={index}
                                            className='border border-gray-200 rounded-xl overflow-hidden hover:border-blue-300 hover:shadow-md transition-all bg-white'
                                        >
                                            {/* Room image */}
                                            <div className='h-32 bg-gray-100 relative'>
                                                {room.image ? (
                                                    <img
                                                        src={`/rooms/${room.image}`}
                                                        alt={room.roomName || 'Room'}
                                                        className='w-full h-full object-cover'
                                                    />
                                                ) : (
                                                    <div className='w-full h-full flex items-center justify-center text-gray-300'>
                                                        <Bed size={40} />
                                                    </div>
                                                )}
                                                <div className='absolute top-2 left-2'>
                                                    <span className='px-2 py-0.5 rounded-md text-xs font-semibold bg-white/90 backdrop-blur text-gray-700 shadow-sm'>
                                                        Room {index + 1}
                                                    </span>
                                                </div>
                                                <div className='absolute top-2 right-2'>
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold shadow-sm ${room.acSelected
                                                            ? 'bg-blue-500 text-white'
                                                            : 'bg-white/90 backdrop-blur text-gray-700'
                                                            }`}
                                                    >
                                                        {room.acSelected ? <Snowflake size={12} /> : <Sun size={12} />}
                                                        {room.acSelected ? 'AC' : 'Non-AC'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className='p-4'>
                                                <div className='flex items-start justify-between gap-2 mb-2'>
                                                    <div>
                                                        <h4 className='font-bold text-gray-900'>
                                                            {room.roomName || 'Room'}{' '}
                                                            <span className='text-gray-500 font-medium'>
                                                                ({room.roomNumber || 'N/A'})
                                                            </span>
                                                        </h4>
                                                        <p className='text-xs text-gray-500 mt-0.5'>
                                                            {room.floor || 'Floor N/A'} • Max {room.maxOccupancy || 0} guests
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className='flex flex-wrap gap-1.5 mb-3'>
                                                    <Chip icon={<Users size={12} />} label={`${room.adults || 0} Adults`} />
                                                    <Chip icon={<Baby size={12} />} label={`${room.children || 0} Children`} />
                                                    {(room.extraBed || 0) > 0 && (
                                                        <Chip
                                                            icon={<Bed size={12} />}
                                                            label={`${room.extraBed} Extra Bed${(room.extraBed || 0) > 1 ? 's' : ''}`}
                                                            accent
                                                        />
                                                    )}
                                                </div>

                                                <div className='flex justify-between items-center pt-3 border-t border-gray-100'>
                                                    <span className='text-xs text-gray-500 uppercase tracking-wide'>Total Price</span>
                                                    <span className='font-bold text-gray-900 text-lg'>
                                                        ₹{Number(room.price || 0).toLocaleString('en-IN')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>

                    {/* ========== SIDEBAR ========== */}
                    <div className='space-y-6'>
                        {/* Payment Summary */}
                        <Card title='Payment Summary' icon={<CreditCard size={18} className='text-blue-600' />}>
                            <div className='space-y-3'>
                                <div className='flex justify-between items-center p-3 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 border border-green-100'>
                                    <div>
                                        <p className='text-xs font-medium text-green-700 uppercase tracking-wide'>Amount Paid</p>
                                        <p className='text-xl font-bold text-green-700 mt-0.5'>
                                            ₹{totalPayments.toLocaleString('en-IN')}
                                        </p>
                                    </div>
                                    <CheckCircle2 size={28} className='text-green-500' />
                                </div>

                                {booking.advance !== undefined && booking.advance > 0 && (
                                    <div className='flex justify-between items-center text-sm'>
                                        <span className='text-gray-600'>Advance</span>
                                        <span className='font-semibold text-gray-800'>
                                            ₹{Number(booking.advance).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Payment History */}
                            {booking.payments && booking.payments.length > 0 && (
                                <div className='mt-5'>
                                    <h4 className='text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5'>
                                        <Hash size={14} className='text-gray-500' />
                                        Payment History ({booking.payments.length})
                                    </h4>
                                    <div className='space-y-2'>
                                        {booking.payments.map(payment => {
                                            const method = PAYMENT_METHODS[payment.method] || PAYMENT_METHODS[0]
                                            return (
                                                <div
                                                    key={payment.id}
                                                    className='rounded-lg border border-gray-200 p-3 hover:border-gray-300 transition-colors'
                                                >
                                                    <div className='flex justify-between items-start gap-2'>
                                                        <div className='min-w-0'>
                                                            <p className='font-bold text-gray-900'>
                                                                ₹{Number(payment.amount).toLocaleString('en-IN')}
                                                            </p>
                                                            <span
                                                                className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-xs font-medium ring-1 ${method.classes}`}
                                                            >
                                                                {method.icon}
                                                                {method.label}
                                                            </span>
                                                        </div>
                                                        <div className='text-right shrink-0'>
                                                            <p className='text-xs text-gray-500'>{formatDate(payment.date)}</p>
                                                            <p className='text-xs text-gray-400'>{formatTime(payment.date)}</p>
                                                        </div>
                                                    </div>
                                                    {payment.transactionid && (
                                                        <div className='mt-2 pt-2 border-t border-gray-100 flex items-center gap-1.5 text-xs text-gray-500'>
                                                            <Hash size={11} />
                                                            <span className='truncate'>Ref: {payment.transactionid}</span>
                                                        </div>
                                                    )}
                                                    {payment.note && (
                                                        <div className='mt-2 flex items-start gap-1.5 text-xs text-gray-600 bg-gray-50 rounded px-2 py-1.5'>
                                                            <StickyNote size={11} className='mt-0.5 shrink-0' />
                                                            <span>{payment.note}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </Card>
                    </div>
                </div>

                {/* ================= FOOTER ================= */}
                <div className='sticky bottom-0 bg-white border-t border-gray-200 px-6 py-3 flex justify-end gap-2 rounded-b-2xl'>
                    <button
                        onClick={onClose}
                        className='px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors'
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    )
}

/* ---------- Small reusable sub-components ---------- */

function Card({
    title,
    icon,
    children
}: {
    title: string
    icon: React.ReactNode
    children: React.ReactNode
}) {
    return (
        <div className='bg-white rounded-2xl shadow-sm border border-gray-100 p-5'>
            <div className='flex items-center gap-2 mb-4 pb-3 border-b border-gray-100'>
                {icon}
                <h3 className='font-semibold text-gray-900 text-base'>{title}</h3>
            </div>
            {children}
        </div>
    )
}

function SummaryTile({
    icon,
    label,
    value,
    sub,
    accent
}: {
    icon: React.ReactNode
    label: string
    value: string
    sub?: string
    accent: string
}) {
    return (
        <div className='bg-white rounded-xl shadow-sm border border-gray-100 p-3.5 flex items-start gap-3'>
            <div className={`w-9 h-9 rounded-lg ${accent} flex items-center justify-center shrink-0`}>
                {icon}
            </div>
            <div className='min-w-0'>
                <p className='text-[10px] font-semibold text-gray-500 uppercase tracking-wider'>{label}</p>
                <p className='font-bold text-gray-900 text-sm truncate'>{value}</p>
                {sub && <p className='text-xs text-gray-500 truncate'>{sub}</p>}
            </div>
        </div>
    )
}

function InfoRow({
    icon,
    label,
    value
}: {
    icon: React.ReactNode
    label: string
    value: string
}) {
    return (
        <div className='flex items-start gap-2 text-sm'>
            <span className='text-gray-400 mt-0.5 shrink-0'>{icon}</span>
            <div className='min-w-0'>
                <p className='text-xs font-medium text-gray-500 uppercase tracking-wide'>{label}</p>
                <p className='text-gray-800 font-medium truncate'>{value}</p>
            </div>
        </div>
    )
}

function MetaTile({
    icon,
    label,
    value
}: {
    icon: React.ReactNode
    label: string
    value: string
}) {
    return (
        <div className='flex items-center gap-2 p-2.5 rounded-lg bg-gray-50'>
            <span className='text-gray-500 shrink-0'>{icon}</span>
            <div className='min-w-0'>
                <p className='text-xs text-gray-500'>{label}</p>
                <p className='text-sm font-semibold text-gray-800 truncate'>{value}</p>
            </div>
        </div>
    )
}

function Chip({
    icon,
    label,
    accent = false
}: {
    icon?: React.ReactNode
    label: string
    accent?: boolean
}) {
    return (
        <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${accent ? 'bg-pink-50 text-pink-700 ring-1 ring-pink-200' : 'bg-gray-100 text-gray-700'
                }`}
        >
            {icon}
            {label}
        </span>
    )
}
