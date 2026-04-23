export type ShipmentStatus = 'PLANNED' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'

export interface ShipmentItem {
  lotNo: string
  qty: number
}

export interface ShipmentPlan {
  id: string
  shipmentNo: string
  customerName: string
  plannedDate: string
  deadline: string | null
  status: ShipmentStatus
  urgency: string | null
  totalItems: number
  totalQty: number
  items: ShipmentItem[] | null
}

export interface ShipmentHistory {
  id: string
  shipmentNo: string
  customerName: string
  channel: string | null
  plannedDate: string
  actualShipDate: string
  waybillNo: string | null
  vehicleNo: string | null
  driverName: string | null
  status: ShipmentStatus
}

export interface CreateShipmentBody {
  customerId: string
  plannedDate: string
  items: { lotNo: string; qty: number }[]
  memo?: string
}
