import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  InputNumber,
  DatePicker,
  Input,
  Space,
  message,
  Typography,
  Card,
  Row,
  Col,
  Statistic,
} from 'antd';
import { PlusOutlined, DollarOutlined, RiseOutlined, FallOutlined } from '@ant-design/icons';
import { priceHistoryApi } from '../../services/endpoints';
import { useAuth } from '../../context/AuthContext';
import type { PriceHistory, SetPriceRequest } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

export default function PriceHistoryPage() {
  const { isAdmin } = useAuth();
  const [prices, setPrices] = useState<PriceHistory[]>([]);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [allRes, currentRes] = await Promise.allSettled([
        priceHistoryApi.getAll(),
        priceHistoryApi.getCurrent(),
      ]);
      if (allRes.status === 'fulfilled') setPrices(allRes.value);
      if (currentRes.status === 'fulfilled') setCurrentPrice(currentRes.value.data.pricePerKg);
    } catch {
      message.error('Failed to load price history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSetPrice = async (values: { effectiveDate: dayjs.Dayjs; pricePerKg: number; notes?: string }) => {
    const req: SetPriceRequest = {
      effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
      pricePerKg: values.pricePerKg,
      notes: values.notes,
    };
    try {
      await priceHistoryApi.setPrice(req);
      message.success('Price set successfully');
      setModalOpen(false);
      form.resetFields();
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to set price');
    }
  };

  const sorted = [...prices].sort((a, b) => dayjs(b.effectiveDate).unix() - dayjs(a.effectiveDate).unix());
  const prevPrice = sorted.length > 1 ? sorted[1].pricePerKg : null;
  const priceChange = currentPrice && prevPrice ? currentPrice - prevPrice : null;
  const highest = prices.length > 0 ? Math.max(...prices.map((p) => p.pricePerKg)) : 0;
  const lowest = prices.length > 0 ? Math.min(...prices.map((p) => p.pricePerKg)) : 0;

  const columns: ColumnsType<PriceHistory> = [
    {
      title: 'Effective Date',
      dataIndex: 'effectiveDate',
      render: (val: string) => dayjs(val).format('MM/DD/YY'),
      sorter: (a, b) => dayjs(a.effectiveDate).unix() - dayjs(b.effectiveDate).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Price per Kg',
      dataIndex: 'pricePerKg',
      render: (val: number) => <Text strong style={{ color: '#6366f1' }}>₱{val.toFixed(2)}</Text>,
    },
    { title: 'Notes', dataIndex: 'notes', render: (val: string | null) => val || '—' },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      render: (val: string) => dayjs(val).format('MM/DD/YY h:mm A'),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={4} className="page-title">Price History</Title>
          <Text type="secondary">Track copra price changes over time</Text>
        </div>
        {isAdmin && (
          <Button type="primary" icon={<PlusOutlined />}
            onClick={() => { form.resetFields(); setModalOpen(true); }}
            className="gradient-btn">
            Set Price
          </Button>
        )}
      </div>

      <Row gutter={16} className="section-gap">
        <Col xs={8}>
          <Card className="stat-card-indigo" styles={{ body: { padding: '16px 20px' } }}>
            <Statistic
              title="Current Price"
              value={currentPrice ?? 0}
              precision={2}
              prefix="₱"
              suffix="/ kg"
              valueStyle={{ color: '#6366f1', fontWeight: 700 }}
            />
            {priceChange !== null && (
              <div className="mt-4">
                {priceChange >= 0 ? (
                  <Text className="price-change-up"><RiseOutlined /> +₱{priceChange.toFixed(2)} from previous</Text>
                ) : (
                  <Text className="price-change-down"><FallOutlined /> -₱{Math.abs(priceChange).toFixed(2)} from previous</Text>
                )}
              </div>
            )}
          </Card>
        </Col>
        <Col xs={8}>
          <Card className="stat-card-green" styles={{ body: { padding: '16px 20px' } }}>
            <Statistic title="Highest Price" value={highest} precision={2} prefix="₱" valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
        <Col xs={8}>
          <Card className="stat-card-amber" styles={{ body: { padding: '16px 20px' } }}>
            <Statistic title="Lowest Price" value={lowest} precision={2} prefix="₱" valueStyle={{ color: '#f59e0b' }} />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} className="card-rounded">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={prices}
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (t) => `${t} entries` }}
        />
      </Card>

      <Modal
        title="Set Copra Price"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Card size="small" className="info-card-blue">
          <DollarOutlined className="icon-blue" style={{ marginRight: 8 }} />
          <Text>Set the buying price for copra per kilogram. A new price will be effective from the selected date.</Text>
        </Card>
        <Form form={form} layout="vertical" onFinish={handleSetPrice}>
          <Form.Item
            name="effectiveDate"
            label="Effective Date"
            rules={[{ required: true, message: 'Select a date' }]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%', borderRadius: 8 }} />
          </Form.Item>
          <Form.Item
            name="pricePerKg"
            label="Price per Kg (₱)"
            rules={[{ required: true, message: 'Enter price' }]}
          >
            <InputNumber min={0.01} step={0.5} precision={2} style={{ width: '100%', borderRadius: 8 }} placeholder="e.g. 25.50" />
          </Form.Item>
          <Form.Item name="notes" label="Notes (optional)">
            <Input placeholder="e.g. Market price today" style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit"
                className="gradient-btn-submit">
                Set Price
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
