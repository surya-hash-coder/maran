// // app/reports/monthly/page.tsx
// 'use client';

// import { useState } from 'react';
// import { toast } from 'react-toastify';
// import { Download, Calendar, Loader2 } from 'lucide-react';

// interface ReportData {
//     id: number;
//     invoiceDate: string;
//     invoiceId: string;
//     customerType: string;
//     gstType: string;
//     originalTaxableValue: number;
//     originalTax: number;
//     ogInvoiceValue: number;
//     payType: string;
// }

// export default function MonthlyReportPage() {
//     const [selectedMonth, setSelectedMonth] = useState('');
//     const [selectedYear, setSelectedYear] = useState('');
//     const [reportData, setReportData] = useState<ReportData[]>([]);
//     const [loading, setLoading] = useState(false);
//     const [downloading, setDownloading] = useState(false);

//     const currentYear = new Date().getFullYear();
//     const years = Array.from({ length: 10 }, (_, i) => currentYear - i);
//     const months = [
//         { value: '01', label: 'January' },
//         { value: '02', label: 'February' },
//         { value: '03', label: 'March' },
//         { value: '04', label: 'April' },
//         { value: '05', label: 'May' },
//         { value: '06', label: 'June' },
//         { value: '07', label: 'July' },
//         { value: '08', label: 'August' },
//         { value: '09', label: 'September' },
//         { value: '10', label: 'October' },
//         { value: '11', label: 'November' },
//         { value: '12', label: 'December' },
//     ];

//     const fetchReport = async () => {
//         if (!selectedMonth || !selectedYear) {
//             toast.error('Please select both month and year');
//             return;
//         }

//         setLoading(true);
//         try {
//             const response = await fetch(
//                 `/api/reports/monthly?month=${selectedMonth}&year=${selectedYear}`
//             );

//             if (!response.ok) {
//                 throw new Error('Failed to fetch report');
//             }

//             const data = await response.json();
//             setReportData(data);

//             if (data.length === 0) {
//                 toast.info('No taxable bookings found for the selected period');
//             } else {
//                 toast.success(`Found ${data.length} taxable bookings`);
//             }
//         } catch (error) {
//             console.error('Error fetching report:', error);
//             toast.error('Failed to fetch report data');
//         } finally {
//             setLoading(false);
//         }
//     };

//     const downloadExcel = async () => {
//         if (reportData.length === 0) {
//             toast.error('No data to download');
//             return;
//         }

//         setDownloading(true);
//         try {
//             const response = await fetch(
//                 `/api/reports/monthly/download?month=${selectedMonth}&year=${selectedYear}`
//             );

//             if (!response.ok) {
//                 throw new Error('Failed to download report');
//             }

//             const blob = await response.blob();
//             const url = window.URL.createObjectURL(blob);
//             const a = document.createElement('a');
//             a.href = url;
//             a.download = `monthly-report-${selectedYear}-${selectedMonth}.xlsx`;
//             document.body.appendChild(a);
//             a.click();
//             window.URL.revokeObjectURL(url);
//             document.body.removeChild(a);

//             toast.success('Report downloaded successfully');
//         } catch (error) {
//             console.error('Error downloading report:', error);
//             toast.error('Failed to download report');
//         } finally {
//             setDownloading(false);
//         }
//     };

//     return (
//         <div className="min-h-screen bg-gray-50 p-6">
//             <div className="max-w-7xl mx-auto">
//                 <div className="bg-white rounded-lg shadow-md p-6 mb-6">
//                     <h1 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
//                         <Calendar className="w-6 h-6" />
//                         Monthly Taxable Bookings Report
//                     </h1>

//                     {/* Month and Year Selection */}
//                     <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
//                         <div>
//                             <label className="block text-sm font-medium text-gray-700 mb-2">
//                                 Select Month
//                             </label>
//                             <select
//                                 value={selectedMonth}
//                                 onChange={(e) => setSelectedMonth(e.target.value)}
//                                 className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                             >
//                                 <option value="">Choose month...</option>
//                                 {months.map((month) => (
//                                     <option key={month.value} value={month.value}>
//                                         {month.label}
//                                     </option>
//                                 ))}
//                             </select>
//                         </div>

//                         <div>
//                             <label className="block text-sm font-medium text-gray-700 mb-2">
//                                 Select Year
//                             </label>
//                             <select
//                                 value={selectedYear}
//                                 onChange={(e) => setSelectedYear(e.target.value)}
//                                 className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                             >
//                                 <option value="">Choose year...</option>
//                                 {years.map((year) => (
//                                     <option key={year} value={year}>
//                                         {year}
//                                     </option>
//                                 ))}
//                             </select>
//                         </div>

//                         <div className="flex items-end">
//                             <button
//                                 onClick={fetchReport}
//                                 disabled={loading || !selectedMonth || !selectedYear}
//                                 className="w-full px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
//                             >
//                                 {loading ? (
//                                     <>
//                                         <Loader2 className="w-4 h-4 animate-spin" />
//                                         Loading...
//                                     </>
//                                 ) : (
//                                     'Generate Report'
//                                 )}
//                             </button>
//                         </div>
//                     </div>

//                     {/* Download Button */}
//                     {reportData.length > 0 && (
//                         <div className="flex justify-end mb-4">
//                             <button
//                                 onClick={downloadExcel}
//                                 disabled={downloading}
//                                 className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
//                             >
//                                 {downloading ? (
//                                     <>
//                                         <Loader2 className="w-4 h-4 animate-spin" />
//                                         Downloading...
//                                     </>
//                                 ) : (
//                                     <>
//                                         <Download className="w-4 h-4" />
//                                         Download Excel
//                                     </>
//                                 )}
//                             </button>
//                         </div>
//                     )}
//                 </div>

//                 {/* Report Table */}
//                 {reportData.length > 0 && (
//                     <div className="bg-white rounded-lg shadow-md overflow-hidden">
//                         <div className="overflow-x-auto">
//                             <table className="min-w-full divide-y divide-gray-200">
//                                 <thead className="bg-gray-100">
//                                     <tr>
//                                         <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             ID
//                                         </th>
//                                         <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Invoice Date
//                                         </th>
//                                         <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Invoice ID
//                                         </th>
//                                         <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Customer Type
//                                         </th>
//                                         <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             GST Type
//                                         </th>
//                                         <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Taxable Value
//                                         </th>
//                                         <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Tax
//                                         </th>
//                                         <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Invoice Value
//                                         </th>
//                                         <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
//                                             Payment Type
//                                         </th>
//                                     </tr>
//                                 </thead>
//                                 <tbody className="bg-white divide-y divide-gray-200">
//                                     {reportData.map((row) => (
//                                         <tr key={row.id} className="hover:bg-gray-50">
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
//                                                 {row.id}
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
//                                                 {new Date(row.invoiceDate).toLocaleString('en-IN', {
//                                                     timeZone: 'Asia/Kolkata',
//                                                     day: '2-digit',
//                                                     month: '2-digit',
//                                                     year: 'numeric',
//                                                     hour: '2-digit',
//                                                     minute: '2-digit',
//                                                 })
//                                                 }
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
//                                                 {row.invoiceId}
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm">
//                                                 <span
//                                                     className={`px-2 py-1 rounded-full text-xs font-medium ${row.customerType === 'company'
//                                                         ? 'bg-blue-100 text-blue-800'
//                                                         : 'bg-gray-100 text-gray-800'
//                                                         }`}
//                                                 >
//                                                     {row.customerType}
//                                                 </span>
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm">
//                                                 <span
//                                                     className={`px-2 py-1 rounded-full text-xs font-medium ${row.gstType === 'central'
//                                                         ? 'bg-purple-100 text-purple-800'
//                                                         : 'bg-green-100 text-green-800'
//                                                         }`}
//                                                 >
//                                                     {row.gstType}
//                                                 </span>
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
//                                                 ₹{row.originalTaxableValue.toFixed(2)}
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
//                                                 ₹{row.originalTax.toFixed(2)}
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
//                                                 ₹{row.ogInvoiceValue.toFixed(2)}
//                                             </td>
//                                             <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
//                                                 {row.payType}
//                                             </td>
//                                         </tr>
//                                     ))}
//                                 </tbody>
//                                 <tfoot className="bg-gray-50">
//                                     <tr>
//                                         <td
//                                             colSpan={5}
//                                             className="px-6 py-4 text-sm font-bold text-gray-900 text-right"
//                                         >
//                                             Total:
//                                         </td>
//                                         <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
//                                             ₹
//                                             {reportData
//                                                 .reduce((sum, row) => sum + row.originalTaxableValue, 0)
//                                                 .toFixed(2)}
//                                         </td>
//                                         <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
//                                             ₹
//                                             {reportData
//                                                 .reduce((sum, row) => sum + row.originalTax, 0)
//                                                 .toFixed(2)}
//                                         </td>
//                                         <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
//                                             ₹
//                                             {reportData
//                                                 .reduce((sum, row) => sum + row.ogInvoiceValue, 0)
//                                                 .toFixed(2)}
//                                         </td>
//                                         <td></td>
//                                     </tr>
//                                 </tfoot>
//                             </table>
//                         </div>
//                     </div>
//                 )}

//                 {/* Empty State */}
//                 {!loading && reportData.length === 0 && selectedMonth && selectedYear && (
//                     <div className="bg-white rounded-lg shadow-md p-12 text-center">
//                         <div className="text-gray-400 mb-4">
//                             <Calendar className="w-16 h-16 mx-auto" />
//                         </div>
//                         <h3 className="text-lg font-medium text-gray-900 mb-2">
//                             No Data Found
//                         </h3>
//                         <p className="text-gray-500">
//                             No taxable bookings found for the selected period.
//                         </p>
//                     </div>
//                 )}
//             </div>
//         </div>
//     );
// }


// app/reports/monthly/page.tsx
'use client';

import { useState } from 'react';
import { toast } from 'react-toastify';
import { Download, Calendar, Loader2, TrendingUp, Wallet, CreditCard, Smartphone, IndianRupee } from 'lucide-react';

interface PaymentBreakdown {
    cash: number;
    card: number;
    upi: number;
    total: number;
}

interface ReportData {
    id: number;
    invoiceDate: string;
    invoiceId: string;
    customerType: string;
    gstType: string;
    originalTaxableValue: number;
    originalTax: number;
    ogInvoiceValue: number;
    payType: string;
    paymentBreakdown: PaymentBreakdown;
    isTaxable: boolean;
    _debug?: any;
}

interface PaymentStats {
    totalPayment: number;
    totalCash: number;
    totalOnline: number;
    totalCard: number;
    totalUpi: number;
    count: {
        cash: number;
        card: number;
        upi: number;
    };
}

interface SummaryStats {
    totalBills: number;
    taxableBills: number;
    nonTaxableBills: number;
    totalInvoiceValue: number;
    totalTaxableValue: number;
    totalTax: number;
}

interface ReportResponse {
    data: ReportData[];
    stats: {
        payment: PaymentStats;
        summary: SummaryStats;
    };
    filters: {
        month: string;
        year: string;
        taxFilter: string;
    };
}

export default function MonthlyReportPage() {
    const [selectedMonth, setSelectedMonth] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedTaxFilter, setSelectedTaxFilter] = useState('both');
    const [reportResponse, setReportResponse] = useState<ReportResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [downloading, setDownloading] = useState(false);

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 10 }, (_, i) => currentYear - i);
    const months = [
        { value: '01', label: 'January' },
        { value: '02', label: 'February' },
        { value: '03', label: 'March' },
        { value: '04', label: 'April' },
        { value: '05', label: 'May' },
        { value: '06', label: 'June' },
        { value: '07', label: 'July' },
        { value: '08', label: 'August' },
        { value: '09', label: 'September' },
        { value: '10', label: 'October' },
        { value: '11', label: 'November' },
        { value: '12', label: 'December' },
    ];

    const taxFilters = [
        { value: 'both', label: 'Both Tax & Non-Tax' },
        { value: 'tax', label: 'Taxable Only' },
        { value: 'non-tax', label: 'Non-Taxable Only' },
    ];

    const fetchReport = async () => {
        if (!selectedMonth || !selectedYear) {
            toast.error('Please select both month and year');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(
                `/api/reports/monthly?month=${selectedMonth}&year=${selectedYear}&taxFilter=${selectedTaxFilter}`
            );

            if (!response.ok) {
                throw new Error('Failed to fetch report');
            }

            const data = await response.json();
            setReportResponse(data);

            if (data.data.length === 0) {
                toast.info('No bookings found for the selected period');
            } else {
                toast.success(`Found ${data.data.length} bookings`);
            }
        } catch (error) {
            console.error('Error fetching report:', error);
            toast.error('Failed to fetch report data');
        } finally {
            setLoading(false);
        }
    };

    const downloadExcel = async () => {
        if (!reportResponse || reportResponse.data.length === 0) {
            toast.error('No data to download');
            return;
        }

        setDownloading(true);
        try {
            const response = await fetch(
                `/api/reports/monthly/download?month=${selectedMonth}&year=${selectedYear}&taxFilter=${selectedTaxFilter}`
            );

            if (!response.ok) {
                throw new Error('Failed to download report');
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `monthly-report-${selectedYear}-${selectedMonth}-${selectedTaxFilter}.xlsx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

            toast.success('Report downloaded successfully');
        } catch (error) {
            console.error('Error downloading report:', error);
            toast.error('Failed to download report');
        } finally {
            setDownloading(false);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    };

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-[1350] mx-auto">
                <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                    <h1 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                        <Calendar className="w-6 h-6" />
                        Monthly Bookings Report
                    </h1>

                    {/* Filters Section */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Select Month
                            </label>
                            <select
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                            >
                                <option value="">Choose month...</option>
                                {months.map((month) => (
                                    <option key={month.value} value={month.value}>
                                        {month.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Select Year
                            </label>
                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                            >
                                <option value="">Choose year...</option>
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Tax Filter
                            </label>
                            <select
                                value={selectedTaxFilter}
                                onChange={(e) => setSelectedTaxFilter(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                            >
                                {taxFilters.map((filter) => (
                                    <option key={filter.value} value={filter.value}>
                                        {filter.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-end">
                            <button
                                onClick={fetchReport}
                                disabled={loading || !selectedMonth || !selectedYear}
                                className="w-full px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Loading...
                                    </>
                                ) : (
                                    'Generate Report'
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Statistics Cards */}
                {reportResponse && reportResponse.data.length > 0 && (
                    <>
                        {/* Payment Statistics */}
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
                            <div className="bg-white rounded-lg shadow-md p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-medium text-gray-500">Total Payment</h3>
                                    <IndianRupee className="w-5 h-5 text-blue-600" />
                                </div>
                                <p className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(reportResponse.stats.payment.totalPayment)}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {reportResponse.data.length} transactions
                                </p>
                            </div>

                            <div className="bg-white rounded-lg shadow-md p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-medium text-gray-500">Cash</h3>
                                    <Wallet className="w-5 h-5 text-green-600" />
                                </div>
                                <p className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(reportResponse.stats.payment.totalCash)}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {reportResponse.stats.payment.count.cash} transactions
                                </p>
                            </div>

                            <div className="bg-white rounded-lg shadow-md p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-medium text-gray-500">Card</h3>
                                    <CreditCard className="w-5 h-5 text-purple-600" />
                                </div>
                                <p className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(reportResponse.stats.payment.totalCard)}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {reportResponse.stats.payment.count.card} transactions
                                </p>
                            </div>

                            <div className="bg-white rounded-lg shadow-md p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-medium text-gray-500">UPI</h3>
                                    <Smartphone className="w-5 h-5 text-orange-600" />
                                </div>
                                <p className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(reportResponse.stats.payment.totalUpi)}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {reportResponse.stats.payment.count.upi} transactions
                                </p>
                            </div>

                            <div className="bg-white rounded-lg shadow-md p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-medium text-gray-500">Total Online</h3>
                                    <TrendingUp className="w-5 h-5 text-indigo-600" />
                                </div>
                                <p className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(reportResponse.stats.payment.totalOnline)}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    Card + UPI
                                </p>
                            </div>
                        </div>

                        {/* Summary Statistics */}
                        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                            <h3 className="text-lg font-semibold text-gray-800 mb-4">Summary</h3>
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                <div>
                                    <p className="text-sm text-gray-500">Total Bills</p>
                                    <p className="text-xl font-bold text-gray-900">{reportResponse.stats.summary.totalBills}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Taxable Bills</p>
                                    <p className="text-xl font-bold text-green-600">{reportResponse.stats.summary.taxableBills}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Non-Taxable Bills</p>
                                    <p className="text-xl font-bold text-gray-600">{reportResponse.stats.summary.nonTaxableBills}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Total Taxable Value</p>
                                    <p className="text-xl font-bold text-gray-900">{formatCurrency(reportResponse.stats.summary.totalTaxableValue)}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Total Tax</p>
                                    <p className="text-xl font-bold text-gray-900">{formatCurrency(reportResponse.stats.summary.totalTax)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Download Button */}
                        <div className="flex justify-end mb-4">
                            <button
                                onClick={downloadExcel}
                                disabled={downloading}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
                            >
                                {downloading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Downloading...
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-4 h-4" />
                                        Download Excel
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Report Table */}
                        <div className="bg-white rounded-lg shadow-md overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                ID
                                            </th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Invoice Date
                                            </th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Invoice ID
                                            </th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Customer Type
                                            </th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                GST Type
                                            </th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Taxable Value
                                            </th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Tax
                                            </th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Invoice Value
                                            </th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Payment Type
                                            </th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                                                Payment Breakdown
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {reportResponse.data.map((row) => (
                                            <tr key={row.id} className="hover:bg-gray-50">
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                    {row.id}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                    {new Date(row.invoiceDate).toLocaleString('en-IN', {
                                                        timeZone: 'Asia/Kolkata',
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        year: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                    {row.invoiceId}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                    <span
                                                        className={`px-2 py-1 rounded-full text-xs font-medium ${row.customerType === 'company'
                                                            ? 'bg-blue-100 text-blue-800'
                                                            : 'bg-gray-100 text-gray-800'
                                                            }`}
                                                    >
                                                        {row.customerType}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                    <span
                                                        className={`px-2 py-1 rounded-full text-xs font-medium ${row.gstType === 'central'
                                                            ? 'bg-purple-100 text-purple-800'
                                                            : 'bg-green-100 text-green-800'
                                                            }`}
                                                    >
                                                        {row.gstType}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                                                    {formatCurrency(row.originalTaxableValue)}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                                                    {formatCurrency(row.originalTax)}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
                                                    {formatCurrency(row.ogInvoiceValue)}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                    <span
                                                        className={`px-2 py-1 rounded-full text-xs font-medium ${row.payType === 'cash'
                                                            ? 'bg-green-100 text-green-800'
                                                            : row.payType === 'card'
                                                                ? 'bg-purple-100 text-purple-800'
                                                                : 'bg-orange-100 text-orange-800'
                                                            }`}
                                                    >
                                                        {row.payType}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                                                    <div className="text-xs space-y-1">
                                                        {row.paymentBreakdown.cash > 0 && (
                                                            <div className="flex justify-between gap-2">
                                                                <span className="text-gray-500">Cash:</span>
                                                                <span className="font-medium">{formatCurrency(row.paymentBreakdown.cash)}</span>
                                                            </div>
                                                        )}
                                                        {row.paymentBreakdown.card > 0 && (
                                                            <div className="flex justify-between gap-2">
                                                                <span className="text-gray-500">Card:</span>
                                                                <span className="font-medium">{formatCurrency(row.paymentBreakdown.card)}</span>
                                                            </div>
                                                        )}
                                                        {row.paymentBreakdown.upi > 0 && (
                                                            <div className="flex justify-between gap-2">
                                                                <span className="text-gray-500">UPI:</span>
                                                                <span className="font-medium">{formatCurrency(row.paymentBreakdown.upi)}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot className="bg-gray-50">
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-6 py-4 text-sm font-bold text-gray-900 text-right"
                                            >
                                                Total:
                                            </td>
                                            <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                                                {formatCurrency(reportResponse.stats.summary.totalTaxableValue)}
                                            </td>
                                            <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                                                {formatCurrency(reportResponse.stats.summary.totalTax)}
                                            </td>
                                            <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                                                {formatCurrency(reportResponse.stats.summary.totalInvoiceValue)}
                                            </td>
                                            <td colSpan={2}></td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </>
                )}

                {/* Empty State */}
                {!loading && reportResponse?.data.length === 0 && selectedMonth && selectedYear && (
                    <div className="bg-white rounded-lg shadow-md p-12 text-center">
                        <div className="text-gray-400 mb-4">
                            <Calendar className="w-16 h-16 mx-auto" />
                        </div>
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                            No Data Found
                        </h3>
                        <p className="text-gray-500">
                            No bookings found for {months.find(m => m.value === selectedMonth)?.label} {selectedYear} with the selected tax filter.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
