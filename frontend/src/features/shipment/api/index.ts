import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '../../../shared/api/client'
import type { ApiResponse } from '../../../shared/types/common'
import type { ShipmentPlan, ShipmentHistory, CreateShipmentBody } from '../types'

const KEYS = {
  plans:     ['shipment', 'plans'] as const,
  history:   ['shipment', 'history'] as const,
  dashboard: ['shipment', 'dashboard'] as const,
}

export function useShipmentPlans(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...KEYS.plans, params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<ShipmentPlan[]>>('/shipment/plans', { params })
      return data
    },
  })
}

export function useShipmentHistory(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...KEYS.history, params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<ShipmentHistory[]>>('/shipment/history', { params })
      return data
    },
  })
}

export function useCreateShipmentPlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateShipmentBody) => {
      const { data } = await apiClient.post<ApiResponse<ShipmentPlan>>('/shipment/plans', body)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.plans }),
  })
}

export function useExecuteShipment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ planId, actualShipDate, items }: { planId: string; actualShipDate: string; items: { lotNo: string; qty: number }[] }) => {
      const { data } = await apiClient.post(`/shipment/plans/${planId}/execute`, { actualShipDate, items })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.plans })
      qc.invalidateQueries({ queryKey: KEYS.history })
    },
  })
}
