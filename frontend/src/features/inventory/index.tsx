import { useState } from 'react'
import {
  Tabs, Table, Tag, Button, Modal, Form, Input, InputNumber,
  Select, Space, Typography, Row, Col, Card, Statistic, Progress, message,
} from 'antd'
import { PlusOutlined, WarningOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import {
  useInventorySummary, useRawMaterials, useFinishedGoods,
  useTransactions, useCreateTransaction,
} from './api'
import type { RawMaterialStock, FinishedGoodStock, InventoryTransaction, TransactionType } from './types'

const { Title, Text } = Typography

const TX_TYPE_MAP: Record<string, string> = {
  TRANSFER:   '이동',
  ADJUST_IN:  '입고 조정',
  ADJUST_OUT: '출고 조정',
  WRITE_OFF:  '폐기',
}

function SummaryCards() {
  const { data } = useInventorySummary()
  return (
    <Row gutter={16} style={{ marginBottom: 16 }}>
      <Col span={6}>
        <Card size="small">
          <Statistic title="원자재 품목 수" value={data?.rawMaterials?.totalItems ?? 0} suffix="종" />
        </Card>
      </Col>
      <Col span={6}>
        <Card size="small">
          <Statistic title="완제품 LOT 수" value={data?.finishedGoods?.totalItems ?? 0} suffix="건" />
        </Card>
      </Col>
      <Col span={6}>
        <Card size="small">
          <Statistic
            title="재고 부족 품목"
            value={data?.rawMaterials?.belowSafetyCount ?? 0}
            suffix="종"
            valueStyle={data?.rawMaterials?.belowSafetyCount ? { color: '#ff4d4f' } : undefined}
            prefix={data?.rawMaterials?.belowSafetyCount ? <WarningOutlined /> : undefined}
          />
        </Card>
      </Col>
      <Col span={6}>
        <Card size="small">
          <Statistic title="원자재 총량" value={data?.rawMaterials?.totalWeight ?? 0} suffix="kg"
            formatter={(v) => Number(v).toLocaleString()} />
        </Card>
      </Col>
    </Row>
  )
}

function RawMaterialTab() {
  const { data, isLoading } = useRawMaterials()

  const columns: ColumnsType<RawMaterialStock> = [
    { title: '원자재명', dataIndex: 'rawMaterialName', key: 'rawMaterialName' },
    { title: '단위', dataIndex: 'unit', key: 'unit', width: 60 },
    {
      title: '현재 재고', dataIndex: 'totalQty', key: 'totalQty', align: 'right',
      render: (v: number, row) => (
        <Space>
          <span>{(v ?? 0).toLocaleString()}</span>
          {row.isBelowSafety && <Tag color="red">부족</Tag>}
        </Space>
      ),
    },
    { title: '안전 재고', dataIndex: 'safetyStock', key: 'safetyStock', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    {
      title: '재고율', key: 'rate',
      render: (_, row) => {
        const pct = row.safetyStock > 0
          ? Math.min(100, Math.round((row.totalQty / (row.safetyStock * 2)) * 100))
          : 100
        return <Progress percent={pct} size="small" status={row.isBelowSafety ? 'exception' : 'normal'} />
      },
    },
    { title: 'LOT 수', key: 'lotCount', align: 'right',
      render: (_, row) => row.lots?.length ?? 0 },
  ]

  return (
    <Table<RawMaterialStock>
      rowKey="rawMaterialId"
      columns={columns}
      dataSource={data ?? []}
      loading={isLoading}
      pagination={false}
      size="middle"
    />
  )
}

function FinishedGoodTab() {
  const { data, isLoading } = useFinishedGoods()

  const columns = [
    { title: 'LOT 번호', dataIndex: 'lotNo', key: 'lotNo', width: 180 },
    { title: '제품명', dataIndex: 'productName', key: 'productName' },
    { title: '수량', dataIndex: 'qty', key: 'qty', align: 'right' as const,
      render: (v: number, row: { unit?: string }) => `${(v ?? 0).toLocaleString()} ${row.unit ?? ''}` },
    { title: '유통기한', dataIndex: 'expDate', key: 'expDate',
      render: (v: string | null) => {
        if (!v) return '-'
        const diff = dayjs(v).diff(dayjs(), 'day')
        return <Text style={diff <= 7 ? { color: '#ff4d4f' } : undefined}>{v}</Text>
      },
    },
    { title: '위치', dataIndex: 'location', key: 'location' },
    { title: '상태', dataIndex: 'status', key: 'status',
      render: (v: string) => <Tag color={v === 'FINISHED' ? 'green' : 'orange'}>{v ?? '-'}</Tag> },
  ]

  return (
    <Table
      rowKey="lotNo"
      columns={columns}
      dataSource={data ?? []}
      loading={isLoading}
      pagination={{ pageSize: 20, showTotal: (t) => `총 ${t}건` }}
      size="middle"
    />
  )
}

function TransactionTab() {
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()
  const { data, isLoading } = useTransactions({ page, limit: 20 })
  const createTx = useCreateTransaction()

  const columns: ColumnsType<InventoryTransaction> = [
    { title: '유형', dataIndex: 'type', key: 'type', width: 100,
      render: (v: string) => <Tag>{TX_TYPE_MAP[v] ?? v}</Tag> },
    { title: 'LOT 번호', dataIndex: 'lotNo', key: 'lotNo' },
    { title: '수량(kg)', dataIndex: 'qty', key: 'qty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    { title: '사유', dataIndex: 'reason', key: 'reason' },
    { title: '처리자', dataIndex: 'createdByName', key: 'createdByName', width: 90 },
    { title: '일시', dataIndex: 'createdAt', key: 'createdAt', width: 150,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm') },
  ]

  const handleSubmit = async (values: { type: TransactionType; lotNo: string; qty: number; reason: string }) => {
    createTx.mutate(values, {
      onSuccess: () => { message.success('재고 조정이 처리되었습니다.'); setOpen(false); form.resetFields() },
      onError: () => message.error('처리 중 오류가 발생했습니다.'),
    })
  }

  return (
    <>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          재고 조정
        </Button>
      </div>

      <Table<InventoryTransaction>
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isLoading}
        pagination={{ current: page, pageSize: 20, total: data?.pagination?.total ?? 0, onChange: setPage, showTotal: (t) => `총 ${t}건` }}
        size="middle"
      />

      <Modal title="재고 조정" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()}
        okText="처리" cancelText="취소" confirmLoading={createTx.isPending}>
        <Form form={form} layout="vertical" onFinish={handleSubmit} style={{ marginTop: 16 }}>
          <Form.Item label="유형" name="type" rules={[{ required: true }]}>
            <Select options={Object.entries(TX_TYPE_MAP).map(([v, l]) => ({ value: v, label: l }))} />
          </Form.Item>
          <Form.Item label="LOT 번호" name="lotNo" rules={[{ required: true }]}>
            <Input placeholder="예: CB-20260420-GUL-001" />
          </Form.Item>
          <Form.Item label="수량(kg)" name="qty" rules={[{ required: true }]}>
            <InputNumber min={0.1} step={0.1} style={{ width: '100%' }} addonAfter="kg" />
          </Form.Item>
          <Form.Item label="사유" name="reason" rules={[{ required: true }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

export default function InventoryPage() {
  return (
    <Space orientation="vertical" style={{ width: '100%' }} size="middle">
      <Title level={4} style={{ margin: 0 }}>재고 관리</Title>
      <SummaryCards />
      <Tabs
        items={[
          { key: 'raw',  label: '원자재 재고',  children: <RawMaterialTab /> },
          { key: 'fin',  label: '완제품 재고',  children: <FinishedGoodTab /> },
          { key: 'hist', label: '이동/조정 이력', children: <TransactionTab /> },
        ]}
      />
    </Space>
  )
}
