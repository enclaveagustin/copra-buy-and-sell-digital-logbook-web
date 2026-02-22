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
  Select,
  Tag,
  Alert,
  Tabs,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, TeamOutlined, EyeOutlined } from '@ant-design/icons';
import { sellersApi } from '../../services/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import type { Seller, CreateSellerRequest, UpdateSellerRequest, SellerType } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const SELLER_TYPE_COLORS: Record<SellerType, string> = {
  Seller: 'blue',
  Koprasero: 'green',
  Partidaryo: 'purple',
};

export default function SellersPage() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Seller | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<Seller[]>([]);
  const [form] = Form.useForm();

  const fetchSellers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await sellersApi.getAll(search || undefined, typeFilter);
      setSellers(data);
    } catch {
      message.error('Failed to load sellers');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter]);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  // Check for duplicate names when typing
  const handleNameChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    if (name.length >= 3) {
      const matches = await sellersApi.checkDuplicate(name, editing?.id);
      setDuplicateWarning(matches);
    } else {
      setDuplicateWarning([]);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setDuplicateWarning([]);
    form.resetFields();
    form.setFieldsValue({ type: 'Seller' });
    setModalOpen(true);
  };

  const openEdit = (seller: Seller) => {
    setEditing(seller);
    setDuplicateWarning([]);
    form.setFieldsValue(seller);
    setModalOpen(true);
  };

  const viewProfile = (id: string) => {
    navigate(`/sellers/${id}`);
  };

  const handleSave = async (values: CreateSellerRequest) => {
    try {
      if (editing) {
        await sellersApi.update(editing.id, values as UpdateSellerRequest);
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

  const sellerCount = sellers.filter(s => s.type === 'Seller').length;
  const kopraseroCount = sellers.filter(s => s.type === 'Koprasero').length;
  const partidaryoCount = sellers.filter(s => s.type === 'Partidaryo').length;

  const columns: ColumnsType<Seller> = [
    {
      title: 'Page #',
      dataIndex: 'logbookPageNumber',
      width: 80,
      render: (val: string | null) => val ? <Tag>{val}</Tag> : '-',
    },
    {
      title: 'Full Name',
      dataIndex: 'fullName',
      sorter: (a, b) => a.fullName.localeCompare(b.fullName),
      render: (val: string) => <Text strong>{val}</Text>,
    },
    {
      title: 'Type',
      dataIndex: 'type',
      width: 100,
      filters: [
        { text: 'Seller', value: 'Seller' },
        { text: 'Koprasero', value: 'Koprasero' },
        { text: 'Partidaryo', value: 'Partidaryo' },
      ],
      onFilter: (value, record) => record.type === value,
      render: (val: SellerType) => <Tag color={SELLER_TYPE_COLORS[val]}>{val}</Tag>,
    },
    { title: 'Address', dataIndex: 'address' },
    { title: 'Contact', dataIndex: 'contactNumber' },
    {
      title: 'Registered',
      dataIndex: 'createdAt',
      render: (val: string) => dayjs(val).format('MMM D, YYYY'),
      sorter: (a, b) => dayjs(a.createdAt).unix() - dayjs(b.createdAt).unix(),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EyeOutlined />} onClick={() => viewProfile(record.id)} title="View Profile" />
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} title="Edit" />
          {isAdmin && (
            <Popconfirm title="Delete this seller?" onConfirm={() => handleDelete(record.id)}>
              <Button type="link" danger icon={<DeleteOutlined />} title="Delete" />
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
        <Col xs={12} sm={6}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #6366f1' }}>
            <Statistic title="Total" value={sellers.length} prefix={<TeamOutlined style={{ color: '#6366f1' }} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #3b82f6' }}>
            <Statistic title="Sellers" value={sellerCount} valueStyle={{ color: '#3b82f6' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #10b981' }}>
            <Statistic title="Koprasero" value={kopraseroCount} valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #8b5cf6' }}>
            <Statistic title="Partidaryo" value={partidaryoCount} valueStyle={{ color: '#8b5cf6' }} />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} style={{ borderRadius: 12 }}>
        <Tabs
          activeKey={typeFilter || 'all'}
          onChange={(key) => setTypeFilter(key === 'all' ? undefined : key)}
          items={[
            { key: 'all', label: `All (${sellers.length})` },
            { key: 'Seller', label: `Sellers (${sellerCount})` },
            { key: 'Koprasero', label: `Koprasero (${kopraseroCount})` },
            { key: 'Partidaryo', label: `Partidaryo (${partidaryoCount})` },
          ]}
          style={{ marginBottom: 16 }}
        />
        <Input
          placeholder="Search by name..."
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
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (t) => `${t} records` }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Seller' : 'Add Seller'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setDuplicateWarning([]); }}
        footer={null}
        destroyOnClose
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} initialValues={{ type: 'Seller' }}>
          {duplicateWarning.length > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message="Similar names found"
              description={
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {duplicateWarning.map(s => (
                    <li key={s.id}>{s.fullName} ({s.type}) - Page {s.logbookPageNumber || 'N/A'}</li>
                  ))}
                </ul>
              }
            />
          )}
          <Row gutter={16}>
            <Col span={16}>
              <Form.Item
                name="fullName"
                label="Full Name"
                rules={[{ required: true, message: 'Full name is required' }]}
              >
                <Input 
                  placeholder="e.g. Juan dela Cruz" 
                  style={{ borderRadius: 8 }}
                  onChange={handleNameChange}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="logbookPageNumber" label="Page #">
                <Input placeholder="e.g. 25" style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="type" label="Type" rules={[{ required: true }]}>
            <Select style={{ borderRadius: 8 }}>
              <Select.Option value="Seller">Seller</Select.Option>
              <Select.Option value="Koprasero">Koprasero</Select.Option>
              <Select.Option value="Partidaryo">Partidaryo</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="address" label="Address">
            <Input placeholder="e.g. Davao City" style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item name="contactNumber" label="Contact Number">
            <Input placeholder="e.g. 09171234567" style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => { setModalOpen(false); setDuplicateWarning([]); }}>Cancel</Button>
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
