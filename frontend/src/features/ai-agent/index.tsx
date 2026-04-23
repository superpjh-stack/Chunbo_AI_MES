import { useState, useRef, useEffect } from 'react'
import {
  Tabs, Input, Button, Card, Space, Typography, Avatar,
  Form, InputNumber, Select, Table, Tag, Spin,
  Row, Col, Progress, Alert, Tooltip,
} from 'antd'
import {
  SendOutlined, RobotOutlined, UserOutlined, ExperimentOutlined,
  ThunderboltOutlined, InfoCircleOutlined, CheckCircleOutlined,
  WarningOutlined, ClockCircleOutlined, HeatMapOutlined, DashboardOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import {
  useSendMessage, useSaltingRecommend, useSaltingHistory, useRawMaterialList,
  type SaltingRecommendInput,
} from './api'
import type { ChatMessage, SaltingRecommendation, SaltingHistoryItem } from './types'

const uuidv4 = () => crypto.randomUUID()

const { Title, Text, Paragraph } = Typography

// ── AI 채팅 ───────────────────────────────────────────────────────────────────

function ChatTab() {
  const [sessionId] = useState<string>(() => uuidv4())
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      content: '안녕하세요! 천보수산 AI MES 어시스턴트입니다. 입고, 재고, 출하 관련 질문이나 염장 최적화 문의를 도와드리겠습니다.',
      timestamp: new Date().toISOString(),
    },
  ])
  const [inputText, setInputText] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const sendMessage = useSendMessage()

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    const text = inputText.trim()
    if (!text) return
    const userMsg: ChatMessage = { id: uuidv4(), role: 'user', content: text, timestamp: new Date().toISOString() }
    setMessages((prev) => [...prev, userMsg])
    setInputText('')
    sendMessage.mutate(
      { message: text, sessionId },
      {
        onSuccess: (res) => {
          setMessages((prev) => [...prev, { id: uuidv4(), role: 'assistant', content: res?.response ?? '', timestamp: new Date().toISOString() }])
        },
        onError: () => {
          setMessages((prev) => [...prev, { id: uuidv4(), role: 'assistant', content: '죄송합니다. 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.', timestamp: new Date().toISOString() }])
        },
      }
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 260px)' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0', marginBottom: 12 }}>
        <Space orientation="vertical" style={{ width: '100%' }} size={12}>
          {messages.map((msg) => (
            <div key={msg.id} style={{ display: 'flex', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row', alignItems: 'flex-start', gap: 8 }}>
              <Avatar
                icon={msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
                style={{ background: msg.role === 'user' ? '#3B5BDB' : '#EEF2FF', color: msg.role === 'user' ? '#fff' : '#3B5BDB', flexShrink: 0 }}
              />
              <div style={{ maxWidth: '70%' }}>
                <Card
                  size="small"
                  style={{ background: msg.role === 'user' ? '#3B5BDB' : '#F9FAFB', borderRadius: msg.role === 'user' ? '12px 2px 12px 12px' : '2px 12px 12px 12px', border: msg.role === 'user' ? 'none' : '1px solid #E8EAED' }}
                  bodyStyle={{ padding: '8px 12px' }}
                >
                  <Paragraph style={{ margin: 0, color: msg.role === 'user' ? '#fff' : '#374151', whiteSpace: 'pre-wrap' }}>
                    {msg.content}
                  </Paragraph>
                </Card>
                <Text type="secondary" style={{ fontSize: 11, marginTop: 2, display: 'block', textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                  {dayjs(msg.timestamp).format('HH:mm')}
                </Text>
              </div>
            </div>
          ))}
          {sendMessage.isPending && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar icon={<RobotOutlined />} style={{ background: '#EEF2FF', color: '#3B5BDB' }} />
              <Card size="small" style={{ background: '#F9FAFB', border: '1px solid #E8EAED', borderRadius: '2px 12px 12px 12px' }} bodyStyle={{ padding: '8px 16px' }}>
                <Spin size="small" />
              </Card>
            </div>
          )}
          <div ref={bottomRef} />
        </Space>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Input
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); handleSend() } }}
          placeholder="질문을 입력하세요... (Shift+Enter: 줄바꿈)"
          disabled={sendMessage.isPending}
          size="large"
        />
        <Button type="primary" icon={<SendOutlined />} size="large" onClick={handleSend} loading={sendMessage.isPending} disabled={!inputText.trim()}>
          전송
        </Button>
      </div>
    </div>
  )
}

// ── 추천 결과 카드 ─────────────────────────────────────────────────────────────

interface MetricCardProps {
  icon: React.ReactNode
  label: string
  value: number
  unit: string
  confidence: number
  accentColor: string
}

function MetricCard({ icon, label, value, unit, confidence, accentColor }: MetricCardProps) {
  const confPct = Math.round(confidence * 100)
  const confColor = confPct >= 80 ? '#16A34A' : confPct >= 60 ? '#D97706' : '#EF4444'

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid #E8EAED',
        borderRadius: 12,
        padding: '20px 24px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ position: 'absolute', top: 0, left: 0, width: 4, height: '100%', background: accentColor, borderRadius: '12px 0 0 12px' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ color: accentColor, fontSize: 18 }}>{icon}</div>
        <Text style={{ fontSize: 12, color: '#6B7280', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {label}
        </Text>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 14 }}>
        <span style={{ fontSize: 32, fontWeight: 700, color: '#111827', lineHeight: 1 }}>{value}</span>
        <span style={{ fontSize: 14, color: '#6B7280' }}>{unit}</span>
      </div>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={{ fontSize: 11, color: '#9CA3AF' }}>AI 신뢰도</Text>
          <Text style={{ fontSize: 12, fontWeight: 600, color: confColor }}>{confPct}%</Text>
        </div>
        <Progress
          percent={confPct}
          size="small"
          showInfo={false}
          strokeColor={confColor}
          trailColor="#F3F4F6"
        />
      </div>
    </div>
  )
}

function RecommendationResult({ result, materialName }: { result: SaltingRecommendation; materialName?: string }) {
  const { recommendation, basis, warnings } = result
  const overallConf = Math.round(
    ((recommendation.saltConcentration.confidence + recommendation.temperature.confidence + recommendation.duration.confidence) / 3) * 100
  )

  return (
    <Card
      style={{ borderRadius: 12, border: '1px solid #E8EAED', background: '#FAFFFE' }}
      bodyStyle={{ padding: 24 }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: 'linear-gradient(135deg, #3B5BDB, #6B8EF0)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ThunderboltOutlined style={{ color: '#fff', fontSize: 16 }} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>AI 염장 최적화 추천 결과</div>
            {materialName && <div style={{ fontSize: 12, color: '#6B7280' }}>{materialName}</div>}
          </div>
        </div>
        <Tag
          style={{
            borderRadius: 9999,
            background: overallConf >= 80 ? '#DCFCE7' : '#FEF3C7',
            color: overallConf >= 80 ? '#16A34A' : '#D97706',
            border: 'none',
            fontWeight: 600,
            fontSize: 13,
            padding: '4px 12px',
          }}
        >
          {overallConf >= 80 ? <CheckCircleOutlined /> : <WarningOutlined />}
          {' '}종합 신뢰도 {overallConf}%
        </Tag>
      </div>

      {/* Metric cards */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={8}>
          <MetricCard
            icon={<DashboardOutlined />}
            label="염도 농도"
            value={recommendation.saltConcentration.value}
            unit="%"
            confidence={recommendation.saltConcentration.confidence}
            accentColor="#3B5BDB"
          />
        </Col>
        <Col span={8}>
          <MetricCard
            icon={<HeatMapOutlined />}
            label="염장 온도"
            value={recommendation.temperature.value}
            unit="°C"
            confidence={recommendation.temperature.confidence}
            accentColor="#16A34A"
          />
        </Col>
        <Col span={8}>
          <MetricCard
            icon={<ClockCircleOutlined />}
            label="염장 시간"
            value={recommendation.duration.value}
            unit="시간"
            confidence={recommendation.duration.confidence}
            accentColor="#D97706"
          />
        </Col>
      </Row>

      {/* Basis */}
      <div style={{ background: '#F9FAFB', borderRadius: 8, padding: '12px 16px', marginBottom: warnings.length ? 12 : 0 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <InfoCircleOutlined style={{ color: '#6B7280', marginTop: 2, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 3, fontWeight: 500 }}>AI 추천 근거</div>
            <div style={{ fontSize: 13, color: '#374151' }}>{basis}</div>
          </div>
        </div>
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {warnings.map((w, i) => (
            <Alert
              key={i}
              type="warning"
              message={w}
              showIcon
              style={{ borderRadius: 8, marginBottom: 6, fontSize: 12 }}
            />
          ))}
        </div>
      )}
    </Card>
  )
}

// ── 염장 최적화 ───────────────────────────────────────────────────────────────

const SEASON_OPTIONS = [
  { value: '봄', label: '🌸 봄 (3~5월)' },
  { value: '여름', label: '☀️ 여름 (6~8월)' },
  { value: '가을', label: '🍂 가을 (9~11월)' },
  { value: '겨울', label: '❄️ 겨울 (12~2월)' },
]

function getCurrentSeason(): string {
  const m = dayjs().month() + 1
  if (m >= 3 && m <= 5) return '봄'
  if (m >= 6 && m <= 8) return '여름'
  if (m >= 9 && m <= 11) return '가을'
  return '겨울'
}

function SaltingTab() {
  const [form] = Form.useForm()
  const [result, setResult] = useState<SaltingRecommendation | null>(null)
  const [selectedMaterialName, setSelectedMaterialName] = useState<string>()
  const recommend = useSaltingRecommend()
  const { data: materials, isLoading: matLoading } = useRawMaterialList()
  const { data: history, isLoading: histLoading } = useSaltingHistory()

  const handleRecommend = (values: SaltingRecommendInput) => {
    const mat = materials?.find((m) => m.id === values.rawMaterialId)
    setSelectedMaterialName(mat?.name)
    setResult(null)
    recommend.mutate(values, {
      onSuccess: (data) => setResult(data),
    })
  }

  const histColumns: ColumnsType<SaltingHistoryItem> = [
    {
      title: '일시', dataIndex: 'createdAt', key: 'createdAt', width: 130,
      render: (v: string) => <Text style={{ fontSize: 12, color: '#6B7280' }}>{dayjs(v).format('MM-DD HH:mm')}</Text>,
    },
    { title: '원자재', dataIndex: 'rawMaterialName', key: 'rawMaterialName', render: (v: string | null) => v ?? '-' },
    {
      title: '수량(kg)', dataIndex: 'qty', key: 'qty', align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString(),
    },
    {
      title: '염도', dataIndex: 'saltConc', key: 'saltConc', align: 'right',
      render: (v: number) => <span style={{ fontWeight: 500 }}>{v}%</span>,
    },
    {
      title: '온도', dataIndex: 'temp', key: 'temp', align: 'right',
      render: (v: number) => `${v}°C`,
    },
    {
      title: '시간', dataIndex: 'duration', key: 'duration', align: 'right',
      render: (v: number) => `${v}h`,
    },
    {
      title: '신뢰도', dataIndex: 'confidence', key: 'confidence', width: 100,
      render: (v: number) => {
        const pct = Math.round(v * 100)
        const color = pct >= 80 ? '#16A34A' : pct >= 60 ? '#D97706' : '#EF4444'
        const bg   = pct >= 80 ? '#DCFCE7' : pct >= 60 ? '#FEF3C7' : '#FEE2E2'
        return (
          <Tag style={{ borderRadius: 9999, background: bg, border: 'none', color, fontWeight: 600, padding: '2px 10px' }}>
            {pct}%
          </Tag>
        )
      },
    },
  ]

  return (
    <Space orientation="vertical" style={{ width: '100%' }} size={16}>
      {/* ── 입력 폼 ── */}
      <Card
        title={
          <Space>
            <ExperimentOutlined style={{ color: '#3B5BDB' }} />
            <span>염장 조건 입력</span>
          </Space>
        }
        style={{ borderRadius: 12, border: '1px solid #E8EAED' }}
        extra={
          <Tooltip title="원자재 특성과 현재 환경 조건을 입력하면 AI가 최적 염도·온도·시간을 추천합니다.">
            <InfoCircleOutlined style={{ color: '#9CA3AF', cursor: 'pointer' }} />
          </Tooltip>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleRecommend}
          initialValues={{ season: getCurrentSeason() }}
        >
          <Row gutter={[16, 0]}>
            {/* 원자재 */}
            <Col xs={24} sm={12} lg={8}>
              <Form.Item
                label="원자재"
                name="rawMaterialId"
                rules={[{ required: true, message: '원자재를 선택하세요.' }]}
              >
                <Select
                  showSearch
                  loading={matLoading}
                  placeholder="원자재 선택"
                  optionFilterProp="label"
                  options={materials?.map((m) => ({ value: m.id, label: m.name })) ?? []}
                  size="large"
                />
              </Form.Item>
            </Col>

            {/* 수량 */}
            <Col xs={24} sm={12} lg={4}>
              <Form.Item
                label="수량 (kg)"
                name="qty"
                rules={[{ required: true, message: '수량을 입력하세요.' }]}
              >
                <InputNumber
                  min={0.1}
                  step={10}
                  style={{ width: '100%' }}
                  size="large"
                  addonAfter="kg"
                  placeholder="100"
                />
              </Form.Item>
            </Col>

            {/* 신선도 */}
            <Col xs={24} sm={12} lg={4}>
              <Form.Item
                label={
                  <Space size={4}>
                    <span>신선도</span>
                    <Tooltip title="1(낮음) ~ 5(매우 신선)">
                      <InfoCircleOutlined style={{ color: '#9CA3AF', fontSize: 12 }} />
                    </Tooltip>
                  </Space>
                }
                name="freshness"
              >
                <InputNumber
                  min={1} max={5} step={1}
                  style={{ width: '100%' }}
                  size="large"
                  placeholder="1~5"
                  addonAfter="점"
                />
              </Form.Item>
            </Col>

            {/* 계절 */}
            <Col xs={24} sm={12} lg={4}>
              <Form.Item label="계절" name="season">
                <Select options={SEASON_OPTIONS} size="large" />
              </Form.Item>
            </Col>

            {/* 초기 온도 */}
            <Col xs={24} sm={12} lg={4}>
              <Form.Item
                label={
                  <Space size={4}>
                    <span>초기 온도</span>
                    <Tooltip title="입고 시 원자재 온도 (선택)">
                      <InfoCircleOutlined style={{ color: '#9CA3AF', fontSize: 12 }} />
                    </Tooltip>
                  </Space>
                }
                name="initialTemp"
              >
                <InputNumber
                  min={-20} max={30} step={0.5}
                  style={{ width: '100%' }}
                  size="large"
                  placeholder="예: 2"
                  addonAfter="°C"
                />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
            <Space>
              <Button
                size="large"
                onClick={() => { form.resetFields(); setResult(null) }}
                style={{ borderRadius: 8 }}
              >
                초기화
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={recommend.isPending}
                icon={<ThunderboltOutlined />}
                size="large"
                style={{ borderRadius: 8, minWidth: 160, fontWeight: 600 }}
              >
                {recommend.isPending ? 'AI 분석 중...' : 'AI 최적값 추천'}
              </Button>
            </Space>
          </div>
        </Form>
      </Card>

      {/* ── 추천 결과 ── */}
      {recommend.isPending && (
        <Card style={{ borderRadius: 12, border: '1px solid #E8EAED', textAlign: 'center', padding: '32px 0' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: '#6B7280', fontSize: 14 }}>AI가 최적 염장 조건을 분석하고 있습니다...</div>
        </Card>
      )}

      {!recommend.isPending && result && (
        <RecommendationResult result={result} materialName={selectedMaterialName} />
      )}

      {/* ── 추천 이력 ── */}
      <Card
        title="추천 이력"
        style={{ borderRadius: 12, border: '1px solid #E8EAED' }}
        extra={<Text style={{ fontSize: 12, color: '#9CA3AF' }}>최근 20건</Text>}
      >
        <Table<SaltingHistoryItem>
          rowKey="id"
          columns={histColumns}
          dataSource={history ?? []}
          loading={histLoading}
          pagination={false}
          size="middle"
          locale={{ emptyText: '추천 이력이 없습니다. 위 폼에서 AI 추천을 시작해보세요.' }}
        />
      </Card>
    </Space>
  )
}

// ── 메인 페이지 ───────────────────────────────────────────────────────────────

export default function AiAgentPage() {
  return (
    <Space orientation="vertical" style={{ width: '100%' }} size="middle">
      <Title level={4} style={{ margin: 0 }}>AI 에이전트</Title>
      <Tabs
        items={[
          { key: 'chat',    label: 'AI 채팅',          children: <ChatTab /> },
          { key: 'salting', label: '염장 최적화 추천', children: <SaltingTab /> },
        ]}
      />
    </Space>
  )
}
