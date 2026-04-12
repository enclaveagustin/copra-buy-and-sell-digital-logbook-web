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
};

export default function SellersPage() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [areaFilter, setAreaFilter] = useState<string | undefined>(undefined);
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
    form.setFieldsValue({
      ...seller,
      parentSellerId: seller.parentSellerId || undefined,
    });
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

  const uniqueAreas = [...new Set(sellers.map(s => s.areaName).filter(Boolean))] as string[];
  const displayedSellers = areaFilter ? sellers.filter(s => s.areaName === areaFilter) : sellers;
  const sellerCount = displayedSellers.filter(s => s.type === 'Seller').length;
  const kopraseroCount = displayedSellers.filter(s => s.type === 'Koprasero').length;
  const kopraseroList = sellers.filter(s => s.type === 'Koprasero');

  const columns: ColumnsType<Seller> = [
    {
      title: 'Page / Area',
      key: 'pageArea',
      width: 160,
      render: (_, record) => {
        const parts: string[] = [];
        if (record.logbookPageNumber) parts.push(`Page ${record.logbookPageNumber}`);
        if (record.areaName) parts.push(record.areaName);
        return parts.length > 0 ? <Tag>{parts.join(' – ')}</Tag> : '-';
      },
    },
    {
      title: 'Full Name',
      dataIndex: 'fullName',
      sorter: (a, b) => a.fullName.localeCompare(b.fullName),
      render: (val: string, record) => (
        <div>
          <Text strong>{val}</Text>
          {record.parentSellerName && (
            <div><Text type="secondary" style={{ fontSize: 12 }}>under {record.parentSellerName}</Text></div>
          )}
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      width: 100,
      filters: [
        { text: 'Seller', value: 'Seller' },
        { text: 'Koprasero', value: 'Koprasero' },
      ],
      onFilter: (value, record) => record.type === value,
      render: (val: SellerType) => <Tag color={SELLER_TYPE_COLORS[val]}>{val}</Tag>,
    },
    { title: 'Address', dataIndex: 'address' },
    { title: 'Contact', dataIndex: 'contactNumber' },
    {
      title: 'Registered',
      dataIndex: 'createdAt',
      render: (val: string) => dayjs(val).format('MM/DD/YY'),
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
      <div className="page-header">
        <div>
          <Title level={4} className="page-title">Sellers</Title>
          <Text type="secondary">Manage your copra sellers and suppliers</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
          className="gradient-btn">
          Add Seller
        </Button>
      </div>

      <Row gutter={16} className="section-gap">
        <Col xs={12} sm={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-indigo">
            <Statistic title="Total" value={displayedSellers.length} prefix={<TeamOutlined className="icon-indigo" />} />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-blue">
            <Statistic title="Sellers" value={sellerCount} valueStyle={{ color: '#3b82f6' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-green">
            <Statistic title="Koprasero" value={kopraseroCount} valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} className="card-rounded">
        <Tabs
          activeKey={typeFilter || 'all'}
          onChange={(key) => setTypeFilter(key === 'all' ? undefined : key)}
          items={[
            { key: 'all', label: `All (${displayedSellers.length})` },
            { key: 'Seller', label: `Sellers (${sellerCount})` },
            { key: 'Koprasero', label: `Koprasero (${kopraseroCount})` },
          ]}
          style={{ marginBottom: 0 }}
        />
        {uniqueAreas.length > 0 && (
          <Tabs
            activeKey={areaFilter || 'all-areas'}
            onChange={(key) => setAreaFilter(key === 'all-areas' ? undefined : key)}
            size="small"
            style={{ marginBottom: 12 }}
            items={[
              { key: 'all-areas', label: 'All Areas' },
              ...uniqueAreas.map(a => ({
                key: a,
                label: `${a} (${sellers.filter(s => s.areaName === a && (typeFilter ? s.type === typeFilter : true)).length})`,
              })),
            ]}
          />
        )}
        <Space style={{ marginBottom: 12 }} wrap>
          <Input
            placeholder="Search by name..."
            prefix={<SearchOutlined className="text-muted-icon" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
            allowClear
            style={{ width: 220 }}
          />
        </Space>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={displayedSellers}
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
              className="mb-16"
              message="Similar names found"
              description={
                <ul className="warning-list">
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
                  className="input-rounded"
                  onChange={handleNameChange}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="logbookPageNumber" label="Page #">
                <Input placeholder="e.g. 25" className="input-rounded" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="areaName" label="Area Name">
                <Input placeholder="e.g. Tuboran Area" className="input-rounded" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="type" label="Type" rules={[{ required: true }]}>
                <Select className="input-rounded">
                  <Select.Option value="Seller">Seller</Select.Option>
                  <Select.Option value="Koprasero">Koprasero</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          {kopraseroList.length > 0 && (
            <Form.Item name="parentSellerId" label="Under Koprasero (optional)">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Select koprasero..."
                className="input-rounded"
                options={kopraseroList
                  .filter(k => !editing || k.id !== editing.id)
                  .map(k => ({ value: k.id, label: k.fullName }))}
              />
            </Form.Item>
          )}
          <Form.Item name="address" label="Address">
            <Input placeholder="e.g. Davao City" className="input-rounded" />
          </Form.Item>
          <Form.Item name="contactNumber" label="Contact Number">
            <Input placeholder="e.g. 09171234567" className="input-rounded" />
          </Form.Item>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => { setModalOpen(false); setDuplicateWarning([]); }}>Cancel</Button>
              <Button type="primary" htmlType="submit"
                className="gradient-btn-submit">
                {editing ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
