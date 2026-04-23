import { Row, Col, Card, Statistic, Table, Tag, Space, Typography } from 'antd'
import {
  ImportOutlined, DatabaseOutlined, ExportOutlined,
  WarningOutlined, CheckCircleOutlined, ArrowUpOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useInventorySummary } from '../inventory/api'
import { useIncomingLots } from '../incoming/api'
import { useShipmentPlans } from '../shipment/api'
import type { IncomingLot } from '../incoming/types'
import type { ShipmentPlan } from '../shipment/types'

const { Text } = Typography

const LOT_STATUS_COLOR: Record<string, string> = {
  RECEIVED:    'blue',
  THAWING:     'cyan',
  SORTING:     'geekblue',
  SALTING:     'purple',
  WASHING:     'gold',
  DRYING:      'orange',
  METAL_CHECK: 'volcano',
  PACKAGING:   'lime',
  FINISHED:    'green',
  SHIPPED:     'default',
  QUARANTINE:  'red',
  REJECTED:    'red',
}

const LOT_STATUS_TEXT: Record<string, string> = {
  RECEIVED:    '수매 완료',
  THAWING:     '해동 중',
  SORTING:     '선별 중',
  SALTING:     '염장 중',
  WASHING:     '세척 중',
  DRYING:      '건조 중',
  METAL_CHECK: '금속 검출',
  PACKAGING:   '포장 중',
  FINISHED:    '완성',
  SHIPPED:     '출하',
  QUARANTINE:  '격리',
  REJECTED:    '폐기',
}

interface StatCardProps {
  title: string
  value: number | string
  suffix?: string
  prefix?: React.ReactNode
  accent: string
  formatter?: (v: number | string) => string
}

function StatCard({ title, value, suffix, prefix, accent, formatter }: StatCardProps) {
  return (
    <Card
      style={{
        borderRadius: 12,
        border: '1px solid #E8EAED',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        overflow: 'hidden',
        position: 'relative',
      }}
      bodyStyle={{ padding: '20px 24px' }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 4,
          height: '100%',
          background: accent,
          borderRadius: '12px 0 0 12px',
        }}
      />
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 8, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {title}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
            <span style={{ fontSize: 26, fontWeight: 700, color: '#111827', lineHeight: 1 }}>
              {formatter ? formatter(value) : Number(value).toLocaleString()}
            </span>
            {suffix && (
              <span style={{ fontSize: 13, color: '#6B7280', fontWeight: 400 }}>{suffix}</span>
            )}
          </div>
        </div>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: `${accent}18`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: accent,
            fontSize: 18,
          }}
        >
          {prefix}
        </div>
      </div>
    </Card>
  )
}

function SummaryRow() {
  const { data: inv } = useInventorySummary()
  const { data: lots } = useIncomingLots({ page: 1, limit: 1 })
  const { data: ships } = useShipmentPlans({ page: 1, limit: 1 })

  const belowSafety = inv?.rawMaterials?.belowSafetyCount ?? 0

  return (
    <Row gutter={16}>
      <Col span={6}>
        <StatCard
          title="총 입고 LOT"
          value={lots?.pagination?.total ?? 0}
          suffix="건"
          prefix={<ImportOutlined />}
          accent="#3B5BDB"
        />
      </Col>
      <Col span={6}>
        <StatCard
          title="원자재 총량"
          value={inv?.rawMaterials?.totalWeight ?? 0}
          suffix="kg"
          prefix={<DatabaseOutlined />}
          accent="#16A34A"
          formatter={(v) => Number(v).toLocaleString()}
        />
      </Col>
      <Col span={6}>
        <StatCard
          title="출하 예정 (금주)"
          value={ships?.pagination?.total ?? 0}
          suffix="건"
          prefix={<ArrowUpOutlined />}
          accent="#D97706"
        />
      </Col>
      <Col span={6}>
        <StatCard
          title="재고 부족 품목"
          value={belowSafety}
          suffix="종"
          prefix={belowSafety > 0 ? <WarningOutlined /> : <CheckCircleOutlined />}
          accent={belowSafety > 0 ? '#EF4444' : '#16A34A'}
        />
      </Col>
    </Row>
  )
}

function RecentLotsTable() {
  const { data, isLoading } = useIncomingLots({ page: 1, limit: 10 })

  const columns: ColumnsType<IncomingLot> = [
    { title: 'LOT 번호', dataIndex: 'lotNo', key: 'lotNo',
      render: (v: string) => <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#374151' }}>{v}</span> },
    { title: '원자재', dataIndex: 'rawMaterialName', key: 'rawMaterialName' },
    { title: '입고량(kg)', dataIndex: 'qty', key: 'qty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    {
      title: '공정 상태', dataIndex: 'status', key: 'status',
      render: (v: string) => (
        <Tag color={LOT_STATUS_COLOR[v] ?? 'default'} style={{ borderRadius: 9999 }}>
          {LOT_STATUS_TEXT[v] ?? v}
        </Tag>
      ),
    },
    { title: '입고 일자', dataIndex: 'receivedDate', key: 'receivedDate',
      render: (v: string) => v ? <Text style={{ fontSize: 12, color: '#6B7280' }}>{v}</Text> : '-' },
  ]

  return (
    <Card
      title="최근 LOT 현황"
      style={{ borderRadius: 12, border: '1px solid #E8EAED', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
    >
      <Table<IncomingLot>
        rowKey="lotNo"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isLoading}
        pagination={false}
        size="small"
      />
    </Card>
  )
}

function UpcomingShipmentsTable() {
  const { data, isLoading } = useShipmentPlans({ page: 1, limit: 5 })

  const upcoming = data?.data?.filter(
    (s: ShipmentPlan) => s.status !== 'SHIPPED' && s.status !== 'CANCELLED'
  ) ?? []

  const columns: ColumnsType<ShipmentPlan> = [
    { title: '출하 예정일', dataIndex: 'plannedDate', key: 'plannedDate', width: 110,
      render: (v: string) => <Text style={{ fontSize: 12, color: '#6B7280' }}>{v}</Text> },
    { title: '거래처', dataIndex: 'customerName', key: 'customerName' },
    { title: '수량(kg)', dataIndex: 'totalQty', key: 'totalQty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    {
      title: 'D-Day', key: 'dday', width: 70,
      render: (_, row) => {
        const diff = dayjs(row.plannedDate).diff(dayjs(), 'day')
        if (diff < 0) return <Tag color="red" style={{ borderRadius: 9999 }}>D+{Math.abs(diff)}</Tag>
        if (diff === 0) return <Tag color="orange" style={{ borderRadius: 9999 }}>오늘</Tag>
        return <Tag style={{ borderRadius: 9999, background: '#EEF2FF', border: 'none', color: '#3B5BDB' }}>D-{diff}</Tag>
      },
    },
  ]

  return (
    <Card
      title="출하 예정"
      style={{ borderRadius: 12, border: '1px solid #E8EAED', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
    >
      <Table<ShipmentPlan>
        rowKey="id"
        columns={columns}
        dataSource={upcoming}
        loading={isLoading}
        pagination={false}
        size="small"
      />
    </Card>
  )
}

export default function DashboardPage() {
  return (
    <Space orientation="vertical" style={{ width: '100%' }} size={16}>
      <SummaryRow />
      <Row gutter={16}>
        <Col span={14}>
          <RecentLotsTable />
        </Col>
        <Col span={10}>
          <UpcomingShipmentsTable />
        </Col>
      </Row>
    </Space>
  )
}
