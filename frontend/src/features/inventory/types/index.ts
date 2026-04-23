export interface RawMaterialLot {
  lotNo: string
  qty: number
  location: string
  expiryDate: string | null
  daysToExpiry: number | null
  status: string
}

export interface RawMaterialStock {
  rawMaterialId: string
  rawMaterialName: string
  totalQty: number
  unit: string
  safetyStock: number
  isBelowSafety: boolean
  lots: RawMaterialLot[]
}

export interface FinishedGoodLot {
  lotNo: string
  packagingNo: string | null
  qty: number
  location: string
  mfgDate: string | null
  expDate: string | null
  daysToExpiry: number | null
  status: string
}

export interface FinishedGoodStock {
  productId: string
  productName: string
  totalQty: number
  unit: string
  safetyStock: number
  isBelowSafety: boolean
  lots: FinishedGoodLot[]
}

export interface InventorySummaryAlert {
  type: string
  itemName: string
  currentQty: number
  safetyStock: number
}

export interface InventorySummary {
  rawMaterials: { totalItems: number; totalWeight: number; unit: string; belowSafetyCount: number; nearExpiryCount: number }
  finishedGoods: { totalItems: number; totalPacks: number; belowSafetyCount: number; nearExpiryCount: number }
  alerts: InventorySummaryAlert[]
  updatedAt: string
}

export interface InventoryTransaction {
  id: string
  type: 'TRANSFER' | 'ADJUST_IN' | 'ADJUST_OUT' | 'WRITE_OFF'
  lotNo: string
  qty: number
  reason: string
  createdByName: string
  createdAt: string
}

export type TransactionType = 'TRANSFER' | 'ADJUST_IN' | 'ADJUST_OUT' | 'WRITE_OFF'
