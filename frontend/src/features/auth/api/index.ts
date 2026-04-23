import { apiClient } from '../../../shared/api/client'

export interface LoginRequest {
  username?: string
  email?: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  user: {
    userId: number
    email: string
    name: string
    role: string
  }
}

export async function loginApi(payload: LoginRequest): Promise<LoginResponse> {
  const { data } = await apiClient.post<{ data: LoginResponse }>('/auth/login', payload)
  return data.data
}
