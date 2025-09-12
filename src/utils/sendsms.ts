// utils/sendSMS.ts
import axios from 'axios'
import { prisma } from '@/libs/prisma'

export async function sendSMS(
  to: string,
  type: 'bookingConfirmation' | 'reviewRequest',
  variables?: Record<string, string | number>
) {
  try {
    console.log(`Fetching template for type: ${type}`)
    const template = await prisma.sms_template.findUnique({
      where: { name: type }
    })
    console.log('Template fetched:', template)
    if (!template) throw new Error(`Template not found: ${type}`)

    // Replace placeholders
    const fullMessage = template.message.replace(/\{(\w+)\}/g, (_, key) => {
      return variables?.[key] !== undefined ? String(variables[key]) : `{${key}}`
    })
    console.log('Full message to be sent:', fullMessage)

    const queryParams = new URLSearchParams({
      key: '3dc2569568a32de0e389931200a15e16',
      route: '2',
      sender: 'MARANR',
      number: to,
      templateid: template.template_id,
      sms: fullMessage
    })

    const url = `https://sms.co3.live/api/smsapi?${queryParams.toString()}`
    console.log('GET request URL:', url)

    const response = await axios.get(url, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    })

    return {
      success: true
      // messageId: responseData.message_id || responseData.id,
      // status: responseData.status
    }
  } catch (error) {
    console.error('Error sending SMS:', error)
    throw error
  }
}
