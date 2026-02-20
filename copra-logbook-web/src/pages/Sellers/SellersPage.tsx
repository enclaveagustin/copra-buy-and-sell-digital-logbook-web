import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Input,
  Space,
  Modal,
  Form,
  message,
  Popconfirm,
  Typography,
  Card,
  Statistic,
  Row,
  Col,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import { sellersApi } from '../../services/endpoints';
import { useAuth } from '../../context/AuthContext';
import type { Seller, CreateSellerRequest } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

export default function SellersPage() {
  const { isAdmin } = useAuth();
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Seller | null>(null);
  const [form] = Form.useForm();

  const fetchSellers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await sellersApi.getAll(search || undefined);
      setSellers(data);
    } catch {
      message.error('Failed to load sellers');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (seller: Seller) => {
    setEditing(seller);
    form.setFieldsValue(seller);
    setModalOpen(true);
  };

  const handleSave = async (values: CreateSellerRequest) => {
    try {
      if (editing) {
        await sellersApi.update(editing.id, values);
        message.success('Seller updated');
      } else {
        await sellersApi.create(values);
        message.success('Seller created');
      }
      setModalOpen(false);
      fetchSellers();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Operation failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await sellersApi.delete(id);
      message.success('Seller deleted');
      fetchSellers();
    } catch {
      message.error('Failed to delete seller');
    }
  };

  const thisMonthCount = sellers.filter(
    (s) => dayjs(s.createdAt).isAfter(dayjs().startOf('month'))
  ).length;

  const columns: ColumnsType<Seller> = [
    {
      title: 'Full Name',
      dataIndex: 'fullName',
      sorter: (a, b) => a.fullName.localeCompare(b.fullName),
      render: (val: string) => <Text strong>{val}</Text>,
    },
    { title: 'Address', dataIndex: 'address' },
    { title: 'Contact Number', dataIndex: 'contactNumber' },
    {
      title: 'Registered',
      dataIndex: 'createdAt',
      render: (val: string) => dayjs(val).format('MMM D, YYYY'),
      sorter: (a, b) => dayjs(a.createdAt).unix() - dayjs(b.createdAt).unix(),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} />
          {isAdmin && (
            <Popconfirm title="Delete this seller?" onConfirm={() => handleDelete(record.id)}>
              <Button type="link" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={4} style={{ margin: 0, fontWeight: 700 }}>Sellers</Title>
          <Text type="secondary">Manage your copra sellers and suppliers</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
          style={{ borderRadius: 8, height: 40, fontWeight: 600, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}>
          Add Seller
        </Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col xs={12} sm={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #6366f1' }}>
            <Statistic title="Total Sellers" value={sellers.length} prefix={<TeamOutlined style={{ color: '#6366f1' }} />} />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #10b981' }}>
            <Statistic title="New This Month" value={thisMonthCount} valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} style={{ borderRadius: 12 }}>
        <Input
          placeholder="Search sellers by name..."
          prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 16, maxWidth: 320, borderRadius: 8, height: 40 }}
          allowClear
        />
        <Table
          rowKey="id"
          columns={columns}
          dataSource={sellers}
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (t) => `${t} sellers` }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Seller' : 'Add Seller'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item
            name="fullName"
            label="Full Name"
            rules={[{ required: true, message: 'Full name is required' }]}
          >
            <Input placeholder="e.g. Juan dela Cruz" style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item name="address" label="Address" rules={[{ required: true }]}>
            <Input placeholder="e.g. Davao City" style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item name="contactNumber" label="Contact Number" rules={[{ required: true }]}>
            <Input placeholder="e.g. 09171234567" style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit"
                style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}>
                {editing ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
