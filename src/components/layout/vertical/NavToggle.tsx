// 'use client'

// // Hook Imports
// import useVerticalNav from '@menu/hooks/useVerticalNav'

// const NavToggle = () => {
//   // Hooks
//   const { toggleVerticalNav, isBreakpointReached } = useVerticalNav()

//   const handleClick = () => {
//     toggleVerticalNav()

//   }

//   return (
//     <>
//       {/* <i className='ri-menu-line text-xl cursor-pointer' onClick={handleClick} /> */}
//       {/* Comment following code and uncomment above code in order to toggle menu on desktop screens as well */}
//       {isBreakpointReached && <i className='ri-menu-line text-xl cursor-pointer' onClick={handleClick} />}
//     </>
//   )
// }

// export default NavToggle

'use client'

// Hook Imports
import useVerticalNav from '@menu/hooks/useVerticalNav'
// Lucide React Icon Import
import { Menu } from 'lucide-react' // Import the Menu icon

const NavToggle = () => {
  // Hooks
  const { toggleVerticalNav, isBreakpointReached } = useVerticalNav()

  const handleClick = () => {
    toggleVerticalNav()
  }

  return (
    <>
      {/* Render the Lucide Menu icon with conditional logic */}
      {isBreakpointReached && (
        <Menu
          className="cursor-pointer"
          size="1.5rem" // Equivalent to text-xl (24px)
          onClick={handleClick}
        />
      )}
    </>
  )
}

export default NavToggle
