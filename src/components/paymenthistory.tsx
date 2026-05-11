// 'use client'

// import { useState, useEffect } from 'react'
// import { CreditCard, Clock, CheckCircle, XCircle, DollarSign, Calendar, User, X } from 'lucide-react'

// interface Payment {
//     id: number
//     amount: number
//     method: number
//     date: Date
//     isadvance: boolean
//     transactionid?: string | null
//     note?: string | null
//     status: boolean
//     bill?: {
//         id: number
//         invoiceId?: string | null
//         totalAmount: number
//     } | null
// }

// interface PaymentHistoryModalProps {
//     bookingId: number
//     onClose: () => void
// }

// const PaymentHistoryModal = ({ bookingId, onClose }: PaymentHistoryModalProps) => {
//     const [payments, setPayments] = useState<Payment[]>([])
//     const [loading, setLoading] = useState(true)
//     const [error, setError] = useState<string | null>(null)
//     const [bookingInfo, setBookingInfo] = useState({
//         bookingRef: '',
//         customerName: ''
//     })

//     useEffect(() => {
//         const fetchPayments = async () => {
//             try {
//                 setLoading(true)
//                 const response = await fetch(`/api/payments?bookingId=${bookingId}`)
//                 const data = await response.json()

//                 if (!response.ok) {
//                     throw new Error(data.error || 'Failed to fetch payments')
//                 }

//                 setPayments(data.data.payments)
//                 setBookingInfo({
//                     bookingRef: data.data.bookingRef,
//                     customerName: data.data.customerName
//                 })
//             } catch (err) {
//                 setError(err instanceof Error ? err.message : 'An unknown error occurred')
//             } finally {
//                 setLoading(false)
//             }
//         }

//         fetchPayments()
//     }, [bookingId])

//     const getMethodName = (method: number) => {
//         switch (method) {
//             case 0: return 'Cash'
//             case 1: return 'Card'
//             case 2: return 'Online'
//             default: return 'Unknown'
//         }
//     }

//     const getMethodIcon = (method: number) => {
//         switch (method) {
//             case 0: return <DollarSign size={16} className="text-green-500" />
//             case 1: return <CreditCard size={16} className="text-blue-500" />
//             case 2: return <CreditCard size={16} className="text-purple-500" />
//             default: return <CreditCard size={16} />
//         }
//     }

//     const getStatusIcon = (status: boolean) => {
//         return status ? (
//             <CheckCircle className="text-green-500" size={16} />
//         ) : (
//             <XCircle className="text-red-500" size={16} />
//         )
//     }

//     return (
//         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
//             <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
//                 <div className="sticky top-0 bg-white p-4 border-b flex justify-between items-center">
//                     <h2 className="text-xl font-bold">Payment History</h2>
//                     <button
//                         onClick={onClose}
//                         className="text-gray-500 hover:text-gray-700"
//                     >
//                         <X size={24} />
//                     </button>
//                 </div>

//                 <div className="p-6">
//                     {loading ? (
//                         <div className="text-center py-8">Loading payment history...</div>
//                     ) : error ? (
//                         <div className="text-center text-red-500 py-8">Error: {error}</div>
//                     ) : payments.length === 0 ? (
//                         <div className="text-center py-8">No payments found for this booking</div>
//                     ) : (
//                         <>
//                             <div className="bg-gray-50 p-4 rounded-lg mb-6">
//                                 <div className="flex items-center gap-4">
//                                     <div className="bg-blue-100 p-3 rounded-full">
//                                         <CreditCard size={24} className="text-blue-600" />
//                                     </div>
//                                     <div>
//                                         <h3 className="font-bold">Booking: {bookingInfo.bookingRef}</h3>
//                                         <p className="text-gray-600 flex items-center gap-2">
//                                             <User size={16} /> {bookingInfo.customerName}
//                                         </p>
//                                     </div>
//                                 </div>
//                             </div>

//                             <div className="space-y-4">
//                                 {payments.map((payment) => (
//                                     <div key={payment.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
//                                         <div className="flex justify-between items-start mb-3">
//                                             <div className="flex items-center gap-3">
//                                                 {getMethodIcon(payment.method)}
//                                                 <div>
//                                                     <h4 className="font-medium">
//                                                         {payment.isadvance ? 'Advance Payment' : 'Final Payment'}
//                                                     </h4>
//                                                     <p className="text-sm text-gray-500 flex items-center gap-2">
//                                                         <Calendar size={14} />
//                                                         {new Date(payment.date).toLocaleDateString('en-US', {
//                                                             year: 'numeric',
//                                                             month: 'short',
//                                                             day: 'numeric',
//                                                             hour: '2-digit',
//                                                             minute: '2-digit'
//                                                         })}
//                                                     </p>
//                                                 </div>
//                                             </div>
//                                             <div className="flex items-center gap-2">
//                                                 <span className="font-bold text-lg">
//                                                     ₹{payment.amount}
//                                                 </span>
//                                                 {getStatusIcon(payment.status)}
//                                             </div>
//                                         </div>

//                                         <div className="grid grid-cols-2 gap-4 mt-3">
//                                             <div>
//                                                 <p className="text-sm text-gray-500">Payment Method</p>
//                                                 <p className="font-medium">{getMethodName(payment.method)}</p>
//                                             </div>
//                                             <div>
//                                                 <p className="text-sm text-gray-500">Transaction ID</p>
//                                                 <p className="font-medium">{payment.transactionid || 'N/A'}</p>
//                                             </div>
//                                         </div>

//                                         {payment.bill && (
//                                             <div className="mt-3">
//                                                 <p className="text-sm text-gray-500">Bill Reference</p>
//                                                 <p className="font-medium">
//                                                     {payment.bill.invoiceId || `Bill #${payment.bill.id}`}
//                                                 </p>
//                                             </div>
//                                         )}

//                                         {payment.note && (
//                                             <div className="mt-3 p-3 bg-yellow-50 rounded-lg">
//                                                 <p className="text-sm text-gray-500">Note</p>
//                                                 <p className="text-gray-700">{payment.note}</p>
//                                             </div>
//                                         )}
//                                     </div>
//                                 ))}
//                             </div>
//                         </>
//                     )}
//                 </div>
//             </div>
//         </div>
//     )
// }

// export default PaymentHistoryModal

'use client'

import { useState, useEffect } from 'react'
import { CreditCard, Clock, CheckCircle, XCircle, DollarSign, Calendar, User, X, RefreshCw, ArrowLeftRight } from 'lucide-react'

interface Payment {
    id: number
    amount: number
    method: number
    date: Date
    isadvance: boolean
    transactionid?: string | null
    note?: string | null
    status: boolean
    bill?: {
        id: number
        invoiceId?: string | null
        totalAmount: number
    } | null
}

interface PaymentHistoryModalProps {
    bookingId: number
    onClose: () => void
}

const PaymentHistoryModal = ({ bookingId, onClose }: PaymentHistoryModalProps) => {
    const [payments, setPayments] = useState<Payment[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [bookingInfo, setBookingInfo] = useState({
        bookingRef: '',
        customerName: ''
    })

    useEffect(() => {
        const fetchPayments = async () => {
            try {
                setLoading(true)
                const response = await fetch(`/api/payments?bookingId=${bookingId}`)
                const data = await response.json()

                if (!response.ok) {
                    throw new Error(data.error || 'Failed to fetch payments')
                }

                setPayments(data.data.payments)
                setBookingInfo({
                    bookingRef: data.data.bookingRef,
                    customerName: data.data.customerName
                })
            } catch (err) {
                setError(err instanceof Error ? err.message : 'An unknown error occurred')
            } finally {
                setLoading(false)
            }
        }

        fetchPayments()
    }, [bookingId])

    const getMethodName = (method: number) => {
        switch (method) {
            case 0: return 'Cash'
            case 1: return 'Card'
            case 2: return 'Online'
            default: return 'Unknown'
        }
    }

    const getMethodIcon = (method: number) => {
        switch (method) {
            case 0: return <DollarSign size={16} className="text-green-500" />
            case 1: return <CreditCard size={16} className="text-blue-500" />
            case 2: return <CreditCard size={16} className="text-purple-500" />
            default: return <CreditCard size={16} />
        }
    }

    const getStatusIcon = (status: boolean) => {
        return status ? (
            <CheckCircle className="text-green-500" size={16} />
        ) : (
            <XCircle className="text-red-500" size={16} />
        )
    }

    // Separate payments into positive and negative (refunds)
    const positivePayments = payments.filter(p => p.amount > 0)
    const refundPayments = payments.filter(p => p.amount < 0)

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        }).format(Math.abs(amount))
    }

    const getPaymentTypeIcon = (amount: number) => {
        if (amount < 0) {
            return <RefreshCw size={16} className="text-red-500" />
        }
        return <ArrowLeftRight size={16} className="text-green-500" />
    }

    const getPaymentTypeText = (amount: number, isAdvance: boolean) => {
        if (amount < 0) {
            return 'Refund'
        }
        return isAdvance ? 'Advance Payment' : 'Final Payment'
    }

    const getPaymentTypeStyles = (amount: number) => {
        if (amount < 0) {
            return {
                bg: 'bg-red-50',
                border: 'border-red-200',
                amountColor: 'text-red-600',
                iconBg: 'bg-red-100'
            }
        }
        return {
            bg: 'bg-white',
            border: 'border-gray-200',
            amountColor: 'text-green-600',
            iconBg: 'bg-blue-100'
        }
    }

    // Calculate totals
    const totalPaid = positivePayments.reduce((sum, p) => sum + p.amount, 0)
    const totalRefunded = refundPayments.reduce((sum, p) => sum + Math.abs(p.amount), 0)
    const netPayment = totalPaid - totalRefunded

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-white p-4 border-b flex justify-between items-center">
                    <h2 className="text-xl font-bold">Payment History</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700"
                    >
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6">
                    {loading ? (
                        <div className="text-center py-8">Loading payment history...</div>
                    ) : error ? (
                        <div className="text-center text-red-500 py-8">Error: {error}</div>
                    ) : payments.length === 0 ? (
                        <div className="text-center py-8">No payments found for this booking</div>
                    ) : (
                        <>
                            <div className="bg-gray-50 p-4 rounded-lg mb-6">
                                <div className="flex items-center gap-4">
                                    <div className="bg-blue-100 p-3 rounded-full">
                                        <CreditCard size={24} className="text-blue-600" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold">Booking: {bookingInfo.bookingRef}</h3>
                                        <p className="text-gray-600 flex items-center gap-2">
                                            <User size={16} /> {bookingInfo.customerName}
                                        </p>
                                    </div>
                                </div>

                                {/* Summary Cards */}
                                <div className="grid grid-cols-3 gap-3 mt-4">
                                    <div className="bg-green-50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-500">Total Paid</p>
                                        <p className="text-lg font-bold text-green-600">{formatCurrency(totalPaid)}</p>
                                    </div>
                                    {totalRefunded > 0 && (
                                        <div className="bg-red-50 p-3 rounded-lg">
                                            <p className="text-xs text-gray-500">Total Refunded</p>
                                            <p className="text-lg font-bold text-red-600">-{formatCurrency(totalRefunded)}</p>
                                        </div>
                                    )}
                                    <div className="bg-blue-50 p-3 rounded-lg">
                                        <p className="text-xs text-gray-500">Net Payment</p>
                                        <p className={`text-lg font-bold ${netPayment >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                                            {formatCurrency(netPayment)}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {/* Show Refunds First (if any) */}
                                {refundPayments.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-red-600 mb-2 flex items-center gap-2">
                                            <RefreshCw size={14} />
                                            Refunds
                                        </h4>
                                        {refundPayments.map((payment) => {
                                            const styles = getPaymentTypeStyles(payment.amount)
                                            return (
                                                <div key={payment.id} className={`border rounded-lg p-4 mb-3 ${styles.bg} ${styles.border} hover:shadow-md transition-shadow`}>
                                                    <div className="flex justify-between items-start mb-3">
                                                        <div className="flex items-center gap-3">
                                                            <div className={`p-2 rounded-full ${styles.iconBg}`}>
                                                                {getPaymentTypeIcon(payment.amount)}
                                                            </div>
                                                            <div>
                                                                <h4 className="font-medium text-red-600">
                                                                    {getPaymentTypeText(payment.amount, payment.isadvance)}
                                                                </h4>
                                                                <p className="text-sm text-gray-500 flex items-center gap-2">
                                                                    <Calendar size={14} />
                                                                    {new Date(payment.date).toLocaleDateString('en-US', {
                                                                        year: 'numeric',
                                                                        month: 'short',
                                                                        day: 'numeric',
                                                                        hour: '2-digit',
                                                                        minute: '2-digit'
                                                                    })}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span className={`font-bold text-lg ${styles.amountColor}`}>
                                                                -{formatCurrency(payment.amount)}
                                                            </span>
                                                            {getStatusIcon(payment.status)}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4 mt-3">
                                                        <div>
                                                            <p className="text-sm text-gray-500">Refund Method</p>
                                                            <p className="font-medium">{getMethodName(payment.method)}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-sm text-gray-500">Transaction ID</p>
                                                            <p className="font-medium">{payment.transactionid || 'N/A'}</p>
                                                        </div>
                                                    </div>

                                                    {payment.note && (
                                                        <div className="mt-3 p-3 bg-red-50 rounded-lg border border-red-100">
                                                            <p className="text-sm text-gray-500">Refund Note</p>
                                                            <p className="text-red-700">{payment.note}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}

                                {/* Show Payments */}
                                {positivePayments.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-green-600 mb-2 flex items-center gap-2">
                                            <ArrowLeftRight size={14} />
                                            Payments
                                        </h4>
                                        {positivePayments.map((payment) => {
                                            const styles = getPaymentTypeStyles(payment.amount)
                                            return (
                                                <div key={payment.id} className={`border rounded-lg p-4 mb-3 ${styles.bg} ${styles.border} hover:shadow-md transition-shadow`}>
                                                    <div className="flex justify-between items-start mb-3">
                                                        <div className="flex items-center gap-3">
                                                            {getMethodIcon(payment.method)}
                                                            <div>
                                                                <h4 className="font-medium">
                                                                    {getPaymentTypeText(payment.amount, payment.isadvance)}
                                                                </h4>
                                                                <p className="text-sm text-gray-500 flex items-center gap-2">
                                                                    <Calendar size={14} />
                                                                    {new Date(payment.date).toLocaleDateString('en-US', {
                                                                        year: 'numeric',
                                                                        month: 'short',
                                                                        day: 'numeric',
                                                                        hour: '2-digit',
                                                                        minute: '2-digit'
                                                                    })}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span className={`font-bold text-lg ${styles.amountColor}`}>
                                                                {formatCurrency(payment.amount)}
                                                            </span>
                                                            {getStatusIcon(payment.status)}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4 mt-3">
                                                        <div>
                                                            <p className="text-sm text-gray-500">Payment Method</p>
                                                            <p className="font-medium">{getMethodName(payment.method)}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-sm text-gray-500">Transaction ID</p>
                                                            <p className="font-medium">{payment.transactionid || 'N/A'}</p>
                                                        </div>
                                                    </div>

                                                    {payment.bill && (
                                                        <div className="mt-3">
                                                            <p className="text-sm text-gray-500">Bill Reference</p>
                                                            <p className="font-medium">
                                                                {payment.bill.invoiceId || `Bill #${payment.bill.id}`}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {payment.note && (
                                                        <div className="mt-3 p-3 bg-yellow-50 rounded-lg">
                                                            <p className="text-sm text-gray-500">Note</p>
                                                            <p className="text-gray-700">{payment.note}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}

export default PaymentHistoryModal
