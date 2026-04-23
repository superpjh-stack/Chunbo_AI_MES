import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '../../../shared/api/client'
import type { ApiResponse } from '../../../shared/types/common'
import type { IncomingPlan, IncomingLot, CreatePlanBody } from '../types'

const KEYS = {
  plans: ['incoming', 'plans'] as const,
  lots: ['incoming', 'lots'] as const,
}

export function useIncomingPlans(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...KEYS.plans, params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<IncomingPlan[]>>('/incoming/plans', { params })
      return data
    },
  })
}

export function useIncomingLots(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...KEYS.lots, params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<IncomingLot[]>>('/incoming/lots', { params })
      return data
    },
  })
}

export function useCreatePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreatePlanBody) => {
      const { data } = await apiClient.post<ApiResponse<IncomingPlan>>('/incoming/plans', body)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.plans }),
  })
}

export function useStartPlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (planId: string) => {
      const { data } = await apiClient.post(`/incoming/plans/${planId}/start`)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.plans }),
  })
}
