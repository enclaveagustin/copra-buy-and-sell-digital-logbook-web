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
        className="app-sider"
      >
        <div
          className={`app-logo-bar ${collapsed ? 'app-logo-bar--collapsed' : 'app-logo-bar--expanded'}`}
        >
          <div className="app-logo-icon">
            🥥
          </div>
          {!collapsed && (
            <div>
              <Text strong className="app-logo-text">
                Copra Logbook
              </Text>
            </div>
          )}
        </div>

        {!collapsed && (
          <div className="app-nav-label">
            Navigation
          </div>
        )}

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          className="app-sidebar-menu"
          theme="dark"
        />

        {/* Bottom user section */}
        {!collapsed && (
          <div className="app-user-section">
            <div className="app-user-row">
              <Avatar size={32} className="app-user-avatar">
                {initials}
              </Avatar>
              <div className="flex-1-truncate">
                <Text ellipsis className="app-user-name">
                  {user?.fullName}
                </Text>
                <Text className="app-user-role">
                  {user?.role}
                </Text>
              </div>
            </div>
          </div>
        )}
      </Sider>
      <Layout style={{ marginLeft: collapsed ? 80 : 260, transition: 'margin-left 0.2s' }}>
        <Header className="app-header">
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            className="app-header-btn"
          />
          <Space size={8}>
            <Button
              type="text"
              icon={<BellOutlined />}
              className="app-header-bell"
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
                className="app-header-avatar"
              >
                {initials}
              </Avatar>
            </Dropdown>
          </Space>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
