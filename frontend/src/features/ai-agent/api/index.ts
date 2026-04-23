import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '../../../shared/api/client'
import type { ApiResponse } from '../../../shared/types/common'
import type { ChatMessage, SaltingRecommendation, SaltingHistoryItem, RawMaterialOption } from '../types'

export function useChatHistory(sessionId: string) {
  return useQuery({
    queryKey: ['ai', 'chat', 'history', sessionId],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<ChatMessage[]>>('/ai/chat/history', { params: { sessionId } })
      return data.data
    },
    enabled: !!sessionId,
  })
}

export function useSendMessage() {
  return useMutation({
    mutationFn: async ({ message, sessionId }: { message: string; sessionId: string }) => {
      const { data } = await apiClient.post<ApiResponse<{ response: string; sessionId: string }>>('/ai/chat', { message, sessionId })
      return data.data
    },
  })
}

export interface SaltingRecommendInput {
  rawMaterialId: string
  qty: number
  freshness?: number
  season?: string
  initialTemp?: number
  humidity?: number
}

export function useSaltingRecommend() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: SaltingRecommendInput) => {
      const { data } = await apiClient.post<ApiResponse<SaltingRecommendation>>('/ai/salting/recommend', body)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai', 'salting', 'history'] }),
  })
}

export function useSaltingHistory() {
  return useQuery({
    queryKey: ['ai', 'salting', 'history'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<SaltingHistoryItem[]>>('/ai/salting/recommend/history', {
        params: { limit: 20 },
      })
      return data.data
    },
  })
}

export function useRawMaterialList() {
  return useQuery({
    queryKey: ['master', 'raw-materials-list'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<RawMaterialOption[]>>('/master/raw-materials', {
        params: { status: 'ACTIVE', limit: 100 },
      })
      return data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}
