// 'use client';

// import { useState } from 'react';
// import * as ExcelJS from 'exceljs';
// import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
// import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
// import { DatePicker } from '@mui/x-date-pickers/DatePicker';
// import { format, startOfMonth, endOfMonth } from 'date-fns';

// export default function CustomerReportPage() {
//   const today = new Date();
  
//   const [startDate, setStartDate] = useState<Date | null>(startOfMonth(today));
//   const [endDate, setEndDate] = useState<Date | null>(endOfMonth(today));
  
//   const [searchTerm, setSearchTerm] = useState('');
//   const [data, setData] = useState<any[]>([]);
//   const [loading, setLoading] = useState(false);

//   const generateReport = async () => {
//     if (!startDate || !endDate) {
//       alert("Please select both start and end dates.");
//       return;
//     }

//     setLoading(true);
//     const apiStartDate = startOfMonth(startDate).toISOString();
//     const apiEndDate = endOfMonth(endDate).toISOString();

//     try {
//       const res = await fetch(`/api/reports/customer-report?startDate=${apiStartDate}&endDate=${apiEndDate}`);
//       if (res.ok) {
//         const result = await res.json();
//         setData(result);
//       } else {
//         alert('Failed to generate report.');
//       }
//     } catch (error) {
//       console.error(error);
//       alert('Error connecting to server');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const downloadExcel = async () => {
//     if (data.length === 0) return alert("No data to export");

//     const workbook = new ExcelJS.Workbook();
//     const worksheet = workbook.addWorksheet('Customer Report');

//     // Added S.No column
//     worksheet.columns = [
//       { header: 'S.NO', key: 'sno', width: 10 },
//       { header: 'NAME', key: 'name', width: 30 },
//       { header: 'PHONE', key: 'phone', width: 20 },
//       { header: 'CHECK-IN', key: 'checkInDate', width: 15 },
//       { header: 'CHECK-OUT', key: 'checkOutDate', width: 15 },
//       { header: 'ADDRESS', key: 'address', width: 50 },
//     ];

//     worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
//     worksheet.getRow(1).fill = {
//       type: 'pattern',
//       pattern: 'solid',
//       fgColor: { argb: 'FF2563EB' }, 
//     };

//     const sortedData = [...data].sort((a, b) => 
//       new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime()
//     );

//     let currentMonthStr = '';
//     let serialNumber = 1;

//     sortedData.forEach((row) => {
//       const rowDate = new Date(row.rawDate);
//       const rowMonthStr = format(rowDate, 'MMMM yyyy');

//       if (rowMonthStr !== currentMonthStr) {
//         currentMonthStr = rowMonthStr;
        
//         // Merged across 6 columns now (A to F)
//         const dividerRow = worksheet.addRow([currentMonthStr]);
//         worksheet.mergeCells(`A${dividerRow.number}:F${dividerRow.number}`);
        
//         dividerRow.font = { bold: true, size: 12, color: { argb: 'FF000000' } };
//         dividerRow.fill = {
//           type: 'pattern',
//           pattern: 'solid',
//           fgColor: { argb: 'FFF3F4F6' }, 
//         };
//         dividerRow.alignment = { vertical: 'middle', horizontal: 'left' };
//       }

//       // Add the actual customer row with S.No
//       worksheet.addRow({
//         sno: serialNumber++,
//         name: row.name,
//         phone: row.phone,
//         checkInDate: row.checkInDate,
//         checkOutDate: row.checkOutDate,
//         address: row.address,
//       });
//     });

//     const buffer = await workbook.xlsx.writeBuffer();
//     const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
//     const url = window.URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = `Customer_Report_${format(startDate!, 'MMM_yyyy')}_to_${format(endDate!, 'MMM_yyyy')}.xlsx`;
//     a.click();
//     window.URL.revokeObjectURL(url);
//   };

//   const filteredData = data.filter(row => 
//     row.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
//     row.phone?.includes(searchTerm)
//   );

//   return (
//     <LocalizationProvider dateAdapter={AdapterDateFns}>
//       <div className="w-full">
//         <h1 className="text-2xl font-bold mb-6 text-gray-800">Customer Booking Report</h1>

//         <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-wrap items-end gap-4 w-full">
//           <div className="w-56">
//             <DatePicker
//               label="Start Month"
//               views={['year', 'month']}
//               value={startDate}
//               onChange={(newValue) => setStartDate(newValue)}
//               slotProps={{ textField: { size: 'small', fullWidth: true } }}
//             />
//           </div>

//           <div className="w-56">
//             <DatePicker
//               label="End Month"
//               views={['year', 'month']}
//               value={endDate}
//               onChange={(newValue) => setEndDate(newValue)}
//               slotProps={{ textField: { size: 'small', fullWidth: true } }}
//             />
//           </div>

//           <button 
//             onClick={generateReport}
//             disabled={loading}
//             className="bg-blue-600 text-white px-8 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-300 h-[40px] font-medium transition-colors"
//           >
//             {loading ? 'Generating...' : 'Generate'}
//           </button>
//         </div>

//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden w-full">
//           <div className="p-4 flex flex-wrap justify-between items-center gap-4 border-b border-gray-100">
//             <div className="flex flex-1 gap-2 max-w-2xl">
//               <input 
//                 type="text" 
//                 placeholder="Search by name or phone number" 
//                 value={searchTerm}
//                 onChange={(e) => setSearchTerm(e.target.value)}
//                 className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
//               />
//               <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
//                 Search
//               </button>
//             </div>
            
//             <div className="flex gap-2">
//               <button 
//                 onClick={downloadExcel}
//                 className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium"
//               >
//                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
//                 Download Excel
//               </button>
//             </div>
//           </div>

//           <div className="overflow-x-auto w-full">
//             <table className="min-w-full text-sm text-left">
//               <thead className="bg-blue-600 text-white uppercase tracking-wider">
//                 <tr>
//                   <th className="px-6 py-4 font-semibold text-center w-16">S.No</th>
//                   <th className="px-6 py-4 font-semibold">Name</th>
//                   <th className="px-6 py-4 font-semibold">Phone</th>
//                   <th className="px-6 py-4 font-semibold">Check-In</th>
//                   <th className="px-6 py-4 font-semibold">Check-Out</th>
//                   <th className="px-6 py-4 font-semibold">Address</th>
//                 </tr>
//               </thead>
//               <tbody className="divide-y divide-gray-100">
//                 {filteredData.length === 0 ? (
//                   <tr>
//                     <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
//                       {loading ? 'Loading data...' : 'No records found. Select dates and click Generate.'}
//                     </td>
//                   </tr>
//                 ) : (
//                   filteredData.map((row, index) => (
//                     <tr key={index} className="hover:bg-gray-50 transition-colors">
//                       <td className="px-6 py-4 text-center text-gray-500">{index + 1}</td>
//                       <td className="px-6 py-4 font-medium text-gray-900">{row.name}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.phone}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.checkInDate}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.checkOutDate}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.address}</td>
//                     </tr>
//                   ))
//                 )}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       </div>
//     </LocalizationProvider>
//   );
// }
// 'use client';

// import { useState } from 'react';
// import * as ExcelJS from 'exceljs';
// import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
// import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
// import { DatePicker } from '@mui/x-date-pickers/DatePicker';
// // import { format, startOfMonth, endOfMonth } from 'date-fns';
// import { format, startOfMonth, endOfMonth, parse, isValid, differenceInCalendarDays } from 'date-fns';
// // ── Helpers (put above the component) ──────────────────────────────
// const parseAnyDate = (val: any): Date | null => {
//   if (!val) return null;
//   if (val instanceof Date) return isNaN(val.getTime()) ? null : val;

//   const s = String(val).trim();
//   const formats = ['dd/MM/yyyy', 'd/M/yyyy', 'dd-MM-yyyy', 'dd.MM.yyyy', 'dd MMM yyyy', 'dd MMMM yyyy', 'yyyy-MM-dd'];
//   for (const f of formats) {
//     const d = parse(s, f, new Date());
//     if (isValid(d)) return d;
//   }
//   const fallback = new Date(s); // ISO strings
//   return isNaN(fallback.getTime()) ? null : fallback;
// };

// // Pure calendar date (no time / timezone shift) for Excel
// const toExcelDate = (d: Date) =>
//   new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
// export default function CustomerReportPage() {
//   const today = new Date();

//   const [startDate, setStartDate] = useState<Date | null>(startOfMonth(today));
//   const [endDate, setEndDate] = useState<Date | null>(endOfMonth(today));

//   const [searchTerm, setSearchTerm] = useState('');
//   const [data, setData] = useState<any[]>([]);
//   const [loading, setLoading] = useState(false);

//   const generateReport = async () => {
//     if (!startDate || !endDate) {
//       alert("Please select both start and end dates.");
//       return;
//     }

//     setLoading(true);
//     const apiStartDate = startOfMonth(startDate).toISOString();
//     const apiEndDate = endOfMonth(endDate).toISOString();

//     try {
//       const res = await fetch(`/api/reports/customer-report?startDate=${apiStartDate}&endDate=${apiEndDate}`);
//       if (res.ok) {
//         const result = await res.json();
//         setData(result);
//       } else {
//         alert('Failed to generate report.');
//       }
//     } catch (error) {
//       console.error(error);
//       alert('Error connecting to server');
//     } finally {
//       setLoading(false);
//     }
//   };

//   // const downloadExcel = async () => {
//   //   if (data.length === 0) return alert("No data to export");

//   //   const workbook = new ExcelJS.Workbook();
//   //   const worksheet = workbook.addWorksheet('Customer Report', {
//   //     views: [{ showGridLines: false }]
//   //   });

//   //   worksheet.columns = [
//   //     { key: 'sno', width: 8 },
//   //     { key: 'name', width: 25 },
//   //     { key: 'phone', width: 18 },
//   //     { key: 'checkInDate', width: 16 },
//   //     { key: 'checkOutDate', width: 16 },
//   //     { key: 'address', width: 55 },
//   //   ];

//   //   const lastColLetter = 'F';

//   //   // ── 1. Header Title Row ─────────────────────────────────────────────
//   //   const titleRow = worksheet.addRow(['CUSTOMER BOOKING REPORT']);
//   //   worksheet.mergeCells(`A${titleRow.number}:${lastColLetter}${titleRow.number}`);
//   //   titleRow.height = 30;
//   //   titleRow.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
//   //   titleRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
//   //   titleRow.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

//   //   // ── 2. Subtitle Row ─────────────────────────────────────────────────
//   //   const periodStr = `Period: ${format(startDate!, 'MMM yyyy')} - ${format(endDate!, 'MMM yyyy')}`;
//   //   const totalStr = `Total bookings: ${data.length}`;
//   //   const generatedStr = `Generated: ${format(new Date(), 'dd MMM yyyy, hh:mm a')}`;
//   //   const subtitleText = `${periodStr}   |   ${totalStr}   |   ${generatedStr}`;

//   //   const subtitleRow = worksheet.addRow([subtitleText]);
//   //   worksheet.mergeCells(`A${subtitleRow.number}:${lastColLetter}${subtitleRow.number}`);
//   //   subtitleRow.height = 25;
//   //   subtitleRow.font = { italic: true, size: 10, color: { argb: 'FF333333' } };
//   //   subtitleRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
//   //   subtitleRow.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

//   //   // ── 3. Table Data ───────────────────────────────────────────────────
//   //   const sortedData = [...data].sort((a, b) =>
//   //     new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime()
//   //   );

//   //   let currentMonthStr = '';
//   //   let serialNumber = 1;
//   //   let monthColorToggle = false;

//   //   // Helper for safe date formatting
//   //   const formatDateSafely = (dateVal: any) => {
//   //     if (!dateVal) return '';
//   //     const parsed = new Date(dateVal);
//   //     return !isNaN(parsed.getTime()) ? format(parsed, 'dd MMM yyyy') : dateVal;
//   //   };

//   //   sortedData.forEach((row) => {
//   //     const rowDate = new Date(row.rawDate);
//   //     const rowMonthStr = format(rowDate, 'MMMM yyyy').toUpperCase();

//   //     if (rowMonthStr !== currentMonthStr) {
//   //       currentMonthStr = rowMonthStr;

//   //       const monthBookingsCount = sortedData.filter(
//   //         d => format(new Date(d.rawDate), 'MMMM yyyy').toUpperCase() === rowMonthStr
//   //       ).length;

//   //       const dividerRow = worksheet.addRow([`${rowMonthStr}   •   ${monthBookingsCount} bookings`]);
//   //       worksheet.mergeCells(`A${dividerRow.number}:${lastColLetter}${dividerRow.number}`);

//   //       dividerRow.height = 24;
//   //       dividerRow.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
//   //       dividerRow.fill = {
//   //         type: 'pattern',
//   //         pattern: 'solid',
//   //         fgColor: { argb: monthColorToggle ? 'FF166534' : 'FF0F172A' },
//   //       };
//   //       dividerRow.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

//   //       monthColorToggle = !monthColorToggle;

//   //       // Column Headers
//   //       const headerRow = worksheet.addRow([
//   //         'S.NO', 'NAME', 'PHONE', 'CHECK-IN', 'CHECK-OUT', 'ADDRESS'
//   //       ]);
//   //       headerRow.height = 20;
//   //       headerRow.eachCell((cell) => {
//   //         cell.font = { bold: true, size: 10, color: { argb: 'FF000000' } };
//   //         cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
//   //         cell.alignment = { vertical: 'middle', horizontal: 'left' };
//   //         cell.border = { bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
//   //       });
//   //     }

//   //     // Use the safe formatter
//   //     const formattedCheckIn = formatDateSafely(row.checkInDate);
//   //     const formattedCheckOut = formatDateSafely(row.checkOutDate);

//   //     const dataRow = worksheet.addRow({
//   //       sno: serialNumber++,
//   //       name: row.name,
//   //       phone: row.phone,
//   //       checkInDate: formattedCheckIn,
//   //       checkOutDate: formattedCheckOut,
//   //       address: row.address,
//   //     });

//   //     dataRow.eachCell((cell, colNumber) => {
//   //       cell.font = { size: 10, color: { argb: 'FF1E293B' } };

//   //       if (colNumber === 6) {
//   //         cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
//   //       } else {
//   //         cell.alignment = { vertical: 'middle', horizontal: 'left' };
//   //       }

//   //       // Strictly white background
//   //       cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
//   //       cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
//   //     });

//   //     dataRow.getCell('sno').alignment = { vertical: 'middle', horizontal: 'center' };
//   //   });

//   //   // ── 4. Footer Total Row ─────────────────────────────────────────────
//   //   const footerRow = worksheet.addRow([`TOTAL BOOKINGS: ${data.length}`]);
//   //   worksheet.mergeCells(`A${footerRow.number}:${lastColLetter}${footerRow.number}`);

//   //   footerRow.height = 28;
//   //   footerRow.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
//   //   footerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
//   //   footerRow.alignment = { vertical: 'middle', horizontal: 'right', indent: 2 };

//   //   // ── 5. Download ─────────────────────────────────────────────────────
//   //   const buffer = await workbook.xlsx.writeBuffer();
//   //   const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
//   //   const url = window.URL.createObjectURL(blob);
//   //   const a = document.createElement('a');
//   //   a.href = url;
//   //   a.download = `Customer_Report_${format(startDate!, 'MMM_yyyy')}_to_${format(endDate!, 'MMM_yyyy')}.xlsx`;
//   //   a.click();
//   //   window.URL.revokeObjectURL(url);
//   // };

//   const downloadExcel = async () => {
//     if (data.length === 0) return alert('No data to export');

//     const COLORS = {
//       dark: 'FF0F172A',
//       blue: 'FF2563EB',
//       green: 'FF166534',
//       band: 'FFF1F5F9',
//       border: 'FFCBD5E1',
//       text: 'FF1E293B',
//     };
//     const border = { style: 'thin' as const, color: { argb: COLORS.border } };
//     const allBorders = { top: border, bottom: border, left: border, right: border };
//     const solid = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });

//     // Clean + sort rows (oldest first)
//     const rows = data
//       .map((r) => {
//         const checkIn = parseAnyDate(r.checkInDate);
//         const checkOut = parseAnyDate(r.checkOutDate);
//         const sortDate = parseAnyDate(r.rawDate) ?? checkIn;
//         return { ...r, checkIn, checkOut, sortDate };
//       })
//       .sort((a, b) => (a.sortDate?.getTime() ?? 0) - (b.sortDate?.getTime() ?? 0));

//     const monthKey = (d: Date | null) => (d ? format(d, 'MMMM yyyy').toUpperCase() : 'UNKNOWN');

//     // Bookings per month
//     const monthCounts = new Map<string, number>();
//     rows.forEach((r) => {
//       const m = monthKey(r.sortDate);
//       monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1);
//     });

//     const workbook = new ExcelJS.Workbook();
//     workbook.creator = 'Admin Panel';

//     // ════════════════════════ SHEET 1: BOOKINGS ════════════════════════
//     const ws = workbook.addWorksheet('Bookings', {
//       views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
//       pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
//     });

//     const ADDRESS_WIDTH = 55;
//     ws.columns = [
//       { key: 'sno', width: 7 },
//       { key: 'name', width: 26 },
//       { key: 'phone', width: 16 },
//       { key: 'checkIn', width: 15 },
//       { key: 'checkOut', width: 15 },
//       { key: 'nights', width: 9 },
//       { key: 'address', width: ADDRESS_WIDTH },
//     ];
//     const lastCol = 'G';

//     // Title
//     ws.mergeCells(`A1:${lastCol}1`);
//     const title = ws.getCell('A1');
//     title.value = 'CUSTOMER BOOKING REPORT';
//     title.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
//     title.fill = solid(COLORS.dark);
//     title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
//     ws.getRow(1).height = 34;

//     // Subtitle
//     ws.mergeCells(`A2:${lastCol}2`);
//     const sub = ws.getCell('A2');
//     sub.value =
//       `Period: ${format(startDate!, 'MMM yyyy')} – ${format(endDate!, 'MMM yyyy')}` +
//       `     |     Total bookings: ${rows.length}` +
//       `     |     Generated: ${format(new Date(), 'dd MMM yyyy, hh:mm a')}`;
//     sub.font = { italic: true, size: 10, color: { argb: 'FF475569' } };
//     sub.fill = solid('FFE2E8F0');
//     sub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
//     ws.getRow(2).height = 22;

//     ws.getRow(3).height = 8; // spacer

//     // Column headers (row 4, frozen so they stay visible while scrolling)
//     const headerRow = ws.getRow(4);
//     headerRow.values = ['S.No', 'Name', 'Phone', 'Check-In', 'Check-Out', 'Nights', 'Address'];
//     headerRow.height = 24;
//     headerRow.eachCell((cell, col) => {
//       cell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
//       cell.fill = solid(COLORS.blue);
//       cell.alignment = {
//         vertical: 'middle',
//         horizontal: col === 2 || col === 7 ? 'left' : 'center',
//         indent: col === 2 || col === 7 ? 1 : 0,
//       };
//       cell.border = allBorders;
//     });

//     // Data rows with month dividers
//     let rowNum = 5;
//     let serial = 1;
//     let currentMonth = '';
//     let monthToggle = false;
//     let bandIdx = 0;

//     rows.forEach((r) => {
//       const m = monthKey(r.sortDate);

//       // ── Month divider ──
//       if (m !== currentMonth) {
//         currentMonth = m;
//         bandIdx = 0;

//         ws.mergeCells(`A${rowNum}:${lastCol}${rowNum}`);
//         const divider = ws.getCell(`A${rowNum}`);
//         divider.value = `${m}   •   ${monthCounts.get(m)} booking${monthCounts.get(m) === 1 ? '' : 's'}`;
//         divider.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
//         divider.fill = solid(monthToggle ? COLORS.green : COLORS.dark);
//         divider.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
//         ws.getRow(rowNum).height = 26;

//         monthToggle = !monthToggle;
//         rowNum++;
//       }

//       // ── Booking row ──
//       const row = ws.getRow(rowNum);

//       row.getCell(1).value = serial++;
//       row.getCell(2).value = r.name ?? '';
//       row.getCell(3).value = r.phone ? String(r.phone) : '';
//       row.getCell(3).numFmt = '@';

//       if (r.checkIn) {
//         row.getCell(4).value = toExcelDate(r.checkIn);
//         row.getCell(4).numFmt = 'dd mmm yyyy';
//       } else row.getCell(4).value = r.checkInDate ?? '';

//       if (r.checkOut) {
//         row.getCell(5).value = toExcelDate(r.checkOut);
//         row.getCell(5).numFmt = 'dd mmm yyyy';
//       } else row.getCell(5).value = r.checkOutDate ?? '';

//       if (r.checkIn && r.checkOut) {
//         row.getCell(6).value = {
//           formula: `E${rowNum}-D${rowNum}`,
//           result: differenceInCalendarDays(r.checkOut, r.checkIn),
//         };
//         row.getCell(6).numFmt = '0';
//       } else row.getCell(6).value = '';

//       const address = String(r.address ?? '').trim();
//       row.getCell(7).value = address;

//       // Row height based on how many lines the address needs
//       const charsPerLine = Math.floor(ADDRESS_WIDTH * 0.9);
//       const lines = Math.max(1, Math.ceil(address.length / charsPerLine));
//       row.height = Math.max(22, lines * 15 + 8);

//       row.eachCell({ includeEmpty: true }, (cell, col) => {
//         if (col > 7) return;
//         cell.font = { size: 10, color: { argb: COLORS.text } };
//         cell.border = allBorders;
//         cell.alignment = {
//           vertical: 'middle',
//           horizontal: col === 2 || col === 7 ? 'left' : 'center',
//           indent: col === 2 || col === 7 ? 1 : 0,
//           wrapText: col === 2 || col === 7,
//         };
//         if (bandIdx % 2 === 1) cell.fill = solid(COLORS.band);
//       });

//       bandIdx++;
//       rowNum++;
//     });

//     // Total row
//     ws.mergeCells(`A${rowNum}:${lastCol}${rowNum}`);
//     const total = ws.getCell(`A${rowNum}`);
//     total.value = `TOTAL BOOKINGS: ${rows.length}`;
//     total.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
//     total.fill = solid(COLORS.dark);
//     total.alignment = { vertical: 'middle', horizontal: 'right', indent: 2 };
//     ws.getRow(rowNum).height = 28;

//     ws.pageSetup.printTitlesRow = '4:4';

//     // ════════════════════════ SHEET 2: MONTHLY SUMMARY ════════════════════════
//     const sm = workbook.addWorksheet('Monthly Summary', { views: [{ showGridLines: false }] });
//     sm.columns = [{ width: 24 }, { width: 18 }];

//     sm.mergeCells('A1:B1');
//     const smTitle = sm.getCell('A1');
//     smTitle.value = 'MONTH-WISE SUMMARY';
//     smTitle.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
//     smTitle.fill = solid(COLORS.dark);
//     smTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
//     sm.getRow(1).height = 30;

//     const smHead = sm.addRow(['Month', 'Bookings']);
//     smHead.height = 22;
//     smHead.eachCell((c) => {
//       c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
//       c.fill = solid(COLORS.blue);
//       c.alignment = { vertical: 'middle', horizontal: 'center' };
//       c.border = allBorders;
//     });

//     let idx = 0;
//     monthCounts.forEach((count, month) => {
//       const r = sm.addRow([month, count]);
//       r.height = 20;
//       r.eachCell((c, col) => {
//         c.font = { size: 10, color: { argb: COLORS.text } };
//         c.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center', indent: col === 1 ? 1 : 0 };
//         c.border = allBorders;
//         if (idx % 2 === 1) c.fill = solid(COLORS.band);
//       });
//       idx++;
//     });

//     const smTotal = sm.addRow(['TOTAL', { formula: `SUM(B3:B${2 + monthCounts.size})`, result: rows.length }]);
//     smTotal.height = 24;
//     smTotal.eachCell((c, col) => {
//       c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
//       c.fill = solid(COLORS.dark);
//       c.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center', indent: col === 1 ? 1 : 0 };
//     });

//     // ════════════════════════ DOWNLOAD ════════════════════════
//     const buffer = await workbook.xlsx.writeBuffer();
//     const blob = new Blob([buffer], {
//       type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//     });
//     const url = window.URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = `Customer_Report_${format(startDate!, 'MMM_yyyy')}_to_${format(endDate!, 'MMM_yyyy')}.xlsx`;
//     a.click();
//     window.URL.revokeObjectURL(url);
//   };

//   const filteredData = data.filter(row =>
//     row.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
//     row.phone?.includes(searchTerm)
//   );

//   return (
//     <LocalizationProvider dateAdapter={AdapterDateFns}>
//       <div className="w-full">
//         <h1 className="text-2xl font-bold mb-6 text-gray-800">Customer Booking Report</h1>

//         <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-wrap items-end gap-4 w-full">
//           <div className="w-56">
//             <DatePicker
//               label="Start Month"
//               views={['year', 'month']}
//               value={startDate}
//               onChange={(newValue) => setStartDate(newValue)}
//               slotProps={{ textField: { size: 'small', fullWidth: true } }}
//             />
//           </div>

//           <div className="w-56">
//             <DatePicker
//               label="End Month"
//               views={['year', 'month']}
//               value={endDate}
//               onChange={(newValue) => setEndDate(newValue)}
//               slotProps={{ textField: { size: 'small', fullWidth: true } }}
//             />
//           </div>

//           <button
//             onClick={generateReport}
//             disabled={loading}
//             className="bg-blue-600 text-white px-8 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-300 h-[40px] font-medium transition-colors"
//           >
//             {loading ? 'Generating...' : 'Generate'}
//           </button>
//         </div>

//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden w-full">
//           <div className="p-4 flex flex-wrap justify-between items-center gap-4 border-b border-gray-100">
//             <div className="flex flex-1 gap-2 max-w-2xl">
//               <input
//                 type="text"
//                 placeholder="Search by name or phone number"
//                 value={searchTerm}
//                 onChange={(e) => setSearchTerm(e.target.value)}
//                 className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
//               />
//               <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
//                 Search
//               </button>
//             </div>

//             <div className="flex gap-2">
//               <button
//                 onClick={downloadExcel}
//                 className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium"
//               >
//                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
//                 Download Excel
//               </button>
//             </div>
//           </div>

//           <div className="overflow-x-auto w-full">
//             <table className="min-w-full text-sm text-left">
//               <thead className="bg-blue-600 text-white uppercase tracking-wider">
//                 <tr>
//                   <th className="px-6 py-4 font-semibold text-center w-16">S.No</th>
//                   <th className="px-6 py-4 font-semibold">Name</th>
//                   <th className="px-6 py-4 font-semibold">Phone</th>
//                   <th className="px-6 py-4 font-semibold">Check-In</th>
//                   <th className="px-6 py-4 font-semibold">Check-Out</th>
//                   <th className="px-6 py-4 font-semibold">Address</th>
//                 </tr>
//               </thead>
//               <tbody className="divide-y divide-gray-100">
//                 {filteredData.length === 0 ? (
//                   <tr>
//                     <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
//                       {loading ? 'Loading data...' : 'No records found. Select dates and click Generate.'}
//                     </td>
//                   </tr>
//                 ) : (
//                   filteredData.map((row, index) => (
//                     <tr key={index} className="hover:bg-gray-50 transition-colors">
//                       <td className="px-6 py-4 text-center text-gray-500">{index + 1}</td>
//                       <td className="px-6 py-4 font-medium text-gray-900">{row.name}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.phone}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.checkInDate}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.checkOutDate}</td>
//                       <td className="px-6 py-4 text-gray-700">{row.address}</td>
//                     </tr>
//                   ))
//                 )}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       </div>
//     </LocalizationProvider>
//   );
// }



'use client';

import { useState } from 'react';
import * as ExcelJS from 'exceljs';
import { format, startOfMonth, endOfMonth, parse, isValid, differenceInCalendarDays } from 'date-fns';

// ── Helpers ──────────────────────────────────────────────────────────
const parseAnyDate = (val: any): Date | null => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  const formats = ['dd/MM/yyyy', 'd/M/yyyy', 'dd-MM-yyyy', 'dd.MM.yyyy', 'dd MMM yyyy', 'yyyy-MM-dd'];
  for (const f of formats) {
    const d = parse(s, f, new Date());
    if (isValid(d)) return d;
  }
  const fallback = new Date(s);
  return isNaN(fallback.getTime()) ? null : fallback;
};

const toExcelDate = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function CustomerReportPage() {
  const today = new Date();
  const [startDate, setStartDate] = useState<Date | null>(startOfMonth(today));
  const [endDate, setEndDate] = useState<Date | null>(endOfMonth(today));
  const [searchTerm, setSearchTerm] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Native Dropdown Handlers
  const handleStartMonth = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const d = new Date(startDate);
    d.setMonth(parseInt(e.target.value));
    setStartDate(d);
  };
  const handleStartYear = (e: React.ChangeEvent<HTMLInputElement>) => {
    const d = new Date(startDate);
    d.setFullYear(parseInt(e.target.value));
    setStartDate(d);
  };

  const handleEndMonth = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const d = new Date(endDate);
    d.setMonth(parseInt(e.target.value));
    setEndDate(d);
  };
  const handleEndYear = (e: React.ChangeEvent<HTMLInputElement>) => {
    const d = new Date(endDate);
    d.setFullYear(parseInt(e.target.value));
    setEndDate(d);
  };

  const generateReport = async () => {
    setLoading(true);
    const apiStartDate = startOfMonth(startDate).toISOString();
    const apiEndDate = endOfMonth(endDate).toISOString();

    try {
      const res = await fetch(`/api/reports/customer-report?startDate=${apiStartDate}&endDate=${apiEndDate}`);
      if (res.ok) {
        const result = await res.json();
        setData(result);
      } else {
        alert('Failed to generate report.');
      }
    } catch (error) {
      console.error(error);
      alert('Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  const downloadExcel = async () => {
    if (data.length === 0) return alert('No data to export');

    const COLORS = {
      dark: 'FF0F172A', blue: 'FF2563EB', green: 'FF166534',
      band: 'FFF1F5F9', border: 'FFCBD5E1', text: 'FF1E293B',
    };
    const border = { style: 'thin' as const, color: { argb: COLORS.border } };
    const allBorders = { top: border, bottom: border, left: border, right: border };
    const solid = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });

    const rows = data
      .map((r) => {
        const checkIn = parseAnyDate(r.checkInDate);
        const checkOut = parseAnyDate(r.checkOutDate);
        const sortDate = parseAnyDate(r.rawDate) ?? checkIn;
        return { ...r, checkIn, checkOut, sortDate };
      })
      .sort((a, b) => (a.sortDate?.getTime() ?? 0) - (b.sortDate?.getTime() ?? 0));

    const monthKey = (d: Date | null) => (d ? format(d, 'MMMM yyyy').toUpperCase() : 'UNKNOWN');
    const monthCounts = new Map<string, number>();
    rows.forEach((r) => {
      const m = monthKey(r.sortDate);
      monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1);
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Admin Panel';

    const ws = workbook.addWorksheet('Bookings', {
      views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const ADDRESS_WIDTH = 55;
    ws.columns = [
      { key: 'sno', width: 7 }, { key: 'name', width: 26 }, { key: 'phone', width: 16 },
      { key: 'checkIn', width: 15 }, { key: 'checkOut', width: 15 }, { key: 'nights', width: 9 }, { key: 'address', width: ADDRESS_WIDTH },
    ];
    const lastCol = 'G';

    ws.mergeCells(`A1:${lastCol}1`);
    const title = ws.getCell('A1');
    title.value = 'CUSTOMER BOOKING REPORT';
    title.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
    title.fill = solid(COLORS.dark);
    title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 34;

    ws.mergeCells(`A2:${lastCol}2`);
    const sub = ws.getCell('A2');
    sub.value = `Period: ${format(startDate, 'MMM yyyy')} – ${format(endDate, 'MMM yyyy')}     |     Total bookings: ${rows.length}`;
    sub.font = { italic: true, size: 10, color: { argb: 'FF475569' } };
    sub.fill = solid('FFE2E8F0');
    sub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(2).height = 22;
    ws.getRow(3).height = 8;

    const headerRow = ws.getRow(4);
    headerRow.values = ['S.No', 'Name', 'Phone', 'Check-In', 'Check-Out', 'Nights', 'Address'];
    headerRow.height = 24;
    headerRow.eachCell((cell, col) => {
      cell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
      cell.fill = solid(COLORS.blue);
      cell.alignment = { vertical: 'middle', horizontal: col === 2 || col === 7 ? 'left' : 'center', indent: col === 2 || col === 7 ? 1 : 0 };
      cell.border = allBorders;
    });

    let rowNum = 5; let serial = 1; let currentMonth = ''; let monthToggle = false; let bandIdx = 0;

    rows.forEach((r) => {
      const m = monthKey(r.sortDate);
      if (m !== currentMonth) {
        currentMonth = m; bandIdx = 0;
        ws.mergeCells(`A${rowNum}:${lastCol}${rowNum}`);
        const divider = ws.getCell(`A${rowNum}`);
        divider.value = `${m}   •   ${monthCounts.get(m)} booking${monthCounts.get(m) === 1 ? '' : 's'}`;
        divider.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
        divider.fill = solid(monthToggle ? COLORS.green : COLORS.dark);
        divider.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(rowNum).height = 26;
        monthToggle = !monthToggle; rowNum++;
      }

      const row = ws.getRow(rowNum);
      row.getCell(1).value = serial++;
      row.getCell(2).value = r.name ?? '';
      row.getCell(3).value = r.phone ? String(r.phone) : '';
      row.getCell(3).numFmt = '@';

      if (r.checkIn) { row.getCell(4).value = toExcelDate(r.checkIn); row.getCell(4).numFmt = 'dd mmm yyyy'; } else row.getCell(4).value = r.checkInDate ?? '';
      if (r.checkOut) { row.getCell(5).value = toExcelDate(r.checkOut); row.getCell(5).numFmt = 'dd mmm yyyy'; } else row.getCell(5).value = r.checkOutDate ?? '';

      if (r.checkIn && r.checkOut) {
        row.getCell(6).value = { formula: `E${rowNum}-D${rowNum}`, result: differenceInCalendarDays(r.checkOut, r.checkIn) };
        row.getCell(6).numFmt = '0';
      } else row.getCell(6).value = '';

      const address = String(r.address ?? '').trim();
      row.getCell(7).value = address;

      const charsPerLine = Math.floor(ADDRESS_WIDTH * 0.9);
      const lines = Math.max(1, Math.ceil(address.length / charsPerLine));
      row.height = Math.max(22, lines * 15 + 8);

      row.eachCell({ includeEmpty: true }, (cell, col) => {
        if (col > 7) return;
        cell.font = { size: 10, color: { argb: COLORS.text } };
        cell.border = allBorders;
        cell.alignment = { vertical: 'middle', horizontal: col === 2 || col === 7 ? 'left' : 'center', indent: col === 2 || col === 7 ? 1 : 0, wrapText: col === 2 || col === 7 };
        if (bandIdx % 2 === 1) cell.fill = solid(COLORS.band);
      });
      bandIdx++; rowNum++;
    });

    ws.mergeCells(`A${rowNum}:${lastCol}${rowNum}`);
    const total = ws.getCell(`A${rowNum}`);
    total.value = `TOTAL BOOKINGS: ${rows.length}`;
    total.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
    total.fill = solid(COLORS.dark);
    total.alignment = { vertical: 'middle', horizontal: 'right', indent: 2 };
    ws.getRow(rowNum).height = 28;

    const sm = workbook.addWorksheet('Monthly Summary', { views: [{ showGridLines: false }] });
    sm.columns = [{ width: 24 }, { width: 18 }];
    sm.mergeCells('A1:B1');
    const smTitle = sm.getCell('A1');
    smTitle.value = 'MONTH-WISE SUMMARY';
    smTitle.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
    smTitle.fill = solid(COLORS.dark);
    smTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    sm.getRow(1).height = 30;

    const smHead = sm.addRow(['Month', 'Bookings']);
    smHead.height = 22;
    smHead.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = solid(COLORS.blue);
      c.alignment = { vertical: 'middle', horizontal: 'center' };
      c.border = allBorders;
    });

    let idx = 0;
    monthCounts.forEach((count, month) => {
      const r = sm.addRow([month, count]);
      r.height = 20;
      r.eachCell((c, col) => {
        c.font = { size: 10, color: { argb: COLORS.text } };
        c.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center', indent: col === 1 ? 1 : 0 };
        c.border = allBorders;
        if (idx % 2 === 1) c.fill = solid(COLORS.band);
      });
      idx++;
    });

    const smTotal = sm.addRow(['TOTAL', { formula: `SUM(B3:B${2 + monthCounts.size})`, result: rows.length }]);
    smTotal.height = 24;
    smTotal.eachCell((c, col) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = solid(COLORS.dark);
      c.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center', indent: col === 1 ? 1 : 0 };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Customer_Report_${format(startDate, 'MMM_yyyy')}_to_${format(endDate, 'MMM_yyyy')}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredData = data.filter(row =>
    row.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    row.phone?.includes(searchTerm)
  );

  return (
    <div className="w-full">
      <h1 className="text-2xl font-bold mb-6 text-gray-800">Customer Booking Report</h1>

      {/* Custom Native Date Range Pickers */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-wrap items-end gap-6 w-full">
        
        {/* Start Date */}
        <div className="flex gap-2 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Month</label>
            <select value={startDate.getMonth()} onChange={handleStartMonth} className="border border-gray-300 rounded px-3 py-2 w-36 outline-none focus:border-blue-500">
              {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
            <input type="number" value={startDate.getFullYear()} onChange={handleStartYear} className="border border-gray-300 rounded px-3 py-2 w-24 outline-none focus:border-blue-500" />
          </div>

          <button
            onClick={generateReport}
            disabled={loading}
            className="bg-blue-600 text-white px-8 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-300 h-[40px] font-medium transition-colors"
          >
            {loading ? 'Generating...' : 'Generate'}
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden w-full">
          <div className="p-4 flex flex-wrap justify-between items-center gap-4 border-b border-gray-100">
            <div className="flex flex-1 gap-2 max-w-2xl">
              <input
                type="text"
                placeholder="Search by name or phone number"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
              />
              <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                Search
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={downloadExcel}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Download Excel
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
            <input type="number" value={endDate.getFullYear()} onChange={handleEndYear} className="border border-gray-300 rounded px-3 py-2 w-24 outline-none focus:border-blue-500" />
          </div>
        </div>

        <button
          onClick={generateReport}
          disabled={loading}
          className="bg-blue-600 text-white px-8 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-300 h-[40px] font-medium transition-colors"
        >
          {loading ? 'Generating...' : 'Generate'}
        </button>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden w-full">
        <div className="p-4 flex flex-wrap justify-between items-center gap-4 border-b border-gray-100">
          <div className="flex flex-1 gap-2 max-w-2xl">
            <input
              type="text"
              placeholder="Search by name or phone number"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-blue-500"
            />
            <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">Search</button>
          </div>
          <div className="flex gap-2">
            <button onClick={downloadExcel} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
              Download Excel
            </button>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="min-w-full text-sm text-left">
            <thead className="bg-blue-600 text-white uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 font-semibold text-center w-16">S.No</th>
                <th className="px-6 py-4 font-semibold">Name</th>
                <th className="px-6 py-4 font-semibold">Phone</th>
                <th className="px-6 py-4 font-semibold">Check-In</th>
                <th className="px-6 py-4 font-semibold">Check-Out</th>
                <th className="px-6 py-4 font-semibold">Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                    {loading ? 'Loading data...' : 'No records found. Select dates and click Generate.'}
                  </td>
                </tr>
              ) : (
                filteredData.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-center text-gray-500">{index + 1}</td>
                    <td className="px-6 py-4 font-medium text-gray-900">{row.name}</td>
                    <td className="px-6 py-4 text-gray-700">{row.phone}</td>
                    <td className="px-6 py-4 text-gray-700">{row.checkInDate}</td>
                    <td className="px-6 py-4 text-gray-700">{row.checkOutDate}</td>
                    <td className="px-6 py-4 text-gray-700">{row.address}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
