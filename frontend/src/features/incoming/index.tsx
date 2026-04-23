import { useState } from 'react'
import {
  Tabs, Table, Tag, Button, Modal, Form, Input,
  DatePicker, InputNumber, Space, Typography, message,
} from 'antd'
import { PlusOutlined, EyeOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useIncomingPlans, useIncomingLots, useCreatePlan, useStartPlan } from './api'
import type { IncomingPlan, IncomingLot, CreatePlanBody } from './types'

const { Title } = Typography

const PLAN_STATUS_MAP: Record<string, { color: string; text: string }> = {
  PLANNED:     { color: 'blue',    text: '계획' },
  IN_PROGRESS: { color: 'orange',  text: '진행중' },
  COMPLETED:   { color: 'green',   text: '완료' },
  CANCELLED:   { color: 'default', text: '취소' },
}

const RESULT_MAP: Record<string, { color: string; text: string }> = {
  PASS:        { color: 'green',  text: '합격' },
  FAIL:        { color: 'red',    text: '불합격' },
  CONDITIONAL: { color: 'orange', text: '조건부 합격' },
}

function PlanTab() {
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()
  const { data, isLoading } = useIncomingPlans({ page, limit: 20 })
  const createPlan = useCreatePlan()
  const startPlan = useStartPlan()

  const columns: ColumnsType<IncomingPlan> = [
    { title: '입고 예정일', dataIndex: 'plannedDate', key: 'plannedDate', width: 120 },
    { title: '원자재', dataIndex: 'rawMaterialName', key: 'rawMaterialName' },
    { title: '공급처', dataIndex: 'supplierName', key: 'supplierName' },
    { title: '예정 수량(kg)', dataIndex: 'plannedQty', key: 'plannedQty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    { title: '실수량(kg)', dataIndex: 'actualQty', key: 'actualQty', align: 'right',
      render: (v?: number) => v != null ? Number(v).toLocaleString() : '-' },
    {
      title: '상태', dataIndex: 'status', key: 'status', width: 100,
      render: (s: string) => {
        const { color, text } = PLAN_STATUS_MAP[s] ?? { color: 'default', text: s }
        return <Tag color={color}>{text}</Tag>
      },
    },
    {
      title: '액션', key: 'action', width: 100,
      render: (_, row) =>
        row.status === 'PLANNED' ? (
          <Button
            size="small"
            type="primary"
            loading={startPlan.isPending}
            onClick={() => startPlan.mutate(row.id, {
              onSuccess: () => message.success('검수를 시작했습니다.'),
              onError: () => message.error('처리 중 오류가 발생했습니다.'),
            })}
          >
            검수 시작
          </Button>
        ) : null,
    },
  ]

  const handleCreate = async (values: CreatePlanBody & { plannedDate: dayjs.Dayjs }) => {
    await createPlan.mutateAsync(
      { ...values, plannedDate: values.plannedDate.format('YYYY-MM-DD') },
      {
        onSuccess: () => { message.success('입고 계획이 등록되었습니다.'); setOpen(false); form.resetFields() },
        onError: () => message.error('등록 중 오류가 발생했습니다.'),
      }
    )
  }

  return (
    <>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          입고 계획 등록
        </Button>
      </div>

      <Table<IncomingPlan>
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isLoading}
        pagination={{
          current: page,
          pageSize: 20,
          total: data?.pagination?.total ?? 0,
          onChange: setPage,
          showTotal: (t) => `총 ${t}건`,
        }}
        size="middle"
      />

      <Modal
        title="입고 계획 등록"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        okText="등록"
        cancelText="취소"
        confirmLoading={createPlan.isPending}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} style={{ marginTop: 16 }}>
          <Form.Item label="원자재 ID" name="rawMaterialId" rules={[{ required: true, message: '원자재 ID를 입력하세요.' }]}>
            <Input placeholder="예: raw_001" />
          </Form.Item>
          <Form.Item label="공급처 ID" name="supplierId" rules={[{ required: true, message: '공급처 ID를 입력하세요.' }]}>
            <Input placeholder="예: sup_001" />
          </Form.Item>
          <Form.Item label="입고 예정일" name="plannedDate" rules={[{ required: true, message: '예정일을 선택하세요.' }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="예정 수량(kg)" name="plannedQty" rules={[{ required: true, message: '수량을 입력하세요.' }]}>
            <InputNumber min={0.1} step={0.1} style={{ width: '100%' }} addonAfter="kg" />
          </Form.Item>
          <Form.Item label="메모" name="memo">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

function LotTab() {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useIncomingLots({ page, limit: 20 })

  const columns: ColumnsType<IncomingLot> = [
    { title: 'LOT 번호', dataIndex: 'lotNo', key: 'lotNo', width: 180 },
    { title: '원자재', dataIndex: 'rawMaterialName', key: 'rawMaterialName' },
    { title: '공급처', dataIndex: 'supplierName', key: 'supplierName' },
    { title: '입고량(kg)', dataIndex: 'qty', key: 'qty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    { title: '잔여량(kg)', dataIndex: 'remainQty', key: 'remainQty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString() },
    { title: '상태', dataIndex: 'status', key: 'status', width: 110,
      render: (s: string) => <Tag>{s}</Tag> },
    { title: '입고 일자', dataIndex: 'receivedDate', key: 'receivedDate', width: 130,
      render: (v: string) => v ? dayjs(v).format('YYYY-MM-DD') : '-' },
    {
      title: '추적', key: 'trace', width: 70,
      render: (_, row) => (
        <Button size="small" icon={<EyeOutlined />} href={`/incoming/lots/${row.lotNo}/trace`}>
          추적
        </Button>
      ),
    },
  ]

  return (
    <Table<IncomingLot>
      rowKey="lotNo"
      columns={columns}
      dataSource={data?.data ?? []}
      loading={isLoading}
      pagination={{
        current: page,
        pageSize: 20,
        total: data?.pagination?.total ?? 0,
        onChange: setPage,
        showTotal: (t) => `총 ${t}건`,
      }}
      size="middle"
    />
  )
}

export default function IncomingPage() {
  return (
    <Space orientation="vertical" style={{ width: '100%' }} size="middle">
      <Title level={4} style={{ margin: 0 }}>입고 관리</Title>
      <Tabs
        items={[
          { key: 'plans', label: '입고 계획', children: <PlanTab /> },
          { key: 'lots',  label: 'LOT 목록',  children: <LotTab /> },
        ]}
      />
    </Space>
  )
}
