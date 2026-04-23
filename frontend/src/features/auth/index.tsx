import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Form, Input, Typography, Alert, Divider } from 'antd'
import { UserOutlined, LockOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { loginApi, type LoginRequest } from './api'

const { Title, Text } = Typography

export default function LoginPage() {
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function onFinish(values: LoginRequest) {
    setErrorMsg(null)
    setLoading(true)
    try {
      const result = await loginApi(values)
      localStorage.setItem('accessToken', result.accessToken)
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        '아이디 또는 비밀번호가 올바르지 않습니다.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }

  function quickLogin() {
    form.setFieldsValue({ username: 'admin', password: 'admin1234' })
    form.submit()
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#D4E4D8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          width: 400,
          background: '#FFFFFF',
          borderRadius: 16,
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
          padding: '40px 40px 32px',
        }}
      >
        {/* Logo + Title */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #3B5BDB 0%, #6B8EF0 100%)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 24,
              marginBottom: 16,
            }}
          >
            🐟
          </div>
          <Title level={4} style={{ margin: 0, color: '#111827', fontWeight: 700 }}>
            천보수산 AI MES
          </Title>
          <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 4, display: 'block' }}>
            스마트공장 생산관리 시스템
          </Text>
        </div>

        {errorMsg && (
          <Alert
            type="error"
            message={errorMsg}
            showIcon
            style={{ marginBottom: 20, borderRadius: 8 }}
            closable
            onClose={() => setErrorMsg(null)}
          />
        )}

        <Form name="login" form={form} onFinish={onFinish} layout="vertical" requiredMark={false}>
          <Form.Item
            label={<span style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>아이디</span>}
            name="username"
            rules={[{ required: true, message: '아이디를 입력해 주세요.' }]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#9CA3AF' }} />}
              placeholder="아이디를 입력하세요"
              size="large"
              autoComplete="username"
              style={{ borderRadius: 8 }}
            />
          </Form.Item>

          <Form.Item
            label={<span style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>비밀번호</span>}
            name="password"
            rules={[{ required: true, message: '비밀번호를 입력해 주세요.' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#9CA3AF' }} />}
              placeholder="비밀번호를 입력하세요"
              size="large"
              autoComplete="current-password"
              style={{ borderRadius: 8 }}
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={loading}
              style={{
                borderRadius: 8,
                fontWeight: 600,
                height: 44,
                background: '#3B5BDB',
                border: 'none',
              }}
            >
              로그인
            </Button>
          </Form.Item>
        </Form>

        {import.meta.env.DEV && (
          <>
            <Divider plain style={{ margin: '20px 0 16px', color: '#D1D5DB', fontSize: 11 }}>
              테스트 계정
            </Divider>
            <Button
              icon={<ThunderboltOutlined />}
              block
              onClick={quickLogin}
              loading={loading}
              style={{
                borderRadius: 8,
                background: '#FFFBEB',
                borderColor: '#FDE68A',
                color: '#92400E',
                fontWeight: 500,
              }}
            >
              관리자 빠른 로그인 (admin / admin1234)
            </Button>
          </>
        )}

        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <Text style={{ fontSize: 11, color: '#D1D5DB' }}>
            © 2026 천보수산 유한회사
          </Text>
        </div>
      </div>
    </div>
  )
}
