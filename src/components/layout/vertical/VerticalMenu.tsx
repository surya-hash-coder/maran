// 'use client';

// import { useTheme } from '@mui/material/styles'
// import PerfectScrollbar from 'react-perfect-scrollbar'
// import type { VerticalMenuContextProps } from '@menu/components/vertical-menu/Menu'
// import { Menu, SubMenu, MenuItem, MenuSection } from '@menu/vertical-menu'
// import useVerticalNav from '@menu/hooks/useVerticalNav'
// import StyledVerticalNavExpandIcon from '@menu/styles/vertical/StyledVerticalNavExpandIcon'
// import menuItemStyles from '@core/styles/vertical/menuItemStyles'
// import menuSectionStyles from '@core/styles/vertical/menuSectionStyles'
// import { useEffect, useState } from 'react'
// import { usePathname, useRouter, useSearchParams } from 'next/navigation'
// import { useAuth } from '@/contexts/AuthContext'
// import { TransparentLoader } from '@/components/transparent'
// import {
//   Home, CalendarCheck, CalendarDays, CalendarPlus, CalendarRange,
//   BedSingle, LogOut, Edit3, Hotel, Cog, Users, User, FileText,
//   Wallet, PieChart, ReceiptText, Briefcase, Settings, ChevronRight,
//   UserCog, ClipboardList, ClipboardPen,
//   BarChart3,
//   TrendingUp
// } from "lucide-react";

// type RenderExpandIconProps = {
//   open?: boolean
//   transitionDuration?: VerticalMenuContextProps['transitionDuration']
// }

// type Props = {
//   scrollMenu: (container: any, isPerfectScrollbar: boolean) => void
// }

// const RenderExpandIcon = ({ open, transitionDuration }: RenderExpandIconProps) => (
//   <StyledVerticalNavExpandIcon open={open} transitionDuration={transitionDuration}>
//     <ChevronRight size={16} strokeWidth={2} />
//   </StyledVerticalNavExpandIcon>
// )

// const VerticalMenu = ({ scrollMenu }: Props) => {
//   // Hooks
//   const theme = useTheme()
//   const { user } = useAuth();
//   const verticalNavOptions = useVerticalNav()
//   // Vars
//   const { isBreakpointReached, transitionDuration } = verticalNavOptions
//   const ScrollWrapper = isBreakpointReached ? 'div' : PerfectScrollbar
//   const router = useRouter()
//   const pathname = usePathname()
//   const searchParams = useSearchParams()
//   const [loading, setLoading] = useState(false)
//   const [showLoader, setShowLoader] = useState(false)


//   const handleNavigation = async (path: string) => {
//     router.push(path)
//   }

//   const handleLogout = async () => {
//     try {
//       setShowLoader(true)
//       const token = localStorage.getItem('token');

//       const res = await fetch('/api/auth/logout', {
//         method: 'POST',
//         headers: {
//           Authorization: `Bearer ${token}`
//         }
//       });

//       if (res.ok) {
//         localStorage.clear();
//         window.location.href = '/auth/login';
//       } else {
//         console.error('Logout failed');
//       }
//     } catch (error) {
//       console.error('Logout error:', error);
//     } finally {
//       setShowLoader(false)
//     }
//   };

//   return (
//     <>
//       <ScrollWrapper
//         {...(isBreakpointReached
//           ? {
//             className: 'bs-full overflow-y-auto overflow-x-hidden ',
//             onScroll: container => scrollMenu(container, false)
//           }
//           : {
//             options: { wheelPropagation: false, suppressScrollX: true },
//             onScrollY: container => scrollMenu(container, true)
//           })}
//       >
//         {showLoader && <TransparentLoader />}
//         <Menu
//           popoutMenuOffset={{ mainAxis: 17 }}
//           menuItemStyles={menuItemStyles(verticalNavOptions, theme)}
//           renderExpandIcon={({ open }) => <RenderExpandIcon open={open} transitionDuration={transitionDuration} />}
//           renderExpandedMenuItemIcon={{ icon: <CalendarRange size={10} /> }}
//           menuSectionStyles={menuSectionStyles(verticalNavOptions, theme)}
//         >

//           {/* ================= Dashboard ================ */}
//           <MenuSection label="Dashboard">
//             <MenuItem icon={<Home size={18} />} onClick={() => handleNavigation('/dashboards/home')}>
//               Home
//             </MenuItem>
//           </MenuSection>

//           {/* ================= Booking =================== */}
//           <MenuSection label="Booking">
//             <MenuItem icon={<CalendarCheck size={18} />} onClick={() => handleNavigation('/dashboards/booking-calender')}>
//               Booking Calendar
//             </MenuItem>

//             <SubMenu label="Booking" icon={<CalendarDays size={18} />}>
//               <MenuItem icon={<CalendarCheck size={18} />} onClick={() => handleNavigation('/dashboards/booking')}>
//                 Bookings Master
//               </MenuItem>
//               <MenuItem icon={<CalendarPlus size={18} />} onClick={() => handleNavigation('/dashboards/booking/request-booking')}>
//                 Advance Bookings
//               </MenuItem>
//             </SubMenu>

//             <SubMenu label="Rooms" icon={<BedSingle size={18} />}>
//               <MenuItem icon={<LogOut size={18} />} onClick={() => handleNavigation('/dashboards/checkout')}>
//                 Check Out
//               </MenuItem>

//               {user?.role !== 'STAFF' && user?.role !== 'MANAGER' && (
//                 <MenuItem icon={<Edit3 size={18} />} onClick={() => handleNavigation('/dashboards/rooms/edit')}>
//                   Edit Rooms
//                 </MenuItem>
//               )}

//               <MenuItem icon={<Hotel size={18} />} onClick={() => handleNavigation('/dashboards/rooms')}>
//                 Availability
//               </MenuItem>
//             </SubMenu>



//             <MenuItem icon={<ClipboardPen size={18} />} onClick={() => handleNavigation('/dashboards/service')}>
//               Manage Services
//             </MenuItem>
//             <MenuItem icon={<User size={18} />} onClick={() => handleNavigation('/dashboards/customers')}>
//               Customers
//             </MenuItem>
//             <MenuItem icon={<FileText size={18} />} onClick={() => handleNavigation('/dashboards/invoices')}>
//               Invoices
//             </MenuItem>
//             {/* ================= Reports SubMenu =================== */}
//             <SubMenu label="Reports" icon={<BarChart3 size={18} />}>
//               <MenuItem icon={<BarChart3 size={18} />} onClick={() => handleNavigation('/dashboards/report/monthly')}>
//                 Monthly Tax Revenue
//               </MenuItem>
//               <MenuItem icon={<BarChart3 size={18} />} onClick={() => handleNavigation('/dashboards/report/payment')}>
//                 Payment Report
//               </MenuItem>
//               <MenuItem icon={<TrendingUp size={18} />} onClick={() => handleNavigation('/dashboards/report')}>
//                 General Report
//               </MenuItem>
//               {/* You can add more report types here */}
//             </SubMenu>
//             <MenuItem icon={<Wallet size={18} />} onClick={() => handleNavigation('/dashboards/expenses')}>
//               Add Payments
//             </MenuItem>
//           </MenuSection>

//           {/* ================= Staff / Settings ================= */}
//           {user?.role !== 'STAFF' && user?.role !== 'MANAGER' && (
//             <MenuSection label="Staff">
//               <SubMenu label="Staff Management" icon={<Users size={18} />}>
//                 <MenuItem icon={<ClipboardList size={18} />} onClick={() => handleNavigation('/dashboards/staff')}>
//                   Staff Dashboard
//                 </MenuItem>
//                 <MenuItem icon={<UserCog size={18} />} onClick={() => handleNavigation('/dashboards/staff/manage')}>
//                   Manage Staff
//                 </MenuItem>
//               </SubMenu>

//               <MenuItem icon={<Settings size={18} />} onClick={() => handleNavigation('/dashboards/settings')}>
//                 Settings
//               </MenuItem>
//             </MenuSection>
//           )}

//           {/* ============== Logout Button ================= */}
//           <div className="mt-8 bg-red-500 rounded-md">
//             <MenuItem
//               icon={<LogOut size={18} className="text-white" />}
//               onClick={() => window.confirm('Logout?') && handleLogout()}
//             >
//               <p className="text-white">Logout</p>
//             </MenuItem>
//           </div>

//         </Menu>
//       </ScrollWrapper>
//     </>
//   )
// }
// export default VerticalMenu

'use client';

import { useTheme } from '@mui/material/styles'
import PerfectScrollbar from 'react-perfect-scrollbar'
import type { VerticalMenuContextProps } from '@menu/components/vertical-menu/Menu'
import { Menu, SubMenu, MenuItem, MenuSection } from '@menu/vertical-menu'
import useVerticalNav from '@menu/hooks/useVerticalNav'
import StyledVerticalNavExpandIcon from '@menu/styles/vertical/StyledVerticalNavExpandIcon'
import menuItemStyles from '@core/styles/vertical/menuItemStyles'
import menuSectionStyles from '@core/styles/vertical/menuSectionStyles'
import { useEffect, useState, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { TransparentLoader } from '@/components/transparent'
import {
  Home, CalendarCheck, CalendarDays, CalendarPlus, CalendarRange,
  BedSingle, LogOut, Edit3, Hotel, Cog, Users, User, FileText,
  Wallet, PieChart, ReceiptText, Briefcase, Settings, ChevronRight,
  UserCog, ClipboardList, ClipboardPen,
  BarChart3,
  TrendingUp
} from "lucide-react";

type RenderExpandIconProps = {
  open?: boolean
  transitionDuration?: VerticalMenuContextProps['transitionDuration']
}

type Props = {
  scrollMenu: (container: any, isPerfectScrollbar: boolean) => void
}

const RenderExpandIcon = ({ open, transitionDuration }: RenderExpandIconProps) => (
  <StyledVerticalNavExpandIcon open={open} transitionDuration={transitionDuration}>
    <ChevronRight size={16} strokeWidth={2} />
  </StyledVerticalNavExpandIcon>
)

const VerticalMenu = ({ scrollMenu }: Props) => {
  // Hooks
  const theme = useTheme()
  const { user } = useAuth();
  const verticalNavOptions = useVerticalNav()
  // Vars
  const { isBreakpointReached, transitionDuration } = verticalNavOptions
  const ScrollWrapper = isBreakpointReached ? 'div' : PerfectScrollbar
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [showLoader, setShowLoader] = useState(false)

  // Add ref to track if navigation is in progress
  const navigationTimeoutRef = useRef<NodeJS.Timeout>()

  // Handle navigation with proper state management
  const handleNavigation = async (path: string) => {
    // Clear any existing timeout
    if (navigationTimeoutRef.current) {
      clearTimeout(navigationTimeoutRef.current)
    }

    setLoading(true)

    // Navigate
    router.push(path)

    // Set timeout to clear loading state if navigation takes too long
    navigationTimeoutRef.current = setTimeout(() => {
      setLoading(false)
    }, 1000) // Adjust timeout as needed
  }

  // Clear loading state when pathname changes
  useEffect(() => {
    setLoading(false)
    if (navigationTimeoutRef.current) {
      clearTimeout(navigationTimeoutRef.current)
    }
  }, [pathname])

  const handleLogout = async () => {
    try {
      setShowLoader(true)
      const token = localStorage.getItem('token');

      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (res.ok) {
        localStorage.clear();
        window.location.href = '/auth/login';
      } else {
        console.error('Logout failed');
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setShowLoader(false)
    }
  };

  return (
    <>
      <ScrollWrapper
        {...(isBreakpointReached
          ? {
            className: 'bs-full overflow-y-auto overflow-x-hidden ',
            onScroll: container => scrollMenu(container, false)
          }
          : {
            options: { wheelPropagation: false, suppressScrollX: true },
            onScrollY: container => scrollMenu(container, true)
          })}
      >
        {(showLoader || loading) && <TransparentLoader />}
        <Menu
          popoutMenuOffset={{ mainAxis: 17 }}
          menuItemStyles={menuItemStyles(verticalNavOptions, theme)}
          renderExpandIcon={({ open }) => <RenderExpandIcon open={open} transitionDuration={transitionDuration} />}
          renderExpandedMenuItemIcon={{ icon: <CalendarRange size={10} /> }}
          menuSectionStyles={menuSectionStyles(verticalNavOptions, theme)}
        >

          {/* ================= Dashboard ================ */}
          <MenuSection label="Dashboard">
            <MenuItem
              icon={<Home size={18} />}
              href="/dashboards/home"
              activeUrl="/dashboards/home"
              exactMatch={false}
            >
              Home
            </MenuItem>
          </MenuSection>

          {/* ================= Booking =================== */}
          <MenuSection label="Booking">
            <MenuItem
              icon={<CalendarCheck size={18} />}
              href='/dashboards/booking-calender'
              activeUrl="/dashboards/booking-calender"
              exactMatch={false}
            >
              Booking Calendar
            </MenuItem>

            <SubMenu
              label="Booking"
              icon={<CalendarDays size={18} />}
            >
              <MenuItem
                icon={<CalendarCheck size={18} />}
                // onClick={() => handleNavigation('/dashboards/booking')}
                href='/dashboards/booking'
                activeUrl="/dashboards/booking"
              // exactMatch={false}
              >
                Bookings Master
              </MenuItem>
              <MenuItem
                icon={<CalendarPlus size={18} />}
                // onClick={() => handleNavigation('/dashboards/booking/request-booking')}
                href='/dashboards/booking/request-booking'
                activeUrl="/dashboards/booking/request-booking"
              // exactMatch={true}
              >
                Advance Bookings
              </MenuItem>
            </SubMenu>

            <SubMenu
              label="Rooms"
              icon={<BedSingle size={18} />}
            >
              <MenuItem
                icon={<LogOut size={18} />}
                // onClick={() => handleNavigation('/dashboards/checkout')}
                href='/dashboards/checkout'
                activeUrl="/dashboards/checkout"
                exactMatch={false}
              >
                Check Out
              </MenuItem>

              {user?.role !== 'STAFF' && user?.role !== 'MANAGER' && (
                <MenuItem
                  icon={<Edit3 size={18} />}
                  // onClick={() => handleNavigation('/dashboards/rooms/edit')}
                  href='/dashboards/rooms/edit'
                  activeUrl="/dashboards/rooms/edit"
                // exactMatch={true}
                >
                  Edit Rooms
                </MenuItem>
              )}

              <MenuItem
                icon={<Hotel size={18} />}
                // onClick={() => handleNavigation('/dashboards/rooms')}
                href='/dashboards/rooms'
                activeUrl="/dashboards/rooms"
              // exactMatch={true}
              >
                Availability
              </MenuItem>
            </SubMenu>

            <MenuItem
              icon={<ClipboardPen size={18} />}
              // onClick={() => handleNavigation('/dashboards/service')}
              href='/dashboards/service'
              activeUrl="/dashboards/service"
              exactMatch={false}
            >
              Manage Services
            </MenuItem>

            <MenuItem
              icon={<User size={18} />}
              // onClick={() => handleNavigation('/dashboards/customers')}
              href='/dashboards/customers'
              activeUrl="/dashboards/customers"
              exactMatch={false}
            >
              Customers
            </MenuItem>

            <MenuItem
              icon={<FileText size={18} />}
              // onClick={() => handleNavigation('/dashboards/invoices')}
              href='/dashboards/invoices'
              activeUrl="/dashboards/invoices"
              exactMatch={false}
            >
              Invoices
            </MenuItem>

            {/* ================= Reports SubMenu =================== */}
            <SubMenu
              label="Reports"
              icon={<BarChart3 size={18} />}
            >
              <MenuItem
                icon={<BarChart3 size={18} />}
                // onClick={() => handleNavigation('/dashboards/report/monthly')}
                href='/dashboards/report/monthly'
                activeUrl="/dashboards/report/monthly"
                exactMatch={false}
              >
                Monthly Tax Revenue
              </MenuItem>
              <MenuItem
                icon={<BarChart3 size={18} />}
                // onClick={() => handleNavigation('/dashboards/report/payment')}
                href='/dashboards/report/payment'
                activeUrl="/dashboards/report/payment"
                exactMatch={false}
              >
                Payment Report
              </MenuItem>
              <MenuItem
                icon={<TrendingUp size={18} />}
                // onClick={() => handleNavigation('/dashboards/report')}
                href='/dashboards/report'
                activeUrl="/dashboards/report"
                exactMatch={false}
              >
                General Report
              </MenuItem>
            </SubMenu>

            <MenuItem
              icon={<Wallet size={18} />}
              // onClick={() => handleNavigation('/dashboards/expenses')}
              href='/dashboards/expenses'
              activeUrl="/dashboards/expenses"
              exactMatch={false}
            >
              Add Payments
            </MenuItem>
          </MenuSection>

          {/* ================= Staff / Settings ================= */}
          {user?.role !== 'STAFF' && user?.role !== 'MANAGER' && (
            <MenuSection label="Staff">
              <SubMenu label="Staff Management" icon={<Users size={18} />}>
                <MenuItem
                  icon={<ClipboardList size={18} />}
                  // onClick={() => handleNavigation('/dashboards/staff')}
                  href='/dashboards/staff'
                  activeUrl="/dashboards/staff"
                  exactMatch={false}
                >
                  Staff Dashboard
                </MenuItem>
                <MenuItem
                  icon={<UserCog size={18} />}
                  // onClick={() => handleNavigation('/dashboards/staff/manage')}
                  href='/dashboards/staff/manage'
                  activeUrl="/dashboards/staff/manage"
                  exactMatch={false}
                >
                  Manage Staff
                </MenuItem>
              </SubMenu>

              <MenuItem
                icon={<Settings size={18} />}
                // onClick={() => handleNavigation('/dashboards/settings')}
                href='/dashboards/settings'
                activeUrl="/dashboards/settings"
                exactMatch={false}
              >
                Settings
              </MenuItem>
            </MenuSection>
          )}

          {/* ============== Logout Button ================= */}
          <div className="mt-8 bg-red-500 rounded-md">
            <MenuItem
              icon={<LogOut size={18} className="text-white" />}
              onClick={() => window.confirm('Logout?') && handleLogout()}
            >
              <p className="text-white">Logout</p>
            </MenuItem>
          </div>

        </Menu>
      </ScrollWrapper>
    </>
  )
}
export default VerticalMenu
