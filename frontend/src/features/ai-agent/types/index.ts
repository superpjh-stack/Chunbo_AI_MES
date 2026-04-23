export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

export interface ChatSession {
  sessionId: string
  messages: ChatMessage[]
}

export interface SaltingRecommendation {
  recommendation: {
    saltConcentration: { value: number; unit: string; confidence: number }
    temperature:       { value: number; unit: string; confidence: number }
    duration:          { value: number; unit: string; confidence: number }
  }
  basis: string
  similarCases: unknown[]
  warnings: string[]
  generatedAt: string
}

export interface SaltingHistoryItem {
  id: string
  rawMaterialName: string | null
  qty: number
  unit: string
  freshness: number | null
  initialTemp: number | null
  saltConc: number
  temp: number
  duration: number
  confidence: number
  basis: string
  createdAt: string
}

export interface RawMaterialOption {
  id: string
  name: string
  code: string
  category: string
}
