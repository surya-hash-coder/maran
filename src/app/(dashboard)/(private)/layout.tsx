// import Button from '@mui/material/Button'
// import type { ChildrenType } from '@core/types'
// import type { Locale } from '@configs/i18n'
// import LayoutWrapper from '@layouts/LayoutWrapper'
// import VerticalLayout from '@layouts/VerticalLayout'
// import HorizontalLayout from '@layouts/HorizontalLayout'
// import Providers from '@components/Providers'
// import Navigation from '@components/layout/vertical/Navigation'
// import Header from '@components/layout/horizontal/Header'
// import VerticalFooter from '@components/layout/vertical/Footer'
// import HorizontalFooter from '@components/layout/horizontal/Footer'
// import Customizer from '@core/components/customizer'
// import ScrollToTop from '@core/components/scroll-to-top'
// import { i18n } from '@configs/i18n'
// import { getSystemMode } from '@core/utils/serverHelpers'
// import Navbar from '@/components/layout/vertical/Navbar'

// // CORRECTED INTERFACE - params must be a Promise
// interface DashboardLayoutProps {
//   children: React.ReactNode
//   params: Promise<{  // Changed: params is now a Promise
//     lang: Locale
//   }>
// }

// const Layout = async ({ children, params }: DashboardLayoutProps) => {
//   // Await the params Promise to get the resolved value
//   const { lang } = await params

//   // Vars
//   const direction = i18n.langDirection[lang]
//   const systemMode = await getSystemMode()

//   return (
//     <Providers direction={direction}>
//       <LayoutWrapper
//         systemMode={systemMode}
//         verticalLayout={
//           <VerticalLayout
//             navigation={<Navigation mode={'system'} />}
//             navbar={<Navbar />}
//             footer={<VerticalFooter />}
//           >
//             {children}
//           </VerticalLayout>
//         }
//         horizontalLayout={
//           <HorizontalLayout header={<Header />} footer={<HorizontalFooter />}>
//             {children}
//           </HorizontalLayout>
//         }
//       />
//       <ScrollToTop className='mui-fixed'>
//         <Button
//           variant='contained'
//           className='is-10 bs-10 rounded-full p-0 min-is-0 flex items-center justify-center'
//         >
//           <i className='ri-arrow-up-line' />
//         </Button>
//       </ScrollToTop>
//       <Customizer dir={direction} />
//     </Providers>
//   )
// }

// export default Layout

// src/app/(dashboard)/(private)/layout.tsx
import Button from '@mui/material/Button'
import type { ChildrenType } from '@core/types'
import type { Locale } from '@configs/i18n'
import LayoutWrapper from '@layouts/LayoutWrapper'
import VerticalLayout from '@layouts/VerticalLayout'
import HorizontalLayout from '@layouts/HorizontalLayout'
import Providers from '@components/Providers'
import Navigation from '@components/layout/vertical/Navigation'
import Header from '@components/layout/horizontal/Header'
import VerticalFooter from '@components/layout/vertical/Footer'
import HorizontalFooter from '@components/layout/horizontal/Footer'
// import Customizer from '@core/components/customizer'
import ScrollToTop from '@core/components/scroll-to-top'
import { i18n } from '@configs/i18n'
import { getSystemMode } from '@core/utils/serverHelpers'
import Navbar from '@/components/layout/vertical/Navbar'

// FIXED: No params needed if there are no dynamic segments
interface DashboardLayoutProps {
  children: React.ReactNode
  // Remove params entirely if no dynamic segments exist
}

const Layout = async ({ children }: DashboardLayoutProps) => {
  // Use a default language or get it from another source (cookies, headers, etc.)
  const lang: Locale = 'en' // or get from cookies/headers

  // Vars
  const direction = i18n.langDirection[lang]
  const systemMode = await getSystemMode()

  return (
    <Providers direction={direction}>
      <LayoutWrapper
        systemMode={systemMode}
        verticalLayout={
          <VerticalLayout
            navigation={<Navigation mode={'system'} />}
            navbar={<Navbar />}
            footer={<VerticalFooter />}
          >
            {children}
          </VerticalLayout>
        }
        horizontalLayout={
          <HorizontalLayout header={<Header />} footer={<HorizontalFooter />}>
            {children}
          </HorizontalLayout>
        }
      />
      <ScrollToTop className='mui-fixed'>
        <Button
          variant='contained'
          className='is-10 bs-10 rounded-full p-0 min-is-0 flex items-center justify-center'
        >
          <i className='ri-arrow-up-line' />
        </Button>
      </ScrollToTop>
      {/* <Customizer dir={direction} /> */}
    </Providers>
  )
}

export default Layout
