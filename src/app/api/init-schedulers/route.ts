// app/api/init-schedulers/route.ts

import { scheduleInventorySync, scheduleRateSync } from '@/libs/scheduled-tasks'
let schedulersInitialized = false
export async function POST() {
  if (!schedulersInitialized) {
    scheduleInventorySync()
    scheduleRateSync()
    schedulersInitialized = true

    return Response.json({
      message: 'Schedulers initialized successfully',
      status: 'active'
    })
  }

  return Response.json({
    message: 'Schedulers already running',
    status: 'active'
  })
}
