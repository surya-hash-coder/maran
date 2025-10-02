// lib/mmt-helpers.ts

interface MMTInventoryData {
  hotelId: string
  rooms: {
    roomTypeId: number
    dates: {
      date: string
      availableCount: number
    }[]
  }[]
}

interface MMTRateData {
  hotelId: string
  rates: {
    roomTypeId: number
    dates: {
      date: string
      acPrice: number
      nonAcPrice: number
      onlineAcPrice?: number
      onlineNonAcPrice?: number
    }[]
  }[]
}

// Helper function to push inventory to MMT
export async function pushInventoryToMMT(inventoryData: MMTInventoryData) {
  try {
    // Your internal API call first
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/mmt/inventory`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(inventoryData)
    })

    const result = await response.json()

    if (result.success) {
      // Then push to MakeMyTrip's API
      // You'll get these details from MMT
      const mmtResponse = await fetch(`${process.env.MMT_API_URL}/inventory/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.MMT_API_TOKEN}`,
          'X-Hotel-ID': inventoryData.hotelId
        },
        body: JSON.stringify({
          hotel_id: inventoryData.hotelId,
          inventory: result.inventory
        })
      })

      return await mmtResponse.json()
    }

    throw new Error('Internal inventory update failed')
  } catch (error) {
    console.error('MMT inventory push failed:', error)
    throw error
  }
}

// Helper function to push rates to MMT
export async function pushRatesToMMT(rateData: MMTRateData) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/mmt/rates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(rateData)
    })

    const result = await response.json()

    if (result.success) {
      // Push to MakeMyTrip
      const mmtResponse = await fetch(`${process.env.MMT_API_URL}/rates/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.MMT_API_TOKEN}`,
          'X-Hotel-ID': rateData.hotelId
        },
        body: JSON.stringify({
          hotel_id: rateData.hotelId,
          rates: result.rates
        })
      })

      return await mmtResponse.json()
    }

    throw new Error('Internal rate update failed')
  } catch (error) {
    console.error('MMT rate push failed:', error)
    throw error
  }
}
