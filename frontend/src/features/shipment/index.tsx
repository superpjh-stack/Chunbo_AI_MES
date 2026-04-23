import { useState } from 'react'
import {
  Tabs, Table, Tag, Button, Modal, Form, Input, DatePicker,
  Space, Typography, Descriptions, message,
} from 'antd'
import { PlusOutlined, SendOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useShipmentPlans, useShipmentHistory, useCreateShipmentPlan, useExecuteShipment } from './api'
import type { ShipmentPlan, ShipmentHistory, ShipmentItem } from './types'

const { Title } = Typography

const { Text } = Typography

const STATUS_MAP: Record<string, { color: string; text: string }> = {
  PLANNED:   { color: 'blue',    text: '계획' },
  PREPARING: { color: 'orange',  text: '출하 준비' },
  SHIPPED:   { color: 'green',   text: '출하 완료' },
  DELIVERED: { color: 'cyan',    text: '배송 완료' },
  CANCELLED: { color: 'default', text: '취소' },
}

function ItemsCell({ items }: { items: ShipmentItem[] | null }) {
  if (!items?.length) return <Text type="secondary" style={{ fontSize: 12 }}>-</Text>
  return (
    <Space orientation="vertical" size={2}>
      {items.map((it) => (
        <span key={it.lotNo} style={{ fontSize: 12 }}>
          {it.lotNo} / {(it.qty ?? 0).toLocaleString()}kg
        </span>
      ))}
    </Space>
  )
}

function PlanTab() {
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [executeTarget, setExecuteTarget] = useState<ShipmentPlan | null>(null)
  const [createForm] = Form.useForm()
  const [execForm] = Form.useForm()
  const { data, isLoading } = useShipmentPlans({ page, limit: 20 })
  const createPlan = useCreateShipmentPlan()
  const execute = useExecuteShipment()

  const columns: ColumnsType<ShipmentPlan> = [
    { title: '출하 예정일', dataIndex: 'plannedDate', key: 'plannedDate', width: 120 },
    { title: '거래처', dataIndex: 'customerName', key: 'customerName' },
    {
      title: '품목', dataIndex: 'items', key: 'items',
      render: (items: ShipmentItem[]) => <ItemsCell items={items} />,
    },
    { title: '총 수량(kg)', dataIndex: 'totalQty', key: 'totalQty', align: 'right',
      render: (v: number) => v.toLocaleString() },
    {
      title: '상태', dataIndex: 'status', key: 'status', width: 100,
      render: (s: string) => {
        const { color, text } = STATUS_MAP[s] ?? { color: 'default', text: s }
        return <Tag color={color}>{text}</Tag>
      },
    },
    {
      title: '액션', key: 'action', width: 100,
      render: (_, row) =>
        row.status === 'READY' ? (
          <Button
            size="small"
            type="primary"
            icon={<SendOutlined />}
            onClick={() => setExecuteTarget(row)}
          >
            출하 처리
          </Button>
        ) : null,
    },
  ]

  const handleCreate = async (values: { customerId: string; plannedDate: dayjs.Dayjs; lotNo: string; qty: number; memo?: string }) => {
    await createPlan.mutateAsync(
      {
        customerId: values.customerId,
        plannedDate: values.plannedDate.format('YYYY-MM-DD'),
        items: [{ lotNo: values.lotNo, qty: values.qty }],
        memo: values.memo,
      },
      {
        onSuccess: () => { message.success('출하 계획이 등록되었습니다.'); setCreateOpen(false); createForm.resetFields() },
        onError: () => message.error('등록 중 오류가 발생했습니다.'),
      }
    )
  }

  const handleExecute = async (values: { actualShipDate: dayjs.Dayjs }) => {
    if (!executeTarget) return
    await execute.mutateAsync(
      {
        planId: executeTarget.id,
        actualShipDate: values.actualShipDate.format('YYYY-MM-DD HH:mm:ss'),
        items: (executeTarget.items ?? []).map((it) => ({ lotNo: it.lotNo, qty: it.qty })),
      },
      {
        onSuccess: () => { message.success('출하 처리가 완료되었습니다.'); setExecuteTarget(null); execForm.resetFields() },
        onError: () => message.error('처리 중 오류가 발생했습니다.'),
      }
    )
  }

  return (
    <>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          출하 계획 등록
        </Button>
      </div>

      <Table<ShipmentPlan>
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isLoading}
        pagination={{ current: page, pageSize: 20, total: data?.pagination?.total ?? 0, onChange: setPage, showTotal: (t) => `총 ${t}건` }}
        size="middle"
      />

      {/* 출하 계획 등록 모달 */}
      <Modal title="출하 계획 등록" open={createOpen} onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()} okText="등록" cancelText="취소" confirmLoading={createPlan.isPending}>
        <Form form={createForm} layout="vertical" onFinish={handleCreate} style={{ marginTop: 16 }}>
          <Form.Item label="거래처 ID" name="customerId" rules={[{ required: true }]}>
            <Input placeholder="예: cust_001" />
          </Form.Item>
          <Form.Item label="출하 예정일" name="plannedDate" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="LOT 번호" name="lotNo" rules={[{ required: true }]}>
            <Input placeholder="예: CB-20260420-GUL-001" />
          </Form.Item>
          <Form.Item label="수량(kg)" name="qty" rules={[{ required: true }]}>
            <Input type="number" min={0.1} />
          </Form.Item>
          <Form.Item label="메모" name="memo">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 출하 처리 확인 모달 */}
      <Modal
        title="출하 처리"
        open={!!executeTarget}
        onCancel={() => setExecuteTarget(null)}
        onOk={() => execForm.submit()}
        okText="출하 확정"
        cancelText="취소"
        confirmLoading={execute.isPending}
      >
        {executeTarget && (
          <>
            <Descriptions column={1} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="거래처">{executeTarget.customerName}</Descriptions.Item>
              <Descriptions.Item label="품목 수">{executeTarget.totalItems ?? 0}건</Descriptions.Item>
              <Descriptions.Item label="총 수량">{(executeTarget.totalQty ?? 0).toLocaleString()}kg</Descriptions.Item>
            </Descriptions>
            <Form form={execForm} layout="vertical" onFinish={handleExecute}>
              <Form.Item label="실제 출하 일시" name="actualShipDate" rules={[{ required: true }]}>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>
    </>
  )
}

function HistoryTab() {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useShipmentHistory({ page, limit: 20 })

  const columns: ColumnsType<ShipmentHistory> = [
    { title: '출하 일자', dataIndex: 'actualShipDate', key: 'actualShipDate', width: 120,
      render: (v: string) => v ? dayjs(v).format('YYYY-MM-DD') : '-' },
    { title: '거래처', dataIndex: 'customerName', key: 'customerName' },
    { title: '출하 번호', dataIndex: 'shipmentNo', key: 'shipmentNo', width: 160 },
    { title: '채널', dataIndex: 'channel', key: 'channel', width: 80,
      render: (v: string | null) => v ?? '-' },
    { title: '운송장', dataIndex: 'waybillNo', key: 'waybillNo',
      render: (v: string | null) => v ?? '-' },
    { title: '상태', dataIndex: 'status', key: 'status', width: 100,
      render: (s: string) => {
        const { color, text } = STATUS_MAP[s] ?? { color: 'default', text: s }
        return <Tag color={color}>{text}</Tag>
      },
    },
  ]

  return (
    <Table<ShipmentHistory>
      rowKey="id"
      columns={columns}
      dataSource={data?.data ?? []}
      loading={isLoading}
      pagination={{ current: page, pageSize: 20, total: data?.pagination?.total ?? 0, onChange: setPage, showTotal: (t) => `총 ${t}건` }}
      size="middle"
    />
  )
}

export default function ShipmentPage() {
  return (
    <Space orientation="vertical" style={{ width: '100%' }} size="middle">
      <Title level={4} style={{ margin: 0 }}>출하 관리</Title>
      <Tabs
        items={[
          { key: 'plans',   label: '출하 계획', children: <PlanTab /> },
          { key: 'history', label: '출하 이력', children: <HistoryTab /> },
        ]}
      />
    </Space>
  )
}
