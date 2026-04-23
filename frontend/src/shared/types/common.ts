// API 공통 응답 타입
export interface ApiResponse<T> {
  success: boolean
  data: T
  pagination?: PageMeta
}

export interface PageMeta {
  page: number
  limit: number
  total: number
  hasNext: boolean
}

export interface ApiError {
  success: false
  error: {
    code: string
    message: string
    details?: unknown
  }
}

// LOT 상태
export type LotStatus =
  | 'RECEIVED'
  | 'THAWING'
  | 'SORTING'
  | 'SALTING'
  | 'WASHING'
  | 'DRYING'
  | 'METAL_CHECK'
  | 'PACKAGING'
  | 'FINISHED'
  | 'SHIPPED'
  | 'QUARANTINE'
  | 'REJECTED'

// 공통 마스터 타입
export interface SelectOption {
  value: string | number
  label: string
}

// 페이지네이션 파라미터
export interface PaginationParams {
  page?: number
  limit?: number
}
