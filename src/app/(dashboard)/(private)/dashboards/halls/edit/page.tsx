'use client'
import { TransparentLoader } from '@/components/transparent'
import { useAuth } from '@/contexts/AuthContext'
import { Check, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { FaEdit, FaPlus, FaTrash } from 'react-icons/fa'

interface Hall {
    id: number
    hallNumber: string
    acPrice: string
    nonAcPrice: string
    isAc: Boolean
}
const HallsPage = () => {
    const [halls, setHalls] = useState<Hall[]>([])
    const router = useRouter()
    const { user: currentUser } = useAuth()
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [formData, setFormData] = useState({
        hallNumber: '',
        acPrice: '',
        nonAcPrice: '',
        isAc: false
    })
    const [editMode, setEditMode] = useState(false)
    const [showAddModal, setShowAddModal] = useState(false)
    const [currentHallId, setCurrentHallId] = useState<number | null>(null)
    const isAdmin = currentUser?.role === 'ADMIN'
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
    const [deleteModal, setDeleteModal] = useState({
        isOpen: false,
        id: null as number | null,
        isLoading: false
    })
    const [deleteError, setDeleteError] = useState('')

    const handleDeleteClick = (id: number) => {
        setDeleteModal({
            isOpen: true,
            id,
            isLoading: false
        })
        setDeleteError('')
    }

    const handleDeleteConfirm = async () => {
        if (!deleteModal.id) return

        try {
            setDeleteModal(prev => ({ ...prev, isLoading: true }))
            const response = await fetch(`/api/halls?id=${deleteModal.id}`, {
                method: 'DELETE'
            })

            if (!response.ok) throw new Error('Delete failed')

            setDeleteModal({ isOpen: false, id: null, isLoading: false })
            fetchHalls()
            //showToast('Room deleted successfully', 'success')
        } catch (err) {
            setDeleteError(err instanceof Error ? err.message : 'Delete failed')
            setDeleteModal(prev => ({ ...prev, isLoading: false }))
        }
    }

    const handleDeleteCancel = () => {
        setDeleteModal({ isOpen: false, id: null, isLoading: false })
        setDeleteError('')
    }

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 5000)
    }
    const fetchHalls = async () => {
        try {
            const response = await fetch('/api/halls')
            if (!response.ok) throw new Error('Failed to fetch halls')
            const data = await response.json()
            console.log('Hall data', data)
            setHalls(data)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load halls')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchHalls()
    }, [])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            const url = editMode ? `/api/halls?id=${currentHallId}` : '/api/halls'
            const method = editMode ? 'PUT' : 'POST'

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            })

            if (!response.ok) throw new Error(editMode ? 'Update failed' : 'Creation failed')

            setShowAddModal(false)
            {
                editMode
                    ? showToast('Updated the hall successfully', 'success')
                    : showToast('New hall added successfully', 'success')
            }
            fetchHalls()
            setFormData({
                hallNumber: '',
                acPrice: '',
                nonAcPrice: '',
                isAc: false
            })
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Operation failed')
        }
    }

    const openEditModal = (hall: Hall) => {
        setEditMode(true)
        setCurrentHallId(hall.id)
        setFormData({
            hallNumber: hall.hallNumber,
            acPrice: hall.acPrice,
            nonAcPrice: hall.nonAcPrice,
            isAc: false
        })
        setShowAddModal(true)
    }
    return (
        <div className='p-6 max-w-7xl mx-auto'>
            <div className='flex justify-between items-center mb-6'>
                <h1 className='text-3xl font-semibold'>Hall Management</h1>
                <button
                    onClick={() => {
                        setEditMode(false)
                        setShowAddModal(true)
                        setFormData({
                            hallNumber: '',
                            acPrice: '',
                            nonAcPrice: '',
                            isAc: false
                        })
                    }}
                    className='bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition flex items-center gap-2'
                >
                    <FaPlus /> Add Hall
                </button>
            </div>
            {toast && (
                <div className='fixed top-6 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full'>
                    <div
                        className={`flex items-center p-4 rounded-lg shadow-lg animate-fadeIn transition-all ${toast.type === 'success'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                : 'bg-rose-50 border border-rose-200 text-rose-800'
                            }`}
                    >
                        <div className={`mr-3 p-2 rounded-full ${toast.type === 'success' ? 'bg-emerald-100' : 'bg-rose-100'}`}>
                            {toast.type === 'success' ? (
                                <Check size={18} className='text-emerald-600' />
                            ) : (
                                <X size={18} className='text-rose-600' />
                            )}
                        </div>
                        <div className='flex-1 font-medium'>{toast.message}</div>
                        <button onClick={() => setToast(null)} className='ml-4 text-gray-500 hover:text-gray-700'>
                            <X size={18} />
                        </button>
                    </div>
                </div>
            )}
            <div className='overflow-x-auto rounded-lg border-gray-200 shadow-lg'>
                <table className='min-w-full bg-white'>
                    <thead className='bg-gradient-to-r from-indigo-500 to-blue-600 text-white uppercase text-sm'>
                        <tr>
                            <th className='py-4 px-6 text-left font-semibold'>Sl No</th>
                            <th className='py-4 px-6 text-left font-semibold'>Hall Number</th>
                            <th className='py-4 px-6 text-left font-semibold'>AC Price per hour</th>
                            <th className='py-4 px-6 text-left font-semibold'>Non-AC Price per hour</th>
                            <th className='py-4 px-6 text-left font-semibold'>Actions</th>
                        </tr>
                    </thead>
                    <tbody className='text-gray-700'>
                        {halls.map((hall, index) => (
                            <tr key={hall.id} className='border-b border-gray-100 hover:bg-indigo-50/50 transition-all duration-200'>
                                <td className='py-4 px-6 font-medium'>{index + 1}</td>
                                <td className='py-4 px-6 font-medium'>{hall.hallNumber}</td>
                                <td className='py-4 px-6 font-medium'>₹{hall.acPrice}</td>
                                <td className='py-4 px-6 font-medium'>₹{hall.nonAcPrice}</td>
                                <td className='py-4 px-6'>
                                    <div className='flex gap-3'>
                                        <button
                                            onClick={() => openEditModal(hall)}
                                            className='p-2 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200 transition-colors duration-200'
                                            title='Edit'
                                        >
                                            <FaEdit className='w-4 h-4' />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteClick(hall.id)}
                                            className='p-2 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-colors duration-200'
                                            title='Delete'
                                        >
                                            <FaTrash className='w-4 h-4' />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {deleteModal.isOpen && (
                <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50'>
                    <div className='bg-white rounded-lg shadow-xl max-w-md w-full p-6'>
                        <h3 className='text-lg font-medium text-gray-900 mb-4'>Confirm Deletion</h3>
                        <p className='text-gray-600 mb-6'>
                            Are you sure you want to delete this hall? This action cannot be undone.
                        </p>

                        {deleteError && <div className='mb-4 p-2 bg-red-100 text-red-700 rounded text-sm'>{deleteError}</div>}

                        <div className='flex justify-end gap-3'>
                            <button
                                onClick={handleDeleteCancel}
                                disabled={deleteModal.isLoading}
                                className='px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50'
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDeleteConfirm}
                                disabled={deleteModal.isLoading}
                                className='px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:bg-red-600'
                            >
                                {deleteModal.isLoading ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Add/Edit Modal - IMPROVED VERSION */}
            {showAddModal && (
                <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50'>
                    <div className='bg-white rounded-xl shadow-2xl p-6 w-full max-w-2xl transform transition-all'>
                        {/* Modal Header */}
                        <div className='flex justify-between items-center mb-6 pb-4 border-b'>
                            <h2 className='text-2xl font-bold text-gray-800'>
                                {editMode ? 'Edit Hall Details' : 'Add New Party Hall'}
                            </h2>
                            <button
                                onClick={() => setShowAddModal(false)}
                                className='text-gray-400 hover:text-gray-600 transition-colors'
                                aria-label='Close modal'
                            >
                                <svg
                                    xmlns='http://www.w3.org/2000/svg'
                                    className='h-6 w-6'
                                    fill='none'
                                    viewBox='0 0 24 24'
                                    stroke='currentColor'
                                >
                                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M6 18L18 6M6 6l12 12' />
                                </svg>
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className='space-y-6'>
                            {/* Hall Number Field */}
                            <div>
                                <label className='block text-sm font-semibold text-gray-700 mb-2'>
                                    Hall Number <span className='text-red-500'>*</span>
                                </label>
                                <input
                                    type='text'
                                    required
                                    className='w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow'
                                    value={formData.hallNumber}
                                    onChange={e => setFormData({ ...formData, hallNumber: e.target.value })}
                                />
                            </div>

                            {/* Price Fields - Grid Layout */}
                            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                                <div>
                                    <label className='block text-sm font-semibold text-gray-700 mb-2'>
                                        AC Price (₹) <span className='text-red-500'>*</span>
                                    </label>
                                    <div className='relative'>
                                        <span className='absolute left-3 top-3 text-gray-500'>₹</span>
                                        <input
                                            type='number'
                                            required
                                            min='0'
                                            className='w-full border border-gray-300 rounded-lg p-3 pl-8 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow'
                                            value={formData.acPrice}
                                            onChange={e => setFormData({ ...formData, acPrice: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className='block text-sm font-semibold text-gray-700 mb-2'>
                                        Non-AC Price (₹) <span className='text-red-500'>*</span>
                                    </label>
                                    <div className='relative'>
                                        <span className='absolute left-3 top-3 text-gray-500'>₹</span>
                                        <input
                                            type='number'
                                            required
                                            min='0'
                                            className='w-full border border-gray-300 rounded-lg p-3 pl-8 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow'
                                            value={formData.nonAcPrice}
                                            onChange={e => setFormData({ ...formData, nonAcPrice: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* AC Availability Checkbox */}
                            <div className='flex items-center space-x-3 bg-gray-50 p-4 rounded-lg'>
                                <input
                                    type='checkbox'
                                    id='isAc'
                                    checked={formData.isAc}
                                    onChange={e => setFormData({ ...formData, isAc: e.target.checked })}
                                    className='w-5 h-5 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500'
                                />
                                <label htmlFor='isAc' className='text-sm font-medium text-gray-700'>
                                    AC Available
                                </label>
                            </div>
                            {/* Form Actions */}
                            <div className='flex justify-end gap-3 pt-4 border-t'>
                                <button
                                    type='button'
                                    onClick={() => setShowAddModal(false)}
                                    className='px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    className='px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors font-medium'
                                >
                                    {editMode ? 'Update Hall' : 'Add Hall'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default HallsPage
