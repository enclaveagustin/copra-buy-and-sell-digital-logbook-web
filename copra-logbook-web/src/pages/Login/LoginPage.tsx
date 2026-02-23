import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Card, Typography, message } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import type { LoginRequest } from '../../types';

const { Title, Text, Paragraph } = Typography;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values: LoginRequest) => {
    setLoading(true);
    try {
      await login(values);
      message.success('Welcome back!');
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-bg">
      {/* Decorative elements */}
      <div className="login-circle-tr" />
      <div className="login-circle-bl" />

      <Card
        className="login-card"
        styles={{ body: { padding: '40px 36px' } }}
      >
        <div className="login-header">
          <div className="login-logo">
            🥥
          </div>
          <Title level={3} className="login-title">
            Copra Logbook
          </Title>
          <Paragraph type="secondary" className="login-subtitle">
            Buy-and-Sell Digital Logbook System
          </Paragraph>
        </div>

        <Form name="login" onFinish={onFinish} layout="vertical" size="large">
          <Form.Item
            name="username"
            rules={[{ required: true, message: 'Please enter your username' }]}
          >
            <Input
              prefix={<UserOutlined className="text-muted-icon" />}
              placeholder="Username"
              autoFocus
              className="login-input"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Please enter your password' }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-muted-icon" />}
              placeholder="Password"
              className="login-input"
            />
          </Form.Item>

          <Form.Item className="login-submit-item">
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              className="login-submit"
            >
              Sign In
            </Button>
          </Form.Item>
        </Form>

        <Text type="secondary" className="login-footer">
          Copra Buy-and-Sell Digital Logbook v1.0
        </Text>
      </Card>
    </div>
  );
}
