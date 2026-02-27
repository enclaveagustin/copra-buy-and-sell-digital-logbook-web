import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  message,
  Typography,
  Card,
  Tag,
  Popconfirm,
  Upload,
  Avatar,
} from 'antd';
import { PlusOutlined, LockOutlined, UnlockOutlined, DeleteOutlined, UserOutlined } from '@ant-design/icons';
import { usersApi } from '../../services/endpoints';
import type { User, CreateUserRequest } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await usersApi.getAll();
      setUsers(data);
    } catch {
      message.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreate = async (values: CreateUserRequest) => {
    try {
      await usersApi.create(values);
      message.success('User created');
      setModalOpen(false);
      form.resetFields();
      fetchUsers();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to create user');
    }
  };

  const handleToggleLock = async (id: string) => {
    try {
      await usersApi.toggleLock(id);
      message.success('User lock status toggled');
      fetchUsers();
    } catch {
      message.error('Failed to toggle lock');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await usersApi.delete(id);
      message.success('User deleted');
      fetchUsers();
    } catch {
      message.error('Failed to delete user');
    }
  };

  const handleProfilePictureUpload = async (id: string, file: File) => {
    try {
      await usersApi.uploadProfilePicture(id, file);
      message.success('Profile picture updated');
      fetchUsers();
    } catch {
      message.error('Failed to upload profile picture');
    }
  };

  const columns: ColumnsType<User> = [
    {
      title: 'Username',
      dataIndex: 'username',
      render: (val: string, record) => (
        <Space>
          <Upload
            accept="image/*"
            maxCount={1}
            showUploadList={false}
            beforeUpload={(file) => { handleProfilePictureUpload(record.id, file); return false; }}
          >
            <Avatar
              size={32}
              icon={!record.profilePicturePath ? <UserOutlined /> : undefined}
              src={record.profilePicturePath ? usersApi.getProfilePictureUrl(record.id) : undefined}
              style={{ cursor: 'pointer' }}
            />
          </Upload>
          {val}
        </Space>
      ),
    },
    { title: 'Full Name', dataIndex: 'fullName' },
    {
      title: 'Role',
      dataIndex: 'role',
      render: (val: string) => (
        <Tag color={val === 'Admin' ? 'blue' : 'default'}>{val}</Tag>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'isLocked',
      render: (val: boolean) =>
        val ? <Tag color="red">Locked</Tag> : <Tag color="green">Active</Tag>,
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      render: (val: string) => dayjs(val).format('MM/DD/YY'),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={record.isLocked ? <UnlockOutlined /> : <LockOutlined />}
            onClick={() => handleToggleLock(record.id)}
          >
            {record.isLocked ? 'Unlock' : 'Lock'}
          </Button>
          <Popconfirm title="Delete this user?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={4} className="page-title">User Management</Title>
          <Text type="secondary">Manage system users and access</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />}
          onClick={() => { form.resetFields(); setModalOpen(true); }}
          className="gradient-btn">
          Add User
        </Button>
      </div>

      <Card styles={{ body: { padding: 20 } }} className="card-rounded">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={users}
          loading={loading}
          pagination={false}
        />
      </Card>

      <Modal
        title="Create User"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item
            name="username"
            label="Username"
            rules={[{ required: true, min: 3, message: 'Min 3 characters' }]}
          >
            <Input placeholder="e.g. cashier1" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Password"
            rules={[{ required: true, min: 6, message: 'Min 6 characters' }]}
          >
            <Input.Password placeholder="Min 6 characters" />
          </Form.Item>
          <Form.Item
            name="fullName"
            label="Full Name"
            rules={[{ required: true }]}
          >
            <Input placeholder="e.g. Maria Santos" />
          </Form.Item>
          <Form.Item
            name="role"
            label="Role"
            rules={[{ required: true }]}
            initialValue="Cashier"
          >
            <Select
              options={[
                { value: 'Admin', label: 'Admin' },
                { value: 'Cashier', label: 'Cashier' },
              ]}
            />
          </Form.Item>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit">Create</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
