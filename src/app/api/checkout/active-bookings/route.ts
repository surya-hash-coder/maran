// // app/api/checkout/active-bookings/route.ts
// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { withLogger } from '@/libs/withlogger'

// export const GET = withLogger(async (request: NextRequest) => {
//   try {
//     // Get active bookings with their rooms
//     const activeBookings = await prisma.booking.findMany({
//       where: {
//         bookingstatus: 1,
//         status: true,
//         bookedRooms: {
//           some: {
//             checkIn: {
//               lte: new Date()
//             }
//           }
//         }
//       },
//       include: {
//         customer: {
//           select: {
//             id: true,
//             name: true,
//             phoneNumber: true
//           }
//         },
//         bookedRooms: {
//           where: {
//             checkIn: {
//               lte: new Date()
//             }
//           },
//           include: {
//             room: {
//               select: {
//                 id: true,
//                 roomNumber: true,
//                 isAc: true,
//                 type: {
//                   select: {
//                     name: true
//                   }
//                 }
//               }
//             }
//           }
//         },
//         services: true
//       }
//     })

//     return NextResponse.json({
//       success: true,
//       data: activeBookings
//     })
//   } catch (error) {
//     console.error('Error fetching active bookings:', error)
//     throw error
//   }
// })

// app/api/checkout/active-bookings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    // Get active bookings with their rooms where isCheckIn is true
    const activeBookings = await prisma.booking.findMany({
      where: {
        bookingstatus: 1, // Active bookings
        status: true,
        bookedRooms: {
          some: {
            isCheckIn: true, // Only consider rooms that are checked in
            isCheckedOut: false
          }
        }
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true
          }
        },
        bookedRooms: {
          where: {
            isCheckIn: true, // Only include rooms that are checked in
            checkIn: {
              lte: new Date()
            }
          },
          include: {
            room: {
              select: {
                id: true,
                roomNumber: true,
                isAc: true,
                type: {
                  select: {
                    name: true
                  }
                }
              }
            },
            occupancies: {
              where: {
                status: true
              }
            }
          }
        },
        services: {
          where: {
            status: true
          }
        },
        payments: {
          where: {
            status: true
          },
          select: {
            id: true,
            amount: true,

            createdAt: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Filter out bookings that have no checked-in rooms after the query
    const filteredBookings = activeBookings.filter(booking => booking.bookedRooms.length > 0)

    return NextResponse.json({
      success: true,
      data: filteredBookings,
      count: filteredBookings.length
    })
  } catch (error) {
    console.error('Error fetching active bookings:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch active bookings',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
})
