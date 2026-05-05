'use client'

import { useEffect, useState } from 'react'
import React from 'react'

export type LogEntry = {
    level: number
    time: string
    method?: string
    endpoint?: string
    status?: number
    duration?: number
    message?: string

    error?: {
        name?: string
        message?: string
        details?: string
        stack?: string
        code?: string
        meta?: any
    }
}

interface LogViewerProps {
    onDateChange?: (date: string) => void
}

export default function LogViewer({ onDateChange }: LogViewerProps) {
    const [logs, setLogs] = useState<LogEntry[]>([])
    const [dates, setDates] = useState<string[]>([])
    const [expanded, setExpanded] = useState<number | null>(null)

    const [date, setDate] = useState('')
    const [level, setLevel] = useState('')
    const [search, setSearch] = useState('')

    const [loading, setLoading] = useState(true)
    const [loadingDates, setLoadingDates] = useState(true)

    async function fetchDates() {
        setLoadingDates(true)
        try {
            const res = await fetch('/api/logs?dates=1')
            const data = await res.json()

            setDates(data.dates || [])
            if (data.dates?.length) {
                setDate(data.dates[0])
            }
        } finally {
            setLoadingDates(false)
        }
    }

    async function fetchLogs() {
        if (!date) return

        setLoading(true)

        try {
            const params = new URLSearchParams()
            params.set('date', date)

            if (level) params.set('level', level)
            if (search) params.set('search', search)

            const res = await fetch(`/api/logs?${params.toString()}`)
            const data = await res.json()

            setLogs(data.logs || [])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchDates()
    }, [])

    useEffect(() => {
        fetchLogs()
    }, [date, level, search])

    useEffect(() => {
        if (date && onDateChange) {
            onDateChange(date)
        }
    }, [date, onDateChange])

    function levelLabel(level: number) {
        if (level >= 50) return 'ERROR'
        if (level >= 40) return 'WARN'
        return 'INFO'
    }

    function levelColor(level: number) {
        if (level >= 50) return 'text-red-600'
        if (level >= 40) return 'text-yellow-600'
        return 'text-green-600'
    }

    return (
        <div className='p-4 space-y-4'>
            {/* Filters */}
            <div className='flex gap-2 flex-wrap'>
                <select
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className='border rounded p-2'
                    disabled={loadingDates}
                >
                    {dates.map(d => (
                        <option key={d} value={d}>
                            {d}
                        </option>
                    ))}
                </select>

                <select value={level} onChange={e => setLevel(e.target.value)} className='border rounded p-2'>
                    <option value=''>All Levels</option>
                    <option value='30'>Info</option>
                    <option value='40'>Warn</option>
                    <option value='50'>Error</option>
                </select>

                <input
                    placeholder='Search endpoint or message'
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className='border rounded p-2'
                />
            </div>

            {/* Table */}
            <div className='border rounded overflow-hidden'>
                {loading ? (
                    <div className='p-8'>
                        <div className='animate-pulse space-y-3'>
                            <div className='h-4 bg-gray-200 rounded w-1/4' />
                            <div className='h-4 bg-gray-200 rounded w-full' />
                            <div className='h-4 bg-gray-200 rounded w-full' />
                            <div className='h-4 bg-gray-200 rounded w-full' />
                            <div className='h-4 bg-gray-200 rounded w-5/6' />
                            <div className='h-4 bg-gray-200 rounded w-full' />
                            <div className='h-4 bg-gray-200 rounded w-3/4' />
                        </div>
                    </div>
                ) : (
                    <table className='w-full text-sm'>
                        <thead className='bg-gray-100'>
                            <tr>
                                <th className='p-2 text-left'>Time</th>
                                <th className='p-2 text-left'>Level</th>
                                <th className='p-2 text-left'>Method</th>
                                <th className='p-2 text-left'>Endpoint</th>
                                <th className='p-2 text-left'>Status</th>
                                <th className='p-2 text-left'>Duration</th>
                                <th className='p-2 text-left'>Message</th>
                            </tr>
                        </thead>

                        <tbody>
                            {logs.map((log, i) => (
                                <React.Fragment key={i}>
                                    <tr
                                        key={i}
                                        className={`border-t ${log.error ? 'cursor-pointer hover:bg-gray-50' : ''}`}
                                        onClick={() => (log.error ? setExpanded(expanded === i ? null : i) : null)}
                                    >
                                        <td className='p-2'>{new Date(log.time).toLocaleTimeString()}</td>

                                        <td className={`p-2 font-medium ${levelColor(log.level)}`}>{levelLabel(log.level)}</td>

                                        <td className='p-2'>{log.method}</td>

                                        <td className='p-2 font-mono text-xs'>{log.endpoint}</td>

                                        <td className='p-2'>{log.status}</td>

                                        <td className='p-2'>{log.duration ? `${log.duration}ms` : '-'}</td>

                                        <td className='p-2'>
                                            {log.message}
                                            {log.error && <span className='ml-2 text-xs text-red-500'>(click for details)</span>}
                                        </td>
                                    </tr>

                                    {/* expanded error row */}
                                    {expanded === i && log.error && (
                                        <tr>
                                            <td colSpan={7} className='bg-gray-950 text-gray-100 p-4'>
                                                <div className='space-y-3 text-xs'>
                                                    {log.error.name && (
                                                        <div>
                                                            <span className='text-red-400 font-semibold'>Error:</span> {log.error.name}
                                                        </div>
                                                    )}

                                                    {log.error.code && (
                                                        <div>
                                                            <span className='text-yellow-400 font-semibold'>Code:</span> {log.error.code}
                                                        </div>
                                                    )}

                                                    {log.error.message && (
                                                        <div>
                                                            <span className='text-blue-400 font-semibold'>Message:</span> {log.error.message}
                                                        </div>
                                                    )}

                                                    {log.error.details && (
                                                        <div>
                                                            <div className='text-red-400 font-semibold mb-1'>Details</div>
                                                            <pre className='p-3 bg-black rounded text-white overflow-auto text-xs whitespace-pre-wrap'>
                                                                {log.error.details}
                                                            </pre>
                                                        </div>
                                                    )}

                                                    {log.error.stack && (
                                                        <div>
                                                            <div className='text-red-400 font-semibold mb-1'>Stack</div>
                                                            <pre className='p-3 bg-black rounded overflow-auto text-xs whitespace-pre-wrap'>
                                                                {log.error.stack}
                                                            </pre>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}

                            {logs.length === 0 && (
                                <tr>
                                    <td colSpan={7} className='p-6 text-center text-gray-500'>
                                        No logs found
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    )
}
