export type PlanStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type InspectionResult = 'PASS' | 'FAIL' | 'CONDITIONAL'

export interface IncomingPlan {
  id: string
  rawMaterialId: string
  rawMaterialName: string
  supplierId: string
  supplierName: string
  plannedDate: string
  plannedQty: number
  actualQty?: number
  status: PlanStatus
  createdAt: string
}

export interface IncomingLot {
  id: string
  lotNo: string
  rawMaterialName: string
  supplierName: string
  qty: number
  remainQty: number
  unit: string
  receivedDate: string
  expiryDate: string | null
  status: string
  grade: string | null
  storageLocation: string | null
}

export interface CreatePlanBody {
  rawMaterialId: string
  supplierId: string
  plannedDate: string
  plannedQty: number
  memo?: string
}
