import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(utc)
dayjs.extend(timezone)

const TZ = 'Asia/Seoul'

/** ISO UTC → 한국 시간 표시 */
export function formatKST(iso: string, format = 'YYYY-MM-DD HH:mm'): string {
  return dayjs(iso).tz(TZ).format(format)
}

/** 현재 한국 시간 */
export function nowKST(): dayjs.Dayjs {
  return dayjs().tz(TZ)
}

/** 오늘 날짜 문자열 */
export function todayStr(): string {
  return nowKST().format('YYYY-MM-DD')
}
