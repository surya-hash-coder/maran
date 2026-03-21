import jwt from 'jsonwebtoken'

const SECRET = process.env.JWT_SECRET || 'afhoahsfpijhpoajwrhp3aryoq@H333$231839082345j'

// Admin token types
export interface AdminJwtPayload {
  id: number
  email: string
  role: string
  type?: string
}

// Employee token types
export interface EmployeeJwtPayload {
  id: number
  phone: string
  name: string
  type: 'employee'
}

// Admin token functions
export const generateToken = (user: AdminJwtPayload): string => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      type: 'admin'
    },
    SECRET,
    { expiresIn: '7d' }
  )
}

export const verifyToken = (token: string): AdminJwtPayload | null => {
  try {
    const decoded = jwt.verify(token, SECRET) as any
    // Return only if it's admin token
    if (decoded.type === 'admin') {
      return {
        id: decoded.id,
        email: decoded.email,
        role: decoded.role
      }
    }
    return null
  } catch (error) {
    return null
  }
}

// Employee token functions
export const generateEmployeeToken = (employee: EmployeeJwtPayload): string => {
  return jwt.sign(
    {
      id: employee.id,
      phone: employee.phone,
      name: employee.name,
      type: 'employee'
    },
    SECRET,
    { expiresIn: '30d' }
  )
}

export const verifyEmployeeToken = (token: string): EmployeeJwtPayload | null => {
  try {
    const decoded = jwt.verify(token, SECRET) as any
    // Verify it's an employee token
    if (decoded.type !== 'employee') return null
    return {
      id: decoded.id,
      phone: decoded.phone,
      name: decoded.name,
      type: decoded.type
    }
  } catch (error) {
    return null
  }
}

// Generic verification for middleware (useful if you have endpoints accessible by both)
export const verifyAnyToken = (token: string): AdminJwtPayload | EmployeeJwtPayload | null => {
  try {
    const decoded = jwt.verify(token, SECRET) as any

    if (decoded.type === 'admin') {
      return {
        id: decoded.id,
        email: decoded.email,
        role: decoded.role
      }
    } else if (decoded.type === 'employee') {
      return {
        id: decoded.id,
        phone: decoded.phone,
        name: decoded.name,
        type: decoded.type
      }
    }

    return null
  } catch (error) {
    return null
  }
}
