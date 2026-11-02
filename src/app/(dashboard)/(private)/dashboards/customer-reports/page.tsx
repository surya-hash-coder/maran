'use client';

import { useState } from 'react';
import * as ExcelJS from 'exceljs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { format, startOfMonth, endOfMonth } from 'date-fns';

export default function CustomerReportPage() {
  const today = new Date();
  
  const [startDate, setStartDate] = useState<Date | null>(startOfMonth(today));
  const [endDate, setEndDate] = useState<Date | null>(endOfMonth(today));
  
  const [searchTerm, setSearchTerm] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const generateReport = async () => {
    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }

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
    if (data.length === 0) return alert("No data to export");

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Customer Report');

    // Added S.No column
    worksheet.columns = [
      { header: 'S.NO', key: 'sno', width: 10 },
      { header: 'NAME', key: 'name', width: 30 },
      { header: 'PHONE', key: 'phone', width: 20 },
      { header: 'CHECK-IN', key: 'checkInDate', width: 15 },
      { header: 'CHECK-OUT', key: 'checkOutDate', width: 15 },
      { header: 'ADDRESS', key: 'address', width: 50 },
    ];

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF2563EB' }, 
    };

    const sortedData = [...data].sort((a, b) => 
      new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime()
    );

    let currentMonthStr = '';
    let serialNumber = 1;

    sortedData.forEach((row) => {
      const rowDate = new Date(row.rawDate);
      const rowMonthStr = format(rowDate, 'MMMM yyyy');

      if (rowMonthStr !== currentMonthStr) {
        currentMonthStr = rowMonthStr;
        
        // Merged across 6 columns now (A to F)
        const dividerRow = worksheet.addRow([currentMonthStr]);
        worksheet.mergeCells(`A${dividerRow.number}:F${dividerRow.number}`);
        
        dividerRow.font = { bold: true, size: 12, color: { argb: 'FF000000' } };
        dividerRow.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF3F4F6' }, 
        };
        dividerRow.alignment = { vertical: 'middle', horizontal: 'left' };
      }

      // Add the actual customer row with S.No
      worksheet.addRow({
        sno: serialNumber++,
        name: row.name,
        phone: row.phone,
        checkInDate: row.checkInDate,
        checkOutDate: row.checkOutDate,
        address: row.address,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Customer_Report_${format(startDate!, 'MMM_yyyy')}_to_${format(endDate!, 'MMM_yyyy')}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredData = data.filter(row => 
    row.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    row.phone?.includes(searchTerm)
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <div className="w-full">
        <h1 className="text-2xl font-bold mb-6 text-gray-800">Customer Booking Report</h1>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-wrap items-end gap-4 w-full">
          <div className="w-56">
            <DatePicker
              label="Start Month"
              views={['year', 'month']}
              value={startDate}
              onChange={(newValue) => setStartDate(newValue)}
              slotProps={{ textField: { size: 'small', fullWidth: true } }}
            />
          </div>

          <div className="w-56">
            <DatePicker
              label="End Month"
              views={['year', 'month']}
              value={endDate}
              onChange={(newValue) => setEndDate(newValue)}
              slotProps={{ textField: { size: 'small', fullWidth: true } }}
            />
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
    </LocalizationProvider>
  );
}
