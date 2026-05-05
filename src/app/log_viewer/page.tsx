'use client'

import LogViewer from '@/components/logs/LogViewer'
import LogStats from '@/components/logs/LogStats'
import { useState } from 'react'

export default function LogsPage() {
    const [selectedDate, setSelectedDate] = useState('')

    return (
        <div className='p-4'>
            <h1 className='text-xl font-semibold mb-4'>Application Logs</h1>

            <div className='mb-6'>
                <LogStats selectedDate={selectedDate} />
            </div>

            <LogViewer onDateChange={setSelectedDate} />
        </div>
    )
}
