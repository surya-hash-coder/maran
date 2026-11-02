// src/app/api/reports/customer-report/route.ts
import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get('startDate');
  const endDate = searchParams.get('endDate');

  if (!startDate || !endDate) {
    return NextResponse.json({ error: 'Dates required' }, { status: 400 });
  }

  try {
    const bookings = await prisma.booking.findMany({
      where: {
        date: {
          gte: new Date(startDate),
          lte: new Date(endDate),
        },
      },
      include: {
        customer: true, 
        bookedRooms: true, 
      },
      orderBy: {
        date: 'asc',
      },
    });

    const reportData = bookings.map((booking: any) => {
      const c = booking.customer || {};
      const roomDetails = booking.bookedRooms?.[0] || {};
      
      // Try all possible column names for check-out date
      const checkoutRaw = roomDetails.checkOut || 
                          roomDetails.checkout || 
                          roomDetails.checkOutDate || 
                          roomDetails.checkoutDate || 
                          roomDetails.toDate || 
                          roomDetails.departureDate || 
                          roomDetails.checkOutTime;

      return {
        id: booking.id,
        name: c.name || 'Unknown',
        phone: c.phoneNumber || '-', 
        address: c.address || '-',
        // Store raw dates for sorting later
        rawDate: booking.date, 
        checkInDate: booking.date ? new Date(booking.date).toLocaleDateString() : '-',
        checkOutDate: checkoutRaw ? new Date(checkoutRaw).toLocaleDateString() : '-', 
      };
    });

    return NextResponse.json(reportData);
  } catch (error) {
    console.error('Error fetching report:', error);
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 });
  }
}
