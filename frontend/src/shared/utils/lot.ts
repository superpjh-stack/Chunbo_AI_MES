import dayjs from 'dayjs'

type ProductCode = 'GUL' | 'JOG' | 'ANG' | 'EEL' | 'GG' | 'MIX'

const PRODUCT_CODES: Record<string, ProductCode> = {
  굴비: 'GUL',
  조기: 'JOG',
  장어: 'ANG',
  민물장어: 'EEL',
  꽃게: 'GG',
  혼합: 'MIX',
}

/** LOT 번호 표시 형식: CB-20260420-GUL-001 */
export function formatLotNumber(lotNumber: string): string {
  return lotNumber
}

/** 제품명 → 제품 코드 */
export function getProductCode(productName: string): ProductCode {
  return PRODUCT_CODES[productName] ?? 'MIX'
}

/** LOT 번호에서 날짜 추출 */
export function extractLotDate(lotNumber: string): string {
  const parts = lotNumber.split('-')
  if (parts.length >= 2) {
    return dayjs(parts[1]).format('YYYY-MM-DD')
  }
  return '-'
}
