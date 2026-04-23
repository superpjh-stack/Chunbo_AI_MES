import { useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Menu, Badge, Avatar, Typography, Tooltip } from 'antd'
import {
  DashboardOutlined,
  ImportOutlined,
  DatabaseOutlined,
  ExportOutlined,
  RobotOutlined,
  BellOutlined,
  UserOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'

const { Text } = Typography

const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '대시보드' },
  { key: '/incoming',  icon: <ImportOutlined />,    label: '입고 관리' },
  { key: '/inventory', icon: <DatabaseOutlined />,  label: '재고 관리' },
  { key: '/shipment',  icon: <ExportOutlined />,    label: '출하 관리' },
  { key: '/ai-agent',  icon: <RobotOutlined />,     label: 'AI 에이전트' },
]

const PAGE_LABELS: Record<string, string> = {
  '/dashboard': '대시보드',
  '/incoming':  '입고 관리',
  '/inventory': '재고 관리',
  '/shipment':  '출하 관리',
  '/ai-agent':  'AI 에이전트',
}

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const today = dayjs().format('YYYY년 MM월 DD일')

  const siderWidth = collapsed ? 68 : 220

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#D4E4D8',
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          background: '#FFFFFF',
          borderRadius: 16,
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
          overflow: 'hidden',
          height: 'calc(100vh - 40px)',
        }}
      >
        {/* ── Sidebar ─────────────────────────────────────── */}
        <div
          style={{
            width: siderWidth,
            flexShrink: 0,
            background: '#FFFFFF',
            borderRight: '1px solid #E8EAED',
            display: 'flex',
            flexDirection: 'column',
            transition: 'width 0.2s ease',
            overflow: 'hidden',
          }}
        >
          {/* Logo */}
          <div
            style={{
              height: 64,
              padding: collapsed ? '0 16px' : '0 20px',
              borderBottom: '1px solid #F3F4F6',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'linear-gradient(135deg, #3B5BDB 0%, #6B8EF0 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                fontSize: 16,
              }}
            >
              🐟
            </div>
            {!collapsed && (
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', whiteSpace: 'nowrap' }}>
                  천보수산
                </div>
                <div style={{ fontSize: 11, color: '#9CA3AF', whiteSpace: 'nowrap', marginTop: -1 }}>
                  AI MES
                </div>
              </div>
            )}
          </div>

          {/* Navigation */}
          <div style={{ flex: 1, paddingTop: 8, paddingBottom: 8, overflowY: 'auto' }}>
            <Menu
              mode="inline"
              selectedKeys={[location.pathname]}
              items={menuItems}
              onClick={({ key }) => navigate(key)}
              inlineCollapsed={collapsed}
              style={{
                border: 'none',
                background: 'transparent',
              }}
            />
          </div>

          {/* Bottom — Settings */}
          <div style={{ borderTop: '1px solid #F3F4F6', padding: '8px 0', flexShrink: 0 }}>
            {collapsed ? (
              <Tooltip title="설정" placement="right">
                <div
                  style={{
                    height: 40,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#9CA3AF',
                    cursor: 'pointer',
                    borderRadius: 8,
                    margin: '0 8px',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#F9FAFB')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <SettingOutlined style={{ fontSize: 16 }} />
                </div>
              </Tooltip>
            ) : (
              <div
                style={{
                  height: 40,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '0 22px',
                  color: '#9CA3AF',
                  cursor: 'pointer',
                  borderRadius: 8,
                  margin: '0 8px',
                  fontSize: 13,
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = '#F9FAFB')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <SettingOutlined style={{ fontSize: 16 }} />
                <span>설정</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Main area ────────────────────────────────────── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
          {/* Header */}
          <div
            style={{
              height: 64,
              padding: '0 28px',
              borderBottom: '1px solid #F3F4F6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
              background: '#FFFFFF',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button
                onClick={() => setCollapsed(!collapsed)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#6B7280',
                  padding: 4,
                  borderRadius: 6,
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: 16,
                  transition: 'color 0.15s',
                }}
                onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.color = '#374151')}
                onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.color = '#6B7280')}
              >
                {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              </button>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#111827' }}>
                {PAGE_LABELS[location.pathname] ?? ''}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <Text style={{ fontSize: 12, color: '#9CA3AF' }}>{today}</Text>
              <Badge
                count={3}
                size="small"
                style={{ backgroundColor: '#3B5BDB' }}
              >
                <BellOutlined
                  style={{ fontSize: 18, color: '#6B7280', cursor: 'pointer' }}
                />
              </Badge>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <Avatar
                  icon={<UserOutlined />}
                  size={32}
                  style={{ background: '#EEF2FF', color: '#3B5BDB', flexShrink: 0 }}
                />
                <div style={{ lineHeight: 1.2 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>관리자</div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>ADMIN</div>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div
            style={{
              flex: 1,
              overflow: 'auto',
              padding: '24px 28px',
              background: '#FAFAFA',
            }}
          >
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
