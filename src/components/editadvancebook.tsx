// "use client"
// import { useState, useEffect } from 'react';
// import { useForm } from 'react-hook-form';
// import {
//     X, Wallet, CreditCard, RotateCcw, CheckCircle, AlertCircle,
//     User, Phone, MapPin, Calendar, Home, Bed, Plus, Trash2,
//     RefreshCw, Search, Snowflake, Sun, ArrowRight, Save, Loader2
// } from 'lucide-react'; 
// import { toast } from 'react-toastify';

// type Booking = {
//     id: number;
//     bookingref: string;
//     customerName: string;
//     customerPhone: string;
//     date: string;
//     rooms: number;
//     status: number;
//     isadvance: boolean;
//     isonline: boolean;
//     customerId: number;
//     bookingstatus: number;
//     arriveFrom?: string;
//     bookedRooms?: BookedRoom[];
//     payments?: {
//         amount: string;
//         method: number;
//         bankAccountId?: number;
//         transactionid?: string;
//     }[];
// };

// type BookedRoom = {
//     id: number | null;
//     roomId: number | null;
//     checkIn: string;
//     checkOut: string;
//     isCheckIn: boolean;
//     adults: number;
//     children: number;
//     extraBeds: number;
//     isAc: boolean;
//     bookedPrice: number;
//     room: Room | null;
// };

// type Room = {
//     id: number;
//     roomNumber: string;
//     acPrice: number;
//     online_acPrice: number;
//     online_nonAcPrice: number;
//     nonAcPrice: number;
//     type: { id: number; name: string };
//     floor: { id: number; name: string };
// };

// type Customer = {
//     id: number;
//     name: string;
//     phoneNumber: string;
// }

// type RoomChange = {
//     bookingRoomId: number;
//     oldRoomId: number;
//     newRoomId: number;
//     newBookedPrice: number;
// };

// type EditBookingModalProps = {
//     booking: Booking;
//     onClose: () => void;
// };

// const paymentMethods = [
//     { id: 0, name: 'Cash', icon: '💵' },
//     { id: 1, name: 'Card', icon: '💳' },
//     { id: 2, name: 'Online', icon: '🌐' }
// ];

// const statusInfo: any = {
//     0: { text: 'Checked Out', icon: <CheckCircle className='w-4 h-4' />, color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
//     1: { text: 'Checked In', icon: <AlertCircle className='w-4 h-4' />, color: 'bg-blue-100 text-blue-800 border-blue-200' },
//     2: { text: 'Advance', icon: <Wallet className='w-4 h-4' />, color: 'bg-amber-100 text-amber-800 border-amber-200' }
// };

// export const EditAdvanceBookingModal = ({ booking, onClose }: EditBookingModalProps) => {
//     const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
//     const [showSuggestions, setShowSuggestions] = useState(false);
//     const [hasSelected, setHasSelected] = useState(false);
//     const [phoneInputTouched, setPhoneInputTouched] = useState(false);
//     const [paymentMethod, setPaymentMethods] = useState([]);
//     const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
//     const [bookedRooms, setBookedRooms] = useState<BookedRoom[]>([]);
//     const [roomChanges, setRoomChanges] = useState<RoomChange[]>([]);
//     const [showRoomSelector, setShowRoomSelector] = useState<{ [key: number]: boolean }>({});
//     const [isOnline, setIsOnline] = useState(booking.isonline || false);
//     const [isLoading, setIsLoading] = useState(true);
//     const [isSubmitting, setIsSubmitting] = useState(false);

//     function toISTLocalDatetime(dateString: string) {
//         const date = new Date(dateString);
//         const istOffset = 5.5 * 60;
//         const istDate = new Date(date.getTime() + istOffset * 60000);
//         return istDate.toISOString().slice(0, 16);
//     }

//     const { register, handleSubmit, reset, watch, setValue } = useForm({
//         defaultValues: {
//             customerName: booking.customerName,
//             customerPhone: booking.customerPhone,
//             checkIn: toISTLocalDatetime(booking.date),
//             numberOfRooms: booking.rooms,
//             amount: booking.payments?.[0]?.amount || '',
//             method: booking.payments?.[0]?.method?.toString() || '0',
//             bank: booking.payments?.[0]?.bankAccountId?.toString() || '0',
//             transaction: booking.payments?.[0]?.transactionid || '',
//             arriveFrom: booking.arriveFrom || ''
//         }
//     });

//     const phoneNumber = watch('customerPhone');
//     const numberOfRooms = watch('numberOfRooms');

//     useEffect(() => {
//         const fetchData = async () => {
//             try {
//                 setIsLoading(true);

//                 // Fetch booking details with rooms
//                 const bookingResponse = await fetch(`/api/bookings?id=${booking.id}`);
//                 if (!bookingResponse.ok) throw new Error('Failed to fetch booking details');
//                 const bookingData = await bookingResponse.json();

//                 // Fetch bank list
//                 const bankResponse = await fetch(`/api/payments/banklist`);
//                 const bankData = await bankResponse.json();
//                 setPaymentMethods(bankData.data);

//                 // Fetch available rooms
//                 const roomsResponse = await fetch('/api/bookings', {
//                     method: 'POST',
//                     headers: {
//                         'Content-Type': 'application/json',
//                         'Authorization': `Bearer ${localStorage.getItem('token')}`
//                     },
//                     body: JSON.stringify({
//                         action: 'GET_AVAILABLE_ROOMS',
//                         checkIn: bookingData.date
//                     })
//                 });

//                 if (!roomsResponse.ok) throw new Error('Failed to fetch available rooms');
//                 const roomsData = await roomsResponse.json();
//                 setAvailableRooms(roomsData.availableRooms);

//                 // Initialize booked rooms
//                 if (bookingData.bookedRooms && bookingData.bookedRooms.length > 0) {
//                     setBookedRooms(bookingData.bookedRooms.map((room: any) => ({
//                         ...room,
//                         checkIn: toISTLocalDatetime(room.checkIn),
//                         checkOut: toISTLocalDatetime(room.checkOut)
//                     })));
//                 } else {
//                     // Initialize empty rooms if none exist
//                     const emptyRooms = Array.from({ length: booking.rooms }, () => ({
//                         id: null,
//                         roomId: null,
//                         checkIn: toISTLocalDatetime(booking.date),
//                         checkOut: toISTLocalDatetime(new Date(new Date(booking.date).getTime() + 24 * 60 * 60 * 1000).toISOString()),
//                         adults: 1,
//                         children: 0,
//                         extraBeds: 0,
//                         isCheckIn: false,
//                         isAc: false,
//                         bookedPrice: 0,
//                         room: null
//                     }));
//                     setBookedRooms(emptyRooms);
//                 }

//                 // Reset form
//                 reset({
//                     customerName: bookingData.customerName || booking.customerName,
//                     customerPhone: bookingData.customerPhone || booking.customerPhone,
//                     checkIn: toISTLocalDatetime(bookingData.date),
//                     numberOfRooms: bookingData.rooms,
//                     amount: booking.payments?.[0]?.amount || '',
//                     method: booking.payments?.[0]?.method?.toString() || '0',
//                     bank: booking.payments?.[0]?.bankAccountId?.toString() || '0',
//                     transaction: booking.payments?.[0]?.transactionid || '',
//                     arriveFrom: bookingData.arriveFrom || ''
//                 });

//                 setPhoneInputTouched(false);
//                 setHasSelected(false);
//                 setShowSuggestions(false);
//             } catch (error) {
//                 console.error('Error fetching data:', error);
//                 toast.error('Failed to load booking details');
//             } finally {
//                 setIsLoading(false);
//             }
//         };

//         fetchData();
//     }, [booking, reset]);

//     const selectCustomer = (customer: Customer) => {
//         setValue('customerName', customer.name);
//         setValue('customerPhone', customer.phoneNumber);
//         setHasSelected(true);
//         setShowSuggestions(false);
//         setPhoneInputTouched(false);
//     };

//     const searchCustomerByPhone = async (phone: string) => {
//         if (phone.length < 3 || hasSelected || !phoneInputTouched) {
//             setCustomerSuggestions([]);
//             setShowSuggestions(false);
//             return;
//         }

//         try {
//             const res = await fetch(`/api/customers/search?phone=${phone}`);
//             const data = await res.json();
//             setCustomerSuggestions(data);
//             setShowSuggestions(data.length > 0);
//         } catch (error) {
//             console.error('Failed to fetch customers', error);
//         }
//     };

//     useEffect(() => {
//         if (!phoneNumber || phoneNumber.length < 10 || !phoneInputTouched) {
//             if (phoneInputTouched && phoneNumber && phoneNumber.length < 10) {
//                 setHasSelected(false);
//             }
//             return;
//         }

//         const debounceTimeout = setTimeout(() => {
//             searchCustomerByPhone(phoneNumber);
//             setHasSelected(false);
//         }, 300);

//         return () => clearTimeout(debounceTimeout);
//     }, [phoneNumber, phoneInputTouched]);

//     const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//         setPhoneInputTouched(true);
//     };

//     // Add room function
//     const addRoom = () => {
//         const newRoom: BookedRoom = {
//             id: null,
//             roomId: null,
//             checkIn: toISTLocalDatetime(new Date().toISOString()),
//             checkOut: toISTLocalDatetime(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()),
//             adults: 1,
//             isCheckIn: false,
//             children: 0,
//             extraBeds: 0,
//             isAc: false,
//             bookedPrice: 0,
//             room: null
//         };

//         setBookedRooms(prev => [...prev, newRoom]);
//         setValue('numberOfRooms', bookedRooms.length + 1);
//         toast.success('Room added successfully');
//     };

//     // Remove room function
//     const removeRoom = (index: number) => {
//         if (bookedRooms.length <= 1) {
//             toast.error('At least one room is required');
//             return;
//         }

//         const updatedRooms = bookedRooms.filter((_, i) => i !== index);
//         setBookedRooms(updatedRooms);
//         setValue('numberOfRooms', updatedRooms.length);
//         toast.success('Room removed successfully');
//     };

//     // Handle room property changes
//     const handleRoomChange = (index: number, field: string, value: any) => {
//         const updatedRooms = [...bookedRooms];

//         if (field === 'isAc') {
//             const room = availableRooms.find(r => r.id === updatedRooms[index].roomId) || updatedRooms[index].room;
//             let price = 0;

//             if (isOnline) {
//                 price = value ? room?.online_acPrice || 0 : room?.online_nonAcPrice || 0;
//             } else {
//                 price = value ? room?.acPrice || 0 : room?.nonAcPrice || 0;
//             }

//             updatedRooms[index] = {
//                 ...updatedRooms[index],
//                 isAc: value,
//                 bookedPrice: price
//             };
//             toast.success(`Changed to ${value ? 'AC' : 'Non-AC'} mode`);
//         } else {
//             updatedRooms[index] = {
//                 ...updatedRooms[index],
//                 [field]: value
//             };
//         }

//         setBookedRooms(updatedRooms);
//     };

//     // Handle room selection
//     const handleRoomSelection = (roomIndex: number, newRoomId: number) => {
//         const newRoom = availableRooms.find(room => room.id === newRoomId);
//         if (!newRoom) {
//             toast.error('Selected room not found');
//             return;
//         }

//         const updatedRooms = [...bookedRooms];
//         const oldRoomId = updatedRooms[roomIndex].roomId;
//         const isAc = updatedRooms[roomIndex].isAc;

//         let newPrice = 0;
//         if (isOnline) {
//             newPrice = isAc ? newRoom.online_acPrice : newRoom.online_nonAcPrice;
//         } else {
//             newPrice = isAc ? newRoom.acPrice : newRoom.nonAcPrice;
//         }

//         updatedRooms[roomIndex] = {
//             ...updatedRooms[roomIndex],
//             roomId: newRoomId,
//             bookedPrice: newPrice,
//             room: newRoom
//         };

//         setBookedRooms(updatedRooms);

//         // Track room change if it's an existing booking room
//         if (updatedRooms[roomIndex].id) {
//             const existingChangeIndex = roomChanges.findIndex(
//                 change => change.bookingRoomId === updatedRooms[roomIndex].id
//             );

//             const roomChange: RoomChange = {
//                 bookingRoomId: updatedRooms[roomIndex].id!,
//                 oldRoomId: oldRoomId!,
//                 newRoomId,
//                 newBookedPrice: newPrice
//             };

//             if (existingChangeIndex >= 0) {
//                 const updatedChanges = [...roomChanges];
//                 updatedChanges[existingChangeIndex] = roomChange;
//                 setRoomChanges(updatedChanges);
//             } else {
//                 setRoomChanges(prev => [...prev, roomChange]);
//             }
//         }

//         toast.success(`Room changed to ${newRoom.roomNumber}`);
//         setShowRoomSelector(prev => ({ ...prev, [roomIndex]: false }));
//     };

//     const toggleRoomSelector = (roomIndex: number) => {
//         setShowRoomSelector(prev => ({
//             ...prev,
//             [roomIndex]: !prev[roomIndex]
//         }));
//     };

//     const onSubmit = async (data: any) => {
//         // Validate that all rooms have been assigned
//         const unassignedRooms = bookedRooms.filter(room => !room.roomId);
//         if (unassignedRooms.length > 0) {
//             toast.error('Please assign rooms to all booking slots');
//             return;
//         }

//         setIsSubmitting(true);
//         try {
//             const checkIn = new Date(data.checkIn).toISOString();

//             const response = await fetch('/api/advance-booking/update', {
//                 method: 'PUT',
//                 headers: {
//                     'Content-Type': 'application/json',
//                     'Authorization': `Bearer ${localStorage.getItem('token')}`
//                 },
//                 body: JSON.stringify({
//                     bookingId: booking.id,
//                     customerId: booking.customerId,
//                     phoneNumber: data.customerPhone,
//                     customerName: data.customerName,
//                     checkIn: checkIn,
//                     numberOfRooms: bookedRooms.length,
//                     isadvance: true,
//                     isonline: isOnline,
//                     amount: data.amount,
//                     method: Number(data.method),
//                     transaction: data.transaction,
//                     bank: data.bank ? Number(data.bank) : null,
//                     arriveFrom: data.arriveFrom,
//                     bookedRooms: bookedRooms.map(room => ({
//                         id: room.id,
//                         roomId: room.roomId,
//                         checkIn: new Date(room.checkIn).toISOString(),
//                         checkOut: new Date(room.checkOut).toISOString(),
//                         adults: Number(room.adults),
//                         children: Number(room.children),
//                         extraBeds: Number(room.extraBeds),
//                         isCheckIn: room.isCheckIn,
//                         isAc: room.isAc,
//                         bookedPrice: Number(room.bookedPrice)
//                     })),
//                     roomChanges
//                 })
//             });

//             if (!response.ok) {
//                 const errorData = await response.json();
//                 throw new Error(errorData.message || 'Failed to update booking');
//             }

//             const result = await response.json();
//             toast.success('Booking updated successfully');
//             onClose();
//             window.location.reload(); // Refresh to show updated data
//         } catch (error) {
//             console.error('Update error:', error);
//             toast.error(error instanceof Error ? error.message : 'Failed to update booking');
//         } finally {
//             setIsSubmitting(false);
//         }
//     };

//     if (isLoading) {
//         return (
//             <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
//                 <div className="bg-white rounded-2xl shadow-2xl p-8">
//                     <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto" />
//                     <p className="mt-4 text-gray-600">Loading booking details...</p>
//                 </div>
//             </div>
//         );
//     }

//     return (
//         <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
//             <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden">
//                 {/* Modal Header */}
//                 <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white">
//                     <div className="flex justify-between items-center">
//                         <div>
//                             <h2 className="text-2xl font-bold flex items-center gap-3">
//                                 <div className="bg-white/20 p-2 rounded-lg">
//                                     <Wallet className="w-6 h-6" />
//                                 </div>
//                                 Edit Advance Booking
//                             </h2>
//                             <p className="text-blue-100 mt-1 font-medium">#{booking.bookingref}</p>
//                         </div>
//                         <button
//                             onClick={onClose}
//                             className="p-2 rounded-full hover:bg-white/20 transition-all duration-200"
//                         >
//                             <X className="w-6 h-6" />
//                         </button>
//                     </div>
//                     <div className="flex items-center gap-3 mt-4">
//                         <span className={`px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-2 border ${statusInfo[booking.status]?.color}`}>
//                             {statusInfo[booking.status]?.icon}
//                             {statusInfo[booking.status]?.text}
//                         </span>
//                         <div className="flex items-center space-x-2">
//                             <input
//                                 type="checkbox"
//                                 id="isOnlineHeader"
//                                 checked={isOnline}
//                                 onChange={(e) => setIsOnline(e.target.checked)}
//                                 className="h-4 w-4 rounded focus:ring-white border-white/30"
//                             />
//                             <label htmlFor="isOnlineHeader" className="text-sm font-medium text-white">
//                                 Online Booking
//                             </label>
//                         </div>
//                     </div>
//                 </div>

//                 {/* Modal Body */}
//                 <div className="max-h-[calc(95vh-140px)] overflow-y-auto">
//                     <form onSubmit={handleSubmit(onSubmit)} className="p-8 space-y-8">
//                         {/* Customer & Booking Details */}
//                         <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
//                             {/* Customer Information */}
//                             <div className="bg-gradient-to-br from-gray-50 to-white p-6 rounded-xl border border-gray-200 shadow-sm">
//                                 <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
//                                     <User className="w-5 h-5 text-blue-600" />
//                                     Customer Information
//                                 </h3>
//                                 <div className="space-y-4">
//                                     <div>
//                                         <label className="block text-sm font-medium text-gray-700 mb-2">
//                                             Customer Name *
//                                         </label>
//                                         <div className="relative">
//                                             <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
//                                             <input
//                                                 {...register('customerName', { required: true })}
//                                                 type="text"
//                                                 readOnly={hasSelected}
//                                                 className={`border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 ${hasSelected ? 'bg-gray-50 cursor-not-allowed' : 'bg-white'}`}
//                                                 placeholder="Enter customer name"
//                                             />
//                                         </div>
//                                     </div>

//                                     <div className="relative">
//                                         <label className="block text-sm font-medium text-gray-700 mb-2">
//                                             Phone Number *
//                                         </label>
//                                         <div className="relative">
//                                             <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
//                                             <input
//                                                 {...register('customerPhone', {
//                                                     required: true,
//                                                     pattern: /^\d{10}$/,
//                                                     onChange: handlePhoneChange
//                                                 })}
//                                                 type="tel"
//                                                 className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
//                                                 placeholder="Enter 10-digit phone number"
//                                             />
//                                         </div>

//                                         {showSuggestions && (
//                                             <div className="absolute z-20 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl max-h-60 overflow-auto">
//                                                 <div className="p-2">
//                                                     <p className="text-xs text-gray-500 mb-2 px-2">Existing customers:</p>
//                                                     {customerSuggestions.map((customer) => (
//                                                         <div
//                                                             key={customer.id}
//                                                             className="px-3 py-3 hover:bg-blue-50 cursor-pointer rounded-lg transition-colors duration-150"
//                                                             onClick={() => selectCustomer(customer)}
//                                                         >
//                                                             <div className="font-medium text-gray-900">{customer.name}</div>
//                                                             <div className="text-sm text-gray-600">{customer.phoneNumber}</div>
//                                                         </div>
//                                                     ))}
//                                                 </div>
//                                             </div>
//                                         )}
//                                     </div>

//                                     <div>
//                                         <label className="block text-sm font-medium text-gray-700 mb-2">
//                                             Arrival From
//                                         </label>
//                                         <div className="relative">
//                                             <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
//                                             <input
//                                                 {...register('arriveFrom')}
//                                                 type="text"
//                                                 className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
//                                                 placeholder="City or location"
//                                             />
//                                         </div>
//                                     </div>
//                                 </div>
//                             </div>

//                             {/* Booking Details */}
//                             <div className="bg-gradient-to-br from-blue-50 to-white p-6 rounded-xl border border-blue-200 shadow-sm">
//                                 <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
//                                     <Calendar className="w-5 h-5 text-blue-600" />
//                                     Booking Details
//                                 </h3>
//                                 <div className="space-y-4">
//                                     <div className="relative">
//                                         <label className="block text-sm font-medium text-gray-700 mb-2">
//                                             Check-in Date & Time *
//                                         </label>
//                                         <div className="relative">
//                                             <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
//                                             <input
//                                                 {...register('checkIn', { required: true })}
//                                                 type="datetime-local"
//                                                 className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
//                                                 step="60"
//                                             />
//                                         </div>
//                                     </div>

//                                     <div>
//                                         <label className="block text-sm font-medium text-gray-700 mb-2">
//                                             Number of Rooms
//                                         </label>
//                                         <div className="relative">
//                                             <Home className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
//                                             <input
//                                                 {...register('numberOfRooms')}
//                                                 type="number"
//                                                 min="1"
//                                                 disabled
//                                                 value={bookedRooms.length}
//                                                 className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full bg-gray-50 cursor-not-allowed"
//                                             />
//                                         </div>
//                                         <p className="text-xs text-gray-500 mt-1">Use add/remove buttons below to manage rooms</p>
//                                     </div>
//                                 </div>
//                             </div>
//                         </div>

//                         {/* Payment Section */}
//                         <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-6 rounded-xl border border-green-200">
//                             <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
//                                 <CreditCard className="w-5 h-5 text-green-600" />
//                                 Payment Details
//                             </h3>
//                             <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
//                                 <div>
//                                     <label className="block text-sm font-medium text-gray-700 mb-2">
//                                         Amount
//                                     </label>
//                                     <input
//                                         {...register('amount', { min: 0 })}
//                                         type="number"
//                                         step="0.01"
//                                         className="border border-gray-300 rounded-lg px-4 py-3 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200 bg-white"
//                                         placeholder="0.00"
//                                     />
//                                 </div>

//                                 <div>
//                                     <label className="block text-sm font-medium text-gray-700 mb-2">
//                                         Payment Method
//                                     </label>
//                                     <select
//                                         {...register('method')}
//                                         className="border border-gray-300 rounded-lg px-4 py-3 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200 bg-white"
//                                     >
//                                         {paymentMethods.map((method: any) => (
//                                             <option key={method.id} value={method.id}>
//                                                 {method.icon} {method.name}
//                                             </option>
//                                         ))}
//                                     </select>
//                                 </div>

//                                 <div>
//                                     <label className="block text-sm font-medium text-gray-700 mb-2">
//                                         Transaction ID
//                                         <span className="text-gray-500 text-xs ml-1">(Optional)</span>
//                                     </label>
//                                     <input
//                                         {...register('transaction')}
//                                         type="text"
//                                         className="border border-gray-300 rounded-lg px-4 py-3 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200 bg-white"
//                                         placeholder="Enter transaction ID"
//                                     />
//                                 </div>

//                                 <div>
//                                     <label className="block text-sm font-medium text-gray-700 mb-2">
//                                         Bank Account
//                                     </label>
//                                     <select
//                                         {...register('bank')}
//                                         className="border border-gray-300 rounded-lg px-4 py-3 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200 bg-white"
//                                     >
//                                         <option value="0">Select Bank</option>
//                                         {paymentMethod.map((method: any) => (
//                                             <option key={method.id} value={method.id}>
//                                                 {method.name}
//                                             </option>
//                                         ))}
//                                     </select>
//                                 </div>
//                             </div>
//                         </div>

//                         {/* Booked Rooms Section */}
//                         <div className="pt-8 border-t border-gray-200">
//                             <div className="flex items-center justify-between mb-6">
//                                 <div className="flex items-center space-x-3">
//                                     <Bed className="w-5 h-5 text-blue-600" />
//                                     <h3 className="text-lg font-semibold text-gray-800">
//                                         Room Assignments ({bookedRooms.length})
//                                     </h3>
//                                 </div>

//                                 <button
//                                     type="button"
//                                     onClick={addRoom}
//                                     className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center space-x-2 shadow-sm transition-colors"
//                                 >
//                                     <Plus className="w-4 h-4" />
//                                     <span>Add Room</span>
//                                 </button>
//                             </div>

//                             <div className="space-y-5">
//                                 {bookedRooms.map((room, index) => (
//                                     <div
//                                         key={index}
//                                         className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm"
//                                     >
//                                         <div className="p-5 bg-gray-50 border-b flex justify-between items-center">
//                                             <div className="flex items-center space-x-3">
//                                                 <Home className="w-5 h-5 text-gray-500" />
//                                                 <h4 className="font-medium text-gray-800">
//                                                     Room {index + 1}
//                                                 </h4>
//                                             </div>
//                                             <div className="flex items-center space-x-4">
//                                                 <div className="text-sm text-gray-600">
//                                                     {room.room ? (
//                                                         <>
//                                                             <span className="font-medium">{room.room.roomNumber}</span>
//                                                             {room.room.type?.name && ` (${room.room.type.name})`}
//                                                         </>
//                                                     ) : (
//                                                         <span className="text-amber-600 font-medium">Not Selected</span>
//                                                     )}
//                                                 </div>
//                                                 <div className="flex items-center space-x-2">
//                                                     <button
//                                                         type="button"
//                                                         onClick={() => toggleRoomSelector(index)}
//                                                         className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center space-x-2 shadow-sm transition-colors"
//                                                     >
//                                                         <RefreshCw className="w-4 h-4" />
//                                                         <span>{room.roomId ? 'Change Room' : 'Select Room'}</span>
//                                                     </button>

//                                                     {bookedRooms.length > 1 && (
//                                                         <button
//                                                             type="button"
//                                                             onClick={() => removeRoom(index)}
//                                                             className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium flex items-center space-x-2 shadow-sm transition-colors"
//                                                         >
//                                                             <Trash2 className="w-4 h-4" />
//                                                             <span>Remove</span>
//                                                         </button>
//                                                     )}
//                                                 </div>
//                                             </div>
//                                         </div>

//                                         {/* Room Selector */}
//                                         {showRoomSelector[index] && (
//                                             <div className="p-5 border-b bg-blue-50/30">
//                                                 <div className="mb-3 flex items-center space-x-2">
//                                                     <Search className="w-4 h-4 text-gray-500" />
//                                                     <h5 className="font-medium text-gray-700">
//                                                         {room.roomId ? 'Change to New Room' : 'Select a Room'}
//                                                     </h5>
//                                                 </div>
//                                                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
//                                                     {availableRooms.map((availableRoom) => (
//                                                         <button
//                                                             key={availableRoom.id}
//                                                             type="button"
//                                                             onClick={() => handleRoomSelection(index, availableRoom.id)}
//                                                             className={`p-3 border rounded-lg hover:border-blue-300 hover:bg-blue-50/50 transition-colors text-left bg-white ${room.roomId === availableRoom.id ? 'border-blue-500 bg-blue-50' : ''
//                                                                 }`}
//                                                         >
//                                                             <div className="flex justify-between items-start">
//                                                                 <span className="font-medium text-gray-800">
//                                                                     {availableRoom.roomNumber}
//                                                                 </span>
//                                                                 <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-full">
//                                                                     {availableRoom.type.name}
//                                                                 </span>
//                                                             </div>
//                                                             <div className="mt-2 text-xs text-gray-500">
//                                                                 <div className="flex items-center justify-between">
//                                                                     <span className="flex items-center">
//                                                                         <Snowflake className="w-3 h-3 mr-1" />
//                                                                         AC: ₹{isOnline ? availableRoom.online_acPrice : availableRoom.acPrice}
//                                                                     </span>
//                                                                     <span className="flex items-center">
//                                                                         <Sun className="w-3 h-3 mr-1" />
//                                                                         Non-AC: ₹{isOnline ? availableRoom.online_nonAcPrice : availableRoom.nonAcPrice}
//                                                                     </span>
//                                                                 </div>
//                                                             </div>
//                                                         </button>
//                                                     ))}
//                                                 </div>
//                                             </div>
//                                         )}

//                                         {/* Room Change Indicator */}
//                                         {room.id && roomChanges.some((change) => change.bookingRoomId === room.id) && (
//                                             <div className="px-5 py-3 bg-yellow-50 border-b border-yellow-100 flex items-center">
//                                                 <ArrowRight className="w-4 h-4 text-yellow-600 mr-2" />
//                                                 <span className="text-sm text-yellow-700">
//                                                     Room will be changed
//                                                 </span>
//                                             </div>
//                                         )}

//                                         <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
//                                             {/* Date Inputs */}
//                                             <div className="space-y-4">
//                                                 <div className="space-y-1">
//                                                     <label className="block text-sm font-medium text-gray-700">
//                                                         Check-In
//                                                     </label>
//                                                     <div className="relative">
//                                                         <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                                                         <input
//                                                             type="datetime-local"
//                                                             value={room.checkIn}
//                                                             onChange={(e) => handleRoomChange(index, 'checkIn', e.target.value)}
//                                                             className="pl-10 w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                                                         />
//                                                     </div>
//                                                 </div>

//                                                 <div className="space-y-1">
//                                                     <label className="block text-sm font-medium text-gray-700">
//                                                         Check-Out
//                                                     </label>
//                                                     <div className="relative">
//                                                         <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
//                                                         <input
//                                                             type="datetime-local"
//                                                             value={room.checkOut}
//                                                             onChange={(e) => handleRoomChange(index, 'checkOut', e.target.value)}
//                                                             className="pl-10 w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                                                         />
//                                                     </div>
//                                                 </div>
//                                             </div>

//                                             {/* Occupancy Inputs */}
//                                             <div className="space-y-4">
//                                                 <div className="grid grid-cols-2 gap-4">
//                                                     <div className="space-y-1">
//                                                         <label className="block text-sm font-medium text-gray-700">
//                                                             Adults
//                                                         </label>
//                                                         <input
//                                                             type="number"
//                                                             value={room.adults}
//                                                             onChange={(e) => handleRoomChange(index, 'adults', Number(e.target.value))}
//                                                             min="1"
//                                                             className="w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                                                         />
//                                                     </div>

//                                                     <div className="space-y-1">
//                                                         <label className="block text-sm font-medium text-gray-700">
//                                                             Children
//                                                         </label>
//                                                         <input
//                                                             type="number"
//                                                             value={room.children}
//                                                             onChange={(e) => handleRoomChange(index, 'children', Number(e.target.value))}
//                                                             min="0"
//                                                             className="w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                                                         />
//                                                     </div>
//                                                 </div>

//                                                 <div className="space-y-1">
//                                                     <label className="block text-sm font-medium text-gray-700">
//                                                         Extra Beds
//                                                     </label>
//                                                     <input
//                                                         type="number"
//                                                         value={room.extraBeds}
//                                                         onChange={(e) => handleRoomChange(index, 'extraBeds', Number(e.target.value))}
//                                                         min="0"
//                                                         className="w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                                                     />
//                                                 </div>

//                                                 {/* AC Checkbox */}
//                                                 <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
//                                                     <input
//                                                         type="checkbox"
//                                                         id={`isAc-${index}`}
//                                                         checked={room.isAc}
//                                                         onChange={(e) => handleRoomChange(index, 'isAc', e.target.checked)}
//                                                         className="h-5 w-5 text-blue-600 rounded focus:ring-blue-500 border-gray-300"
//                                                     />
//                                                     <label
//                                                         htmlFor={`isAc-${index}`}
//                                                         className="text-sm font-medium text-gray-700 flex-1"
//                                                     >
//                                                         Air Conditioning
//                                                         {room.room && (
//                                                             <span className="ml-2 text-blue-600">
//                                                                 (₹{room.isAc
//                                                                     ? isOnline ? room.room.online_acPrice : room.room.acPrice
//                                                                     : isOnline ? room.room.online_nonAcPrice : room.room.nonAcPrice})
//                                                             </span>
//                                                         )}
//                                                     </label>
//                                                 </div>

//                                                 {/* Is Check-in Checkbox - ADD THIS NEW SECTION */}
//                                                 <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg border border-green-100">
//                                                     <input
//                                                         type="checkbox"
//                                                         id={`isCheckIn-${index}`}
//                                                         checked={room.isCheckIn || false}
//                                                         onChange={(e) => handleRoomChange(index, 'isCheckIn', e.target.checked)}
//                                                         className="h-5 w-5 text-green-600 rounded focus:ring-green-500 border-gray-300"
//                                                     />
//                                                     <label
//                                                         htmlFor={`isCheckIn-${index}`}
//                                                         className="text-sm font-medium text-gray-700 flex-1 flex items-center gap-2"
//                                                     >
//                                                         <span>Check-in Now</span>
//                                                         {room.isCheckIn && (
//                                                             <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
//                                                                 Will be checked in
//                                                             </span>
//                                                         )}
//                                                         <span className="text-xs text-gray-400 ml-auto">
//                                                             Mark if guest is checking in now
//                                                         </span>
//                                                     </label>
//                                                 </div>
//                                             </div>
//                                         </div>

//                                         <div className="px-5 py-3 bg-gray-50 border-t flex justify-between items-center">
//                                             <div className="text-sm text-gray-600">
//                                                 <span className="font-medium">Room Price:</span>
//                                                 {room.room ? (
//                                                     <>
//                                                         {' '}₹{room.isAc
//                                                             ? isOnline ? room.room.online_acPrice : room.room.acPrice
//                                                             : isOnline ? room.room.online_nonAcPrice : room.room.nonAcPrice}
//                                                         {isOnline && <span className="ml-2 text-blue-600 font-medium">(Online Rate)</span>}
//                                                     </>
//                                                 ) : (
//                                                     <span className="ml-2 text-amber-600">Select a room first</span>
//                                                 )}
//                                             </div>
//                                             {room.isCheckIn && room.room && (
//                                                 <div className="text-xs text-green-600 bg-green-100 px-3 py-1 rounded-full">
//                                                     Will be checked in immediately
//                                                 </div>
//                                             )}
//                                         </div>
//                                     </div>
//                                 ))}
//                             </div>
//                         </div>
//                         {/* Modal Footer */}
//                         <div className="border-t border-gray-200 pt-6 flex flex-col sm:flex-row justify-end gap-3">
//                             <button
//                                 type="button"
//                                 onClick={onClose}
//                                 className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-200 font-medium"
//                                 disabled={isSubmitting}
//                             >
//                                 Cancel
//                             </button>
//                             <button
//                                 type="submit"
//                                 className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 flex items-center justify-center gap-2 font-medium shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
//                                 disabled={isSubmitting}
//                             >
//                                 {isSubmitting ? (
//                                     <>
//                                         <Loader2 className="w-4 h-4 animate-spin" />
//                                         Updating Booking...
//                                     </>
//                                 ) : (
//                                     <>
//                                         <Save className="w-4 h-4" />
//                                         Update Booking
//                                     </>
//                                 )}
//                             </button>
//                         </div>
//                     </form>
//                 </div>
//             </div>
//         </div>
//     );
// };

"use client"
import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import {
    X, Wallet, CreditCard, RotateCcw, CheckCircle, AlertCircle,
    User, Phone, MapPin, Calendar, Home, Bed, Plus, Trash2,
    RefreshCw, Search, Snowflake, Sun, ArrowRight, Save, Loader2,
    Building2, Hash
} from 'lucide-react';
import { toast } from 'react-toastify';

type Booking = {
    id: number;
    bookingref: string;
    customerName: string;
    customerPhone: string;
    date: string;
    rooms: number;
    status: number;
    isadvance: boolean;
    isonline: boolean;
    ismmt: boolean;
    customerId: number;
    bookingstatus: number;
    arriveFrom?: string;
    bookedRooms?: BookedRoom[];
    payments?: {
        id?: number;
        amount: string;
        method: number;
        bankAccountId?: number;
        transactionid?: string;
    }[];
};

type BookedRoom = {
    id: number | null;
    roomId: number | null;
    checkIn: string;
    checkOut: string;
    isCheckIn: boolean;
    adults: number;
    children: number;
    extraBeds: number;
    isAc: boolean;
    bookedPrice: number;
    room: Room | null;
};

type Room = {
    id: number;
    roomNumber: string;
    acPrice: number;
    online_acPrice: number;
    online_nonAcPrice: number;
    nonAcPrice: number;
    mmt_acPrice?: number;
    mmt_nonAcPrice?: number;
    type: { id: number; name: string };
    floor: { id: number; name: string };
};

type Customer = {
    id: number;
    name: string;
    phoneNumber: string;
}

type RoomChange = {
    bookingRoomId: number;
    oldRoomId: number;
    newRoomId: number;
    newBookedPrice: number;
};

type PaymentMethod = {
    id: number;
    name: string;
    icon: string;
};

type EditBookingModalProps = {
    booking: Booking;
    onClose: () => void;
    onUpdate: () => void;
};

const paymentMethods: PaymentMethod[] = [
    { id: 0, name: 'Cash', icon: '💵' },
    { id: 1, name: 'Card', icon: '💳' },
    { id: 2, name: 'Online', icon: '🌐' }
];

const statusInfo: any = {
    0: { text: 'Checked Out', icon: <CheckCircle className='w-4 h-4' />, color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    1: { text: 'Checked In', icon: <AlertCircle className='w-4 h-4' />, color: 'bg-blue-100 text-blue-800 border-blue-200' },
    2: { text: 'Advance', icon: <Wallet className='w-4 h-4' />, color: 'bg-amber-100 text-amber-800 border-amber-200' }
};

export const EditAdvanceBookingModal = ({ booking, onClose, onUpdate }: EditBookingModalProps) => {
    const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [hasSelected, setHasSelected] = useState(false);
    const [phoneInputTouched, setPhoneInputTouched] = useState(false);
    const [bankAccounts, setBankAccounts] = useState<any[]>([]);
    const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
    const [bookedRooms, setBookedRooms] = useState<BookedRoom[]>([]);
    const [roomChanges, setRoomChanges] = useState<RoomChange[]>([]);
    const [showRoomSelector, setShowRoomSelector] = useState<{ [key: number]: boolean }>({});
    const [bookingType, setBookingType] = useState<'online' | 'mmt' | 'normal'>('normal');
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    function toISTLocalDatetime(dateString: string) {
        const date = new Date(dateString);
        const istOffset = 5.5 * 60;
        const istDate = new Date(date.getTime() + istOffset * 60000);
        return istDate.toISOString().slice(0, 16);
    }

    const { register, handleSubmit, reset, watch, setValue, control } = useForm({
        defaultValues: {
            customerName: booking.customerName,
            customerPhone: booking.customerPhone,
            checkIn: toISTLocalDatetime(booking.date),
            numberOfRooms: booking.rooms,
            arriveFrom: booking.arriveFrom || '',
            payments: booking.payments && booking.payments.length > 0 ? booking.payments : [{ amount: '', method: 0, bankAccountId: undefined, transactionid: '' }]
        }
    });

    const { fields: paymentFields, append: appendPayment, remove: removePayment } = useFieldArray({
        control,
        name: 'payments'
    });

    const phoneNumber = watch('customerPhone');
    const payments = watch('payments');

    // Determine booking type based on existing data
    useEffect(() => {
        console.log('Determining booking type for booking:', booking);
        if (booking.isonline) {
            setBookingType('online');
        } else if (booking.ismmt) {
            setBookingType('mmt');
        } else {
            setBookingType('normal');
        }
    }, [booking]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setIsLoading(true);

                // Fetch booking details with rooms
                const bookingResponse = await fetch(`/api/bookings?id=${booking.id}`);
                if (!bookingResponse.ok) throw new Error('Failed to fetch booking details');
                const bookingData = await bookingResponse.json();

                // Fetch bank list
                const bankResponse = await fetch(`/api/payments/banklist`);
                const bankData = await bankResponse.json();
                setBankAccounts(bankData.data || []);

                // Fetch available rooms
                const roomsResponse = await fetch('/api/bookings', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    },
                    body: JSON.stringify({
                        action: 'GET_AVAILABLE_ROOMS',
                        checkIn: bookingData.date
                    })
                });

                if (!roomsResponse.ok) throw new Error('Failed to fetch available rooms');
                const roomsData = await roomsResponse.json();
                setAvailableRooms(roomsData.availableRooms);

                // Initialize booked rooms
                if (bookingData.bookedRooms && bookingData.bookedRooms.length > 0) {
                    setBookedRooms(bookingData.bookedRooms.map((room: any) => ({
                        ...room,
                        checkIn: toISTLocalDatetime(room.checkIn),
                        checkOut: toISTLocalDatetime(room.checkOut)
                    })));
                } else {
                    // Initialize empty rooms if none exist
                    const emptyRooms = Array.from({ length: booking.rooms }, () => ({
                        id: null,
                        roomId: null,
                        checkIn: toISTLocalDatetime(booking.date),
                        checkOut: toISTLocalDatetime(new Date(new Date(booking.date).getTime() + 24 * 60 * 60 * 1000).toISOString()),
                        adults: 1,
                        children: 0,
                        extraBeds: 0,
                        isCheckIn: false,
                        isAc: false,
                        bookedPrice: 0,
                        room: null
                    }));
                    setBookedRooms(emptyRooms);
                }
                console.log('Fetched booking payments:', bookingData.payments);
                // Reset form with payment data
                reset({
                    customerName: bookingData.customerName || booking.customerName,
                    customerPhone: bookingData.customerPhone || booking.customerPhone,
                    checkIn: toISTLocalDatetime(bookingData.date),
                    numberOfRooms: bookingData.rooms,
                    arriveFrom: bookingData.arriveFrom || '',
                    payments: booking.payments && booking.payments.length > 0 ? booking.payments : [{ amount: '', method: 0, bankAccountId: undefined, transactionid: '' }]
                });

                setPhoneInputTouched(false);
                setHasSelected(false);
                setShowSuggestions(false);
            } catch (error) {
                console.error('Error fetching data:', error);
                toast.error('Failed to load booking details');
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [booking, reset]);

    const selectCustomer = (customer: Customer) => {
        setValue('customerName', customer.name);
        setValue('customerPhone', customer.phoneNumber);
        setHasSelected(true);
        setShowSuggestions(false);
        setPhoneInputTouched(false);
    };

    const searchCustomerByPhone = async (phone: string) => {
        if (phone.length < 3 || hasSelected || !phoneInputTouched) {
            setCustomerSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        try {
            const res = await fetch(`/api/customers/search?phone=${phone}`);
            const data = await res.json();
            setCustomerSuggestions(data);
            setShowSuggestions(data.length > 0);
        } catch (error) {
            console.error('Failed to fetch customers', error);
        }
    };

    useEffect(() => {
        if (!phoneNumber || phoneNumber.length < 10 || !phoneInputTouched) {
            if (phoneInputTouched && phoneNumber && phoneNumber.length < 10) {
                setHasSelected(false);
            }
            return;
        }

        const debounceTimeout = setTimeout(() => {
            searchCustomerByPhone(phoneNumber);
            setHasSelected(false);
        }, 300);

        return () => clearTimeout(debounceTimeout);
    }, [phoneNumber, phoneInputTouched]);

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPhoneInputTouched(true);
    };

    const getRoomPrice = (room: Room, isAc: boolean) => {
        if (bookingType === 'online') {
            return isAc ? room.online_acPrice : room.online_nonAcPrice;
        } else if (bookingType === 'mmt') {
            return isAc ? (room.mmt_acPrice || room.acPrice) : (room.mmt_nonAcPrice || room.nonAcPrice);
        } else {
            return isAc ? room.acPrice : room.nonAcPrice;
        }
    };

    // Add room function
    const addRoom = () => {
        const newRoom: BookedRoom = {
            id: null,
            roomId: null,
            checkIn: toISTLocalDatetime(new Date().toISOString()),
            checkOut: toISTLocalDatetime(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()),
            adults: 1,
            isCheckIn: false,
            children: 0,
            extraBeds: 0,
            isAc: false,
            bookedPrice: 0,
            room: null
        };

        setBookedRooms(prev => [...prev, newRoom]);
        setValue('numberOfRooms', bookedRooms.length + 1);
        toast.success('Room added successfully');
    };

    // Remove room function
    const removeRoom = (index: number) => {
        if (bookedRooms.length <= 1) {
            toast.error('At least one room is required');
            return;
        }

        const updatedRooms = bookedRooms.filter((_, i) => i !== index);
        setBookedRooms(updatedRooms);
        setValue('numberOfRooms', updatedRooms.length);
        toast.success('Room removed successfully');
    };

    // Handle room property changes
    const handleRoomChange = (index: number, field: string, value: any) => {
        const updatedRooms = [...bookedRooms];

        if (field === 'isAc') {
            const room = availableRooms.find(r => r.id === updatedRooms[index].roomId) || updatedRooms[index].room;
            if (room) {
                const price = getRoomPrice(room, value);
                updatedRooms[index] = {
                    ...updatedRooms[index],
                    isAc: value,
                    bookedPrice: price
                };
                toast.success(`Changed to ${value ? 'AC' : 'Non-AC'} mode`);
            } else {
                updatedRooms[index] = {
                    ...updatedRooms[index],
                    isAc: value
                };
            }
        } else {
            updatedRooms[index] = {
                ...updatedRooms[index],
                [field]: value
            };
        }

        setBookedRooms(updatedRooms);
    };

    // Handle room selection
    const handleRoomSelection = (roomIndex: number, newRoomId: number) => {
        const newRoom = availableRooms.find(room => room.id === newRoomId);
        if (!newRoom) {
            toast.error('Selected room not found');
            return;
        }

        const updatedRooms = [...bookedRooms];
        const oldRoomId = updatedRooms[roomIndex].roomId;
        const isAc = updatedRooms[roomIndex].isAc;

        const newPrice = getRoomPrice(newRoom, isAc);

        updatedRooms[roomIndex] = {
            ...updatedRooms[roomIndex],
            roomId: newRoomId,
            bookedPrice: newPrice,
            room: newRoom
        };

        setBookedRooms(updatedRooms);

        // Track room change if it's an existing booking room
        if (updatedRooms[roomIndex].id) {
            const existingChangeIndex = roomChanges.findIndex(
                change => change.bookingRoomId === updatedRooms[roomIndex].id
            );

            const roomChange: RoomChange = {
                bookingRoomId: updatedRooms[roomIndex].id!,
                oldRoomId: oldRoomId!,
                newRoomId,
                newBookedPrice: newPrice
            };

            if (existingChangeIndex >= 0) {
                const updatedChanges = [...roomChanges];
                updatedChanges[existingChangeIndex] = roomChange;
                setRoomChanges(updatedChanges);
            } else {
                setRoomChanges(prev => [...prev, roomChange]);
            }
        }

        toast.success(`Room changed to ${newRoom.roomNumber}`);
        setShowRoomSelector(prev => ({ ...prev, [roomIndex]: false }));
    };

    const toggleRoomSelector = (roomIndex: number) => {
        setShowRoomSelector(prev => ({
            ...prev,
            [roomIndex]: !prev[roomIndex]
        }));
    };

    const calculateTotalAmount = () => {
        return payments.reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
    };

    const onSubmit = async (data: any) => {
        // Validate that all rooms have been assigned
        const unassignedRooms = bookedRooms.filter(room => !room.roomId);
        if (unassignedRooms.length > 0) {
            toast.error('Please assign rooms to all booking slots');
            return;
        }

        // Validate payments
        const totalAmount = calculateTotalAmount();
        if (totalAmount <= 0) {
            toast.error('Please add at least one payment amount');
            return;
        }

        // Validate bank account for card/online payments
        for (const payment of data.payments) {
            if (payment.method !== 0 && !payment.bankAccountId) {
                toast.error(`Please select bank account for ${paymentMethods.find(m => m.id === Number(payment.method))?.name} payment`);
                return;
            }
            if ((payment.method === 1 || payment.method === 2) && !payment.transactionid) {
                toast.error(`Please enter transaction ID for ${paymentMethods.find(m => m.id === Number(payment.method))?.name} payment`);
                return;
            }
        }

        setIsSubmitting(true);
        try {
            const checkIn = new Date(data.checkIn).toISOString();

            const response = await fetch('/api/advance-booking/update', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    bookingId: booking.id,
                    customerId: booking.customerId,
                    phoneNumber: data.customerPhone,
                    customerName: data.customerName,
                    checkIn: checkIn,
                    numberOfRooms: bookedRooms.length,
                    isadvance: true,
                    isonline: bookingType === 'online',
                    is_mmt: bookingType === 'mmt',
                    arriveFrom: data.arriveFrom,
                    payments: data.payments.map((payment: any, index: number) => ({
                        id: booking.payments?.[index]?.id,
                        amount: Number(payment.amount),
                        method: Number(payment.method),
                        bankAccountId: payment.method !== 0 ? Number(payment.bankAccountId) : null,
                        transactionid: payment.method !== 0 ? payment.transactionid : null
                    })),
                    bookedRooms: bookedRooms.map(room => ({
                        id: room.id,
                        roomId: room.roomId,
                        checkIn: new Date(room.checkIn).toISOString(),
                        checkOut: new Date(room.checkOut).toISOString(),
                        adults: Number(room.adults),
                        children: Number(room.children),
                        extraBeds: Number(room.extraBeds),
                        isCheckIn: room.isCheckIn,
                        isAc: room.isAc,
                        bookedPrice: Number(room.bookedPrice)
                    })),
                    roomChanges
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to update booking');
            }

            toast.success('Booking updated successfully');
            onClose();
            if (onUpdate) onUpdate();
        } catch (error) {
            console.error('Update error:', error);
            toast.error(error instanceof Error ? error.message : 'Failed to update booking');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl shadow-2xl p-8">
                    <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto" />
                    <p className="mt-4 text-gray-600">Loading booking details...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden">
                {/* Modal Header */}
                <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold flex items-center gap-3">
                                <div className="bg-white/20 p-2 rounded-lg">
                                    <Wallet className="w-6 h-6" />
                                </div>
                                Edit Advance Booking
                            </h2>
                            <p className="text-blue-100 mt-1 font-medium">#{booking.bookingref}</p>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-full hover:bg-white/20 transition-all duration-200"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                    <div className="flex items-center gap-3 mt-4">
                        <span className={`px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-2 border ${statusInfo[booking.status]?.color}`}>
                            {statusInfo[booking.status]?.icon}
                            {statusInfo[booking.status]?.text}
                        </span>
                    </div>
                </div>

                {/* Modal Body */}
                <div className="max-h-[calc(95vh-140px)] overflow-y-auto">
                    <form onSubmit={handleSubmit(onSubmit)} className="p-8 space-y-8">
                        {/* Booking Type Selection */}
                        <div className="bg-gradient-to-br from-purple-50 to-pink-50 p-6 rounded-xl border border-purple-200">
                            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                                <CreditCard className="w-5 h-5 text-purple-600" />
                                Booking Type
                            </h3>
                            <div className="flex gap-4">
                                <label className="flex items-center space-x-3 p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:border-purple-300 transition-colors">
                                    <input
                                        type="radio"
                                        name="bookingType"
                                        checked={bookingType === 'normal'}
                                        onChange={() => setBookingType('normal')}
                                        className="w-4 h-4 text-purple-600"
                                    />
                                    <span className="text-gray-700">Normal Booking</span>
                                </label>
                                <label className="flex items-center space-x-3 p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:border-purple-300 transition-colors">
                                    <input
                                        type="radio"
                                        name="bookingType"
                                        checked={bookingType === 'online'}
                                        onChange={() => setBookingType('online')}
                                        className="w-4 h-4 text-purple-600"
                                    />
                                    <span className="text-gray-700">Online Booking</span>
                                </label>
                                <label className="flex items-center space-x-3 p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:border-purple-300 transition-colors">
                                    <input
                                        type="radio"
                                        name="bookingType"
                                        checked={bookingType === 'mmt'}
                                        onChange={() => setBookingType('mmt')}
                                        className="w-4 h-4 text-purple-600"
                                    />
                                    <span className="text-gray-700">MMT Booking</span>
                                </label>
                            </div>
                            <p className="text-xs text-gray-500 mt-3">
                                {bookingType === 'online' && "Online rates will be applied to rooms"}
                                {bookingType === 'mmt' && "MMT rates will be applied to rooms"}
                                {bookingType === 'normal' && "Standard rates will be applied to rooms"}
                            </p>
                        </div>

                        {/* Customer & Booking Details */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Customer Information */}
                            <div className="bg-gradient-to-br from-gray-50 to-white p-6 rounded-xl border border-gray-200 shadow-sm">
                                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                                    <User className="w-5 h-5 text-blue-600" />
                                    Customer Information
                                </h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Customer Name *
                                        </label>
                                        <div className="relative">
                                            <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                {...register('customerName', { required: true })}
                                                type="text"
                                                readOnly={hasSelected}
                                                className={`border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 ${hasSelected ? 'bg-gray-50 cursor-not-allowed' : 'bg-white'}`}
                                                placeholder="Enter customer name"
                                            />
                                        </div>
                                    </div>

                                    <div className="relative">
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Phone Number *
                                        </label>
                                        <div className="relative">
                                            <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                {...register('customerPhone', {
                                                    required: true,
                                                    pattern: /^\d{10}$/,
                                                    onChange: handlePhoneChange
                                                })}
                                                type="tel"
                                                className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                                                placeholder="Enter 10-digit phone number"
                                            />
                                        </div>

                                        {showSuggestions && (
                                            <div className="absolute z-20 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl max-h-60 overflow-auto">
                                                <div className="p-2">
                                                    <p className="text-xs text-gray-500 mb-2 px-2">Existing customers:</p>
                                                    {customerSuggestions.map((customer) => (
                                                        <div
                                                            key={customer.id}
                                                            className="px-3 py-3 hover:bg-blue-50 cursor-pointer rounded-lg transition-colors duration-150"
                                                            onClick={() => selectCustomer(customer)}
                                                        >
                                                            <div className="font-medium text-gray-900">{customer.name}</div>
                                                            <div className="text-sm text-gray-600">{customer.phoneNumber}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Arrival From
                                        </label>
                                        <div className="relative">
                                            <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                {...register('arriveFrom')}
                                                type="text"
                                                className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                                                placeholder="City or location"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Booking Details */}
                            <div className="bg-gradient-to-br from-blue-50 to-white p-6 rounded-xl border border-blue-200 shadow-sm">
                                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-blue-600" />
                                    Booking Details
                                </h3>
                                <div className="space-y-4">
                                    <div className="relative">
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Check-in Date & Time *
                                        </label>
                                        <div className="relative">
                                            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                {...register('checkIn', { required: true })}
                                                type="datetime-local"
                                                className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                                                step="60"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Number of Rooms
                                        </label>
                                        <div className="relative">
                                            <Home className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                {...register('numberOfRooms')}
                                                type="number"
                                                min="1"
                                                disabled
                                                value={bookedRooms.length}
                                                className="border border-gray-300 rounded-lg pl-10 pr-4 py-3 w-full bg-gray-50 cursor-not-allowed"
                                            />
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">Use add/remove buttons below to manage rooms</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Payment Section - Multiple Payments */}
                        <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-6 rounded-xl border border-green-200">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                                    <CreditCard className="w-5 h-5 text-green-600" />
                                    Payment Details
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => appendPayment({ amount: '', method: 0, bankAccountId: undefined, transactionid: '' })}
                                    className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center gap-1"
                                >
                                    <Plus className="w-4 h-4" />
                                    Add Payment
                                </button>
                            </div>

                            <div className="space-y-4">
                                {paymentFields.map((field, index) => (
                                    <div key={field.id} className="bg-white p-4 rounded-lg border border-gray-200">
                                        <div className="flex justify-between items-start mb-3">
                                            <h4 className="font-medium text-gray-700">Payment #{index + 1}</h4>
                                            {paymentFields.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removePayment(index)}
                                                    className="text-red-600 hover:text-red-700"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Amount
                                                </label>
                                                <input
                                                    {...register(`payments.${index}.amount`)}
                                                    type="number"
                                                    step="0.01"
                                                    className="border border-gray-300 rounded-lg px-4 py-2 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                    placeholder="0.00"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Payment Method
                                                </label>
                                                <select
                                                    {...register(`payments.${index}.method`)}
                                                    className="border border-gray-300 rounded-lg px-4 py-2 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                >
                                                    {paymentMethods.map((method) => (
                                                        <option key={method.id} value={method.id}>
                                                            {method.icon} {method.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {watch(`payments.${index}.method`) !== 0 && (
                                                <>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                                            Bank Account *
                                                        </label>
                                                        <select
                                                            {...register(`payments.${index}.bankAccountId`)}
                                                            className="border border-gray-300 rounded-lg px-4 py-2 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                        >
                                                            <option value="">Select Bank Account</option>
                                                            {bankAccounts.map((bank: any) => (
                                                                <option key={bank.id} value={bank.id}>
                                                                    {bank.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                                            Transaction ID *
                                                        </label>
                                                        <input
                                                            {...register(`payments.${index}.transactionid`)}
                                                            type="text"
                                                            className="border border-gray-300 rounded-lg px-4 py-2 w-full focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                            placeholder="Enter transaction ID"
                                                        />
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 pt-4 border-t border-green-200">
                                <div className="flex justify-end items-center gap-4">
                                    <span className="text-gray-600">Total Amount:</span>
                                    <span className="text-2xl font-bold text-green-600">₹{calculateTotalAmount().toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Booked Rooms Section */}
                        <div className="pt-8 border-t border-gray-200">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center space-x-3">
                                    <Bed className="w-5 h-5 text-blue-600" />
                                    <h3 className="text-lg font-semibold text-gray-800">
                                        Room Assignments ({bookedRooms.length})
                                    </h3>
                                </div>

                                <button
                                    type="button"
                                    onClick={addRoom}
                                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center space-x-2 shadow-sm transition-colors"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Add Room</span>
                                </button>
                            </div>

                            <div className="space-y-5">
                                {bookedRooms.map((room, index) => {
                                    const selectedRoom = availableRooms.find(r => r.id === room.roomId) || room.room;
                                    const roomPrice = selectedRoom ? getRoomPrice(selectedRoom, room.isAc) : 0;

                                    return (
                                        <div
                                            key={index}
                                            className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm"
                                        >
                                            <div className="p-5 bg-gray-50 border-b flex justify-between items-center">
                                                <div className="flex items-center space-x-3">
                                                    <Home className="w-5 h-5 text-gray-500" />
                                                    <h4 className="font-medium text-gray-800">
                                                        Room {index + 1}
                                                    </h4>
                                                </div>
                                                <div className="flex items-center space-x-4">
                                                    <div className="text-sm text-gray-600">
                                                        {room.room ? (
                                                            <>
                                                                <span className="font-medium">{room.room.roomNumber}</span>
                                                                {room.room.type?.name && ` (${room.room.type.name})`}
                                                            </>
                                                        ) : (
                                                            <span className="text-amber-600 font-medium">Not Selected</span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleRoomSelector(index)}
                                                            className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center space-x-2 shadow-sm transition-colors"
                                                        >
                                                            <RefreshCw className="w-4 h-4" />
                                                            <span>{room.roomId ? 'Change Room' : 'Select Room'}</span>
                                                        </button>

                                                        {bookedRooms.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => removeRoom(index)}
                                                                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium flex items-center space-x-2 shadow-sm transition-colors"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                                <span>Remove</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Room Selector */}
                                            {showRoomSelector[index] && (
                                                <div className="p-5 border-b bg-blue-50/30">
                                                    <div className="mb-3 flex items-center space-x-2">
                                                        <Search className="w-4 h-4 text-gray-500" />
                                                        <h5 className="font-medium text-gray-700">
                                                            {room.roomId ? 'Change to New Room' : 'Select a Room'}
                                                        </h5>
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                        {availableRooms.map((availableRoom) => (
                                                            <button
                                                                key={availableRoom.id}
                                                                type="button"
                                                                onClick={() => handleRoomSelection(index, availableRoom.id)}
                                                                className={`p-3 border rounded-lg hover:border-blue-300 hover:bg-blue-50/50 transition-colors text-left bg-white ${room.roomId === availableRoom.id ? 'border-blue-500 bg-blue-50' : ''
                                                                    }`}
                                                            >
                                                                <div className="flex justify-between items-start">
                                                                    <span className="font-medium text-gray-800">
                                                                        {availableRoom.roomNumber}
                                                                    </span>
                                                                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-full">
                                                                        {availableRoom.type.name}
                                                                    </span>
                                                                </div>
                                                                <div className="mt-2 text-xs text-gray-500">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="flex items-center">
                                                                            <Snowflake className="w-3 h-3 mr-1" />
                                                                            AC: ₹{getRoomPrice(availableRoom, true)}
                                                                        </span>
                                                                        <span className="flex items-center">
                                                                            <Sun className="w-3 h-3 mr-1" />
                                                                            Non-AC: ₹{getRoomPrice(availableRoom, false)}
                                                                        </span>
                                                                    </div>
                                                                    {bookingType !== 'normal' && (
                                                                        <div className="text-xs text-blue-600 mt-1">
                                                                            {bookingType === 'online' ? 'Online Rate' : 'MMT Rate'}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Room Change Indicator */}
                                            {room.id && roomChanges.some((change) => change.bookingRoomId === room.id) && (
                                                <div className="px-5 py-3 bg-yellow-50 border-b border-yellow-100 flex items-center">
                                                    <ArrowRight className="w-4 h-4 text-yellow-600 mr-2" />
                                                    <span className="text-sm text-yellow-700">
                                                        Room will be changed
                                                    </span>
                                                </div>
                                            )}

                                            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                                                {/* Date Inputs */}
                                                <div className="space-y-4">
                                                    <div className="space-y-1">
                                                        <label className="block text-sm font-medium text-gray-700">
                                                            Check-In
                                                        </label>
                                                        <div className="relative">
                                                            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                                            <input
                                                                type="datetime-local"
                                                                value={room.checkIn}
                                                                onChange={(e) => handleRoomChange(index, 'checkIn', e.target.value)}
                                                                className="pl-10 w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="block text-sm font-medium text-gray-700">
                                                            Check-Out
                                                        </label>
                                                        <div className="relative">
                                                            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                                            <input
                                                                type="datetime-local"
                                                                value={room.checkOut}
                                                                onChange={(e) => handleRoomChange(index, 'checkOut', e.target.value)}
                                                                className="pl-10 w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Occupancy Inputs */}
                                                <div className="space-y-4">
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div className="space-y-1">
                                                            <label className="block text-sm font-medium text-gray-700">
                                                                Adults
                                                            </label>
                                                            <input
                                                                type="number"
                                                                value={room.adults}
                                                                onChange={(e) => handleRoomChange(index, 'adults', Number(e.target.value))}
                                                                min="1"
                                                                className="w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                            />
                                                        </div>

                                                        <div className="space-y-1">
                                                            <label className="block text-sm font-medium text-gray-700">
                                                                Children
                                                            </label>
                                                            <input
                                                                type="number"
                                                                value={room.children}
                                                                onChange={(e) => handleRoomChange(index, 'children', Number(e.target.value))}
                                                                min="0"
                                                                className="w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="block text-sm font-medium text-gray-700">
                                                            Extra Beds
                                                        </label>
                                                        <input
                                                            type="number"
                                                            value={room.extraBeds}
                                                            onChange={(e) => handleRoomChange(index, 'extraBeds', Number(e.target.value))}
                                                            min="0"
                                                            className="w-full rounded-lg border border-gray-300 py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                        />
                                                    </div>

                                                    {/* AC Checkbox */}
                                                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                                                        <input
                                                            type="checkbox"
                                                            id={`isAc-${index}`}
                                                            checked={room.isAc}
                                                            onChange={(e) => handleRoomChange(index, 'isAc', e.target.checked)}
                                                            className="h-5 w-5 text-blue-600 rounded focus:ring-blue-500 border-gray-300"
                                                        />
                                                        <label
                                                            htmlFor={`isAc-${index}`}
                                                            className="text-sm font-medium text-gray-700 flex-1"
                                                        >
                                                            Air Conditioning
                                                            {selectedRoom && (
                                                                <span className="ml-2 text-blue-600">
                                                                    (₹{roomPrice})
                                                                </span>
                                                            )}
                                                        </label>
                                                    </div>

                                                    {/* Check-in Now Checkbox */}
                                                    <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg border border-green-100">
                                                        <input
                                                            type="checkbox"
                                                            id={`isCheckIn-${index}`}
                                                            checked={room.isCheckIn || false}
                                                            onChange={(e) => handleRoomChange(index, 'isCheckIn', e.target.checked)}
                                                            className="h-5 w-5 text-green-600 rounded focus:ring-green-500 border-gray-300"
                                                        />
                                                        <label
                                                            htmlFor={`isCheckIn-${index}`}
                                                            className="text-sm font-medium text-gray-700 flex-1 flex items-center gap-2"
                                                        >
                                                            <span>Check-in Now</span>
                                                            {room.isCheckIn && (
                                                                <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                                                                    Will be checked in
                                                                </span>
                                                            )}
                                                        </label>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="border-t border-gray-200 pt-6 flex flex-col sm:flex-row justify-end gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-all duration-200 font-medium"
                                disabled={isSubmitting}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 flex items-center justify-center gap-2 font-medium shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Updating Booking...
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        Update Booking
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};
