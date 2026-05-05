// components/logs/LogStats.tsx
'use client'

import { useEffect, useState } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'

interface LogStatsProps {
    selectedDate: string
}

interface StatsData {
    total: number
    info: number
    warning: number
    error: number
}

export default function LogStats({ selectedDate }: LogStatsProps) {
    const [stats, setStats] = useState<StatsData>({ total: 0, info: 0, warning: 0, error: 0 })
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (!selectedDate) return

        async function fetchStats() {
            setLoading(true)
            try {
                // Use the stats parameter to get aggregated data
                const response = await fetch(`/api/logs/stats?date=${selectedDate}&stats=1`)
                const data = await response.json()
                setStats(data)
            } catch (error) {
                console.error('Failed to fetch stats:', error)
            } finally {
                setLoading(false)
            }
        }

        fetchStats()
    }, [selectedDate])

    // Prepare data for pie chart
    const pieData = [
        { name: 'Info', value: stats.info, color: '#10b981' }, // green
        { name: 'Warning', value: stats.warning, color: '#f59e0b' }, // yellow
        { name: 'Error', value: stats.error, color: '#ef4444' } // red
    ].filter(item => item.value > 0)

    const totalRequests = stats.total

    return (
        <div className='grid grid-cols-1 md:grid-cols-3 gap-3'>
            {/* PIE */}
            <div className='border rounded-md p-3 bg-white'>
                <div className='text-sm font-medium mb-2'>Log Distribution</div>

                {loading ? (
                    <div className='h-32 flex items-center justify-center text-sm text-gray-400'>Loading...</div>
                ) : totalRequests === 0 ? (
                    <div className='h-32 flex items-center justify-center text-sm text-gray-400'>No data</div>
                ) : (
                    <ResponsiveContainer width='100%' height={140}>
                        <PieChart>
                            <Pie data={pieData} cx='50%' cy='50%' outerRadius={55} dataKey='value'>
                                {pieData.map((entry, index) => (
                                    <Cell key={index} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                )}
            </div>

            {/* WARN */}
            <div className='border rounded-md p-4 bg-white flex flex-col items-center justify-center text-center'>
                <div className='text-xl text-gray-500 mb-1'>Warnings</div>

                <div className='text-4xl font-bold text-yellow-600 leading-none'>{loading ? '-' : stats.warning}</div>

                <div className='text-sm text-gray-500 mt-2'>
                    {totalRequests > 0 ? `${((stats.warning / totalRequests) * 100).toFixed(1)}% of logs` : '-'}
                </div>
            </div>

            {/* ERROR */}
            <div className='border rounded-md p-4 bg-white flex flex-col items-center justify-center text-center'>
                <div className='text-xl text-gray-500 mb-1'>Errors</div>

                <div className='text-4xl font-bold text-red-600 leading-none'>{loading ? '-' : stats.error}</div>

                <div className='text-sm text-gray-500 mt-2'>
                    {totalRequests > 0 ? `${((stats.error / totalRequests) * 100).toFixed(1)}% of logs` : '-'}
                </div>
            </div>
        </div>
    )
}
