// /app/auth/layout.tsx
import type { ChildrenType } from '@core/types'
import type { Locale } from '@configs/i18n'

const Layout = async (props: ChildrenType & { params: Promise<{ lang: Locale }> }) => {


  const { children } = props

  return <>{children}</>
}

export default Layout
