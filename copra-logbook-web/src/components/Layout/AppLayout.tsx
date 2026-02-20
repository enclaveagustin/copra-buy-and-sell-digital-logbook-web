import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Button, Typography, Dropdown, Avatar, Space } from 'antd';
import {
  DashboardOutlined,
  TeamOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  CreditCardOutlined,
  BarChartOutlined,
  HistoryOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BellOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: 'Dashboard' },
    { key: '/sellers', icon: <TeamOutlined />, label: 'Sellers' },
    { key: '/transactions', icon: <ShoppingCartOutlined />, label: 'Transactions' },
    { key: '/credits', icon: <CreditCardOutlined />, label: 'Credits / Utang' },
    { key: '/price-history', icon: <DollarOutlined />, label: 'Price History' },
    { key: '/inventory', icon: <BarChartOutlined />, label: 'Inventory' },
    ...(isAdmin
      ? [
          { key: '/users', icon: <UserOutlined />, label: 'User Management' },
          { key: '/reports', icon: <HistoryOutlined />, label: 'Reports' },
        ]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  // Get initials for avatar
  const initials = user?.fullName
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        breakpoint="lg"
        onBreakpoint={(broken) => setCollapsed(broken)}
        width={260}
        style={{
          background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)',
          borderRight: 'none',
          overflow: 'auto',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 100,
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? '0' : '0 24px',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, flexShrink: 0,
            boxShadow: '0 4px 12px rgba(99,102,241,0.3)',
          }}>
            🥥
          </div>
          {!collapsed && (
            <div style={{ marginLeft: 12 }}>
              <Text strong style={{ color: '#fff', fontSize: 16, letterSpacing: '-0.3px' }}>
                Copra Logbook
              </Text>
            </div>
          )}
        </div>

        {!collapsed && (
          <div style={{
            padding: '16px 24px 8px', fontSize: 10, fontWeight: 600,
            color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1.5px',
          }}>
            Navigation
          </div>
        )}

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{
            background: 'transparent',
            borderRight: 0,
            padding: '0 8px',
          }}
          theme="dark"
        />

        {/* Bottom user section */}
        {!collapsed && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            padding: '16px 20px',
            borderTop: '1px solid rgba(255,255,255,0.06)',
            background: 'rgba(0,0,0,0.15)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar size={32} style={{
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                fontSize: 13, fontWeight: 600,
              }}>
                {initials}
              </Avatar>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text ellipsis style={{ color: '#fff', fontSize: 13, display: 'block', fontWeight: 500 }}>
                  {user?.fullName}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>
                  {user?.role}
                </Text>
              </div>
            </div>
          </div>
        )}
      </Sider>
      <Layout style={{ marginLeft: collapsed ? 80 : 260, transition: 'margin-left 0.2s' }}>
        <Header
          style={{
            padding: '0 28px',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f0f0f0',
            height: 64,
            position: 'sticky',
            top: 0,
            zIndex: 99,
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: 16, width: 40, height: 40 }}
          />
          <Space size={8}>
            <Button
              type="text"
              icon={<BellOutlined />}
              style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            />
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'profile',
                    icon: <UserOutlined />,
                    label: `${user?.fullName} (${user?.role})`,
                    disabled: true,
                  },
                  { type: 'divider' },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Sign Out',
                    danger: true,
                    onClick: handleLogout,
                  },
                ],
              }}
              placement="bottomRight"
            >
              <Avatar
                size={36}
                style={{
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: 14,
                }}
              >
                {initials}
              </Avatar>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: 28, minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
