// utils/sendSMS.ts
import axios from 'axios'

interface TemplateData {
  id: string
  message: string
}

interface Templates {
  bookingConfirmation: TemplateData
  reviewRequest: TemplateData
}

const templates: Templates = {
  bookingConfirmation: {
    id: '1707175638341423373',
    message:
      'Dear {name} your booking at Maran Residency is confirmed {details} Total {total} Paid {paid} Balance {balance} For assistance call +91-9566620550. Thank you for choosing Maran Residency.'
  },
  reviewRequest: {
    id: '1707175638453290620',
    message:
      'Dear {name} thank you for staying at Maran Residency {date} We value your review and look forward to serving you again.'
  }
}

export async function sendSMS(
  to: string,
  type: 'bookingConfirmation' | 'reviewRequest',
  variables?: Record<string, string | number>
) {
  try {
    const template = templates[type]
    if (!template) throw new Error('Invalid template type')

    const templateId = template.id

    // Replace placeholders with actual values
    const fullMessage = template.message.replace(/\{(\w+)\}/g, (_, key) => {
      return variables?.[key] !== undefined ? String(variables[key]) : `{${key}}`
    })
    console.log('Full message to be sent:', fullMessage)

    // Create query parameters for GET request
    const queryParams = new URLSearchParams({
      key: '3dc2569568a32de0e389931200a15e16',
      route: '2',
      sender: 'MARANR',
      number: to,
      templateid: templateId,
      sms: fullMessage
    })

    const url = `https://sms.co3.live/api/smsapi?${queryParams.toString()}`
    console.log('GET request URL:', url)

    const response = await axios.get(url, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    })

    const responseData = response.data
    return {
      success: true,
      data: responseData,
      messageId: responseData.message_id || responseData.id,
      status: responseData.status
    }
  } catch (error) {
    console.error('Error sending SMS:', error)
    throw error
  }
}
