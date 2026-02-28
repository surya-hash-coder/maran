
'use client'

// React Imports
import { forwardRef, useEffect, useState } from 'react'
import type { AnchorHTMLAttributes, ForwardRefRenderFunction, ReactElement, ReactNode } from 'react'

// Next Imports
import { usePathname } from 'next/navigation'

// Third-party Imports
import classnames from 'classnames'
import { useUpdateEffect } from 'react-use'
import type { CSSObject } from '@emotion/styled'

// Type Imports
import type { ChildrenType, MenuItemElement, MenuItemExactMatchUrlProps, RootStylesType } from '../../types'

// Component Imports
import MenuButton from './MenuButton'
import { TransparentLoader } from '@/components/transparent'

// Hook Imports
import useVerticalNav from '../../hooks/useVerticalNav'
import useVerticalMenu from '../../hooks/useVerticalMenu'

// Util Imports
import { renderMenuIcon } from '../../utils/menuUtils'
import { menuClasses } from '../../utils/menuClasses'

// Styled Component Imports
import StyledMenuLabel from '../../styles/StyledMenuLabel'
import StyledMenuPrefix from '../../styles/StyledMenuPrefix'
import StyledMenuSuffix from '../../styles/StyledMenuSuffix'
import StyledVerticalMenuItem from '../../styles/vertical/StyledVerticalMenuItem'

export type MenuItemProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'prefix'> &
  RootStylesType &
  Partial<ChildrenType> &
  MenuItemExactMatchUrlProps & {
    icon?: ReactElement
    prefix?: ReactNode
    suffix?: ReactNode
    disabled?: boolean
    target?: string
    rel?: string
    component?: string | ReactElement
    onActiveChange?: (active: boolean) => void

    /**
     * @ignore
     */
    level?: number
  }

const MenuItem: ForwardRefRenderFunction<HTMLLIElement, MenuItemProps> = (props, ref) => {
  // Props
  const {
    children,
    icon,
    className,
    prefix,
    suffix,
    level = 0,
    disabled = false,
    exactMatch = false,
    activeUrl,
    component,
    onActiveChange,
    rootStyles,
    href,
    ...rest
  } = props

  // States
  const [active, setActive] = useState(false)
  const [loading, setLoading] = useState(false)

  // Hooks
  const pathname = usePathname()
  const { menuItemStyles, renderExpandedMenuItemIcon, textTruncate } = useVerticalMenu()
  const { isCollapsed, isHovered, isPopoutWhenCollapsed, toggleVerticalNav, isToggled, isBreakpointReached } =
    useVerticalNav()

  // // Determine if this menu item should be active based on current path
  // useEffect(() => {
  //   const checkActive = () => {
  //     const currentPath = pathname
  //     const targetUrl = href || (component && typeof component !== 'string' && component.props.href)

  //     if (!targetUrl) return

  //     if (exactMatch) {
  //       setActive(currentPath === targetUrl)
  //     } else {
  //       // For submenu items, check if current path starts with the target URL
  //       // or if activeUrl is provided and matches
  //       if (activeUrl) {
  //         setActive(
  //           currentPath === activeUrl ||
  //           currentPath.startsWith(activeUrl + '/')
  //         )
  //       } else {
  //         setActive(currentPath.startsWith(targetUrl) || currentPath === targetUrl)
  //       }
  //     }
  //   }

  //   checkActive()
  // }, [pathname, href, component, exactMatch, activeUrl])

  useEffect(() => {
    const checkActive = () => {
      const currentPath = pathname
      const targetUrl = href || (component && typeof component !== 'string' && component.props.href)

      if (!targetUrl) return

      if (exactMatch) {
        // Exact match - only active if paths are identical
        setActive(currentPath === targetUrl)
      } else {
        // For submenu items, we need to match more precisely
        if (activeUrl) {
          // Use activeUrl if provided
          setActive(currentPath === activeUrl)
        } else {
          // Split both paths into segments
          const currentSegments = currentPath.split('/').filter(Boolean)
          const targetSegments = targetUrl.split('/').filter(Boolean)

          // Check if the target matches exactly the beginning segments
          // AND the next segment doesn't exist (to avoid matching parent paths)
          if (currentSegments.length >= targetSegments.length) {
            const matches = targetSegments.every((segment, index) =>
              segment === currentSegments[index]
            )

            // Only active if the target segments match exactly and 
            // we're not matching a parent path
            setActive(matches && currentSegments.length === targetSegments.length)
          } else {
            setActive(false)
          }
        }
      }
    }

    checkActive()
  }, [pathname, href, component, exactMatch, activeUrl])
  // Notify parent of active state changes
  useUpdateEffect(() => {
    onActiveChange?.(active)
  }, [active])

  // Get the styles for the specified element.
  const getMenuItemStyles = (element: MenuItemElement): CSSObject | undefined => {
    if (menuItemStyles) {
      const params = { level, disabled, active, isSubmenu: false }
      const styleFunction = menuItemStyles[element]
      if (styleFunction) {
        return typeof styleFunction === 'function' ? styleFunction(params) : styleFunction
      }
    }
  }

  const handleClick = async (e: any) => {
    if (disabled || loading) return

    // e.preventDefault?.()

    // Close mobile menu if open
    if (isToggled) {
      toggleVerticalNav()
    }

    setLoading(true)

    // Call original onClick if provided
    if (rest.onClick) {
      await rest.onClick(e)
    }

    // Navigate if href exists and we're not already there
    const targetUrl = href || (component && typeof component !== 'string' && component.props.href)
    if (targetUrl && targetUrl !== pathname) {
      // Let the navigation happen naturally through the anchor tag
      // or through the router if using custom navigation
    } else {
      // If no navigation needed, clear loading after a short delay
      setTimeout(() => setLoading(false), 300)
    }
  }

  // Clear loading when pathname changes (navigation completed)
  useEffect(() => {
    setLoading(false)
  }, [pathname])

  return (
    <StyledVerticalMenuItem
      ref={ref}
      className={classnames(
        menuClasses.menuItemRoot,
        { [menuClasses.disabled]: disabled || loading },
        { [menuClasses.active]: active },
        className
      )}
      level={level}
      isCollapsed={isCollapsed}
      isPopoutWhenCollapsed={isPopoutWhenCollapsed}
      disabled={disabled || loading}
      buttonStyles={getMenuItemStyles('button')}
      menuItemStyles={getMenuItemStyles('root')}
      rootStyles={rootStyles}
    >
      {loading && <TransparentLoader />}
      <MenuButton
        className={classnames(menuClasses.button, { [menuClasses.active]: active })}
        component={component}
        tabIndex={disabled || loading ? -1 : 0}
        href={href}
        {...rest}
        onClick={handleClick}
      >
        {/* Menu Item Icon */}
        {renderMenuIcon({
          icon,
          level,
          active,
          disabled: disabled || loading,
          renderExpandedMenuItemIcon,
          styles: getMenuItemStyles('icon'),
          isBreakpointReached
        })}

        {/* Menu Item Prefix */}
        {prefix && (
          <StyledMenuPrefix
            isHovered={isHovered}
            isCollapsed={isCollapsed}
            firstLevel={level === 0}
            className={menuClasses.prefix}
            rootStyles={getMenuItemStyles('prefix')}
          >
            {prefix}
          </StyledMenuPrefix>
        )}

        {/* Menu Item Label */}
        <StyledMenuLabel
          className={menuClasses.label}
          rootStyles={getMenuItemStyles('label')}
          textTruncate={textTruncate}
        >
          {children}
        </StyledMenuLabel>

        {/* Menu Item Suffix */}
        {suffix && (
          <StyledMenuSuffix
            isHovered={isHovered}
            isCollapsed={isCollapsed}
            firstLevel={level === 0}
            className={menuClasses.suffix}
            rootStyles={getMenuItemStyles('suffix')}
          >
            {suffix}
          </StyledMenuSuffix>
        )}
      </MenuButton>
    </StyledVerticalMenuItem>
  )
}

export default forwardRef(MenuItem)
