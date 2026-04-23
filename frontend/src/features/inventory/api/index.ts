import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '../../../shared/api/client'
import type { ApiResponse } from '../../../shared/types/common'
import type {
  RawMaterialStock, FinishedGoodStock, FinishedGoodLot,
  InventorySummary, InventoryTransaction, TransactionType,
} from '../types'

const KEYS = {
  rawMaterials: ['inventory', 'raw-materials'] as const,
  finishedGoods: ['inventory', 'finished-goods'] as const,
  summary:       ['inventory', 'summary'] as const,
  transactions:  ['inventory', 'transactions'] as const,
}

export function useInventorySummary() {
  return useQuery({
    queryKey: KEYS.summary,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<InventorySummary>>('/inventory/summary')
      return data.data
    },
  })
}

export function useRawMaterials() {
  return useQuery({
    queryKey: KEYS.rawMaterials,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<RawMaterialStock[]>>('/inventory/raw-materials')
      return data.data
    },
  })
}

export function useFinishedGoods() {
  return useQuery({
    queryKey: KEYS.finishedGoods,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<FinishedGoodStock[]>>('/inventory/finished-goods')
      // 제품별 lots를 펼쳐서 lot 단위 행으로 반환
      return (data.data ?? []).flatMap((p) =>
        (p.lots ?? []).map((l: FinishedGoodLot) => ({ ...l, productName: p.productName, unit: p.unit }))
      )
    },
  })
}

export function useTransactions(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...KEYS.transactions, params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<InventoryTransaction[]>>('/inventory/transactions', { params })
      return data
    },
  })
}

export function useCreateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { type: TransactionType; lotNo: string; qty: number; reason: string }) => {
      const { data } = await apiClient.post('/inventory/transactions', body)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.rawMaterials })
      qc.invalidateQueries({ queryKey: KEYS.finishedGoods })
      qc.invalidateQueries({ queryKey: KEYS.transactions })
      qc.invalidateQueries({ queryKey: KEYS.summary })
    },
  })
}
