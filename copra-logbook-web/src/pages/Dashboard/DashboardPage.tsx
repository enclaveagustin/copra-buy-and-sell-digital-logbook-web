import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col, Card, Statistic, Typography, Spin, message, Table, Tag, Space, Button, Modal, Form, InputNumber, DatePicker, Tooltip, Input } from 'antd';
import {
  TeamOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  WarningOutlined,
  ArrowUpOutlined,
  RiseOutlined,
  PlusOutlined,
  UserAddOutlined,
  FileTextOutlined,
  EditOutlined,
  CloudDownloadOutlined,
} from '@ant-design/icons';
import { sellersApi, transactionsApi, creditsApi, priceHistoryApi, backupApi } from '../../services/endpoints';
import { useAuth } from '../../context/AuthContext';
import type { PriceHistory, Credit, Transaction } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

interface DashboardStats {
  sellerCount: number;
  transactionCount: number;
  unpaidCredits: number;
  totalOutstanding: number;
  currentPrice: number | null;
  todayWeight: number;
  todayRevenue: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentTxns, setRecentTxns] = useState<Transaction[]>([]);
  const [unpaidList, setUnpaidList] = useState<Credit[]>([]);
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceForm] = Form.useForm();
  const navigate = useNavigate();
  const { fullName, isAdmin } = useAuth();

  const fetchStats = async () => {
    try {
      const [sellers, transactions, unpaidCredits, partialCredits, priceRes] = await Promise.allSettled([
          sellersApi.getAll(),
          transactionsApi.getAll(),
          creditsApi.getAll('Unpaid'),
          creditsApi.getAll('Partial'),
          priceHistoryApi.getCurrent(),
        ]);

        const sellerArr = sellers.status === 'fulfilled' ? sellers.value : [];
        const txnArr = transactions.status === 'fulfilled' ? transactions.value : [];
        const unpaid: Credit[] = unpaidCredits.status === 'fulfilled' ? unpaidCredits.value : [];
        const partial: Credit[] = partialCredits.status === 'fulfilled' ? partialCredits.value : [];
        const price: PriceHistory | null =
          priceRes.status === 'fulfilled' ? priceRes.value.data : null;

        const allUnpaid = [...unpaid, ...partial];
        const today = dayjs().format('YYYY-MM-DD');
        const todayTxns = txnArr.filter((t) => dayjs(t.date).format('YYYY-MM-DD') === today);

        setStats({
          sellerCount: sellerArr.length,
          transactionCount: txnArr.length,
          unpaidCredits: allUnpaid.length,
          totalOutstanding: allUnpaid.reduce((sum, c) => sum + c.balanceRemaining, 0),
          currentPrice: price?.pricePerKg ?? null,
          todayWeight: todayTxns.reduce((s, t) => s + t.weightKg, 0),
          todayRevenue: todayTxns.reduce((s, t) => s + t.totalAmount, 0),
        });

        setRecentTxns(txnArr.slice(0, 5));
        setUnpaidList(allUnpaid.slice(0, 5));
      } catch {
        message.error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    fetchStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePriceUpdate = async (values: { pricePerKg: number; effectiveDate: dayjs.Dayjs; notes?: string }) => {
    try {
      await priceHistoryApi.setPrice({
        pricePerKg: values.pricePerKg,
        effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
        notes: values.notes,
      });
      message.success(`Price updated to ₱${values.pricePerKg.toFixed(2)} / kg`);
      setPriceModalOpen(false);
      priceForm.resetFields();
      fetchStats(); // Refresh stats
    } catch {
      message.error('Failed to update price');
    }
  };

  const openPriceModal = () => {
    priceForm.setFieldsValue({
      pricePerKg: stats?.currentPrice || 0,
      effectiveDate: dayjs(),
    });
    setPriceModalOpen(true);
  };

  if (loading) {
    return (
      <div className="spinner-center">
        <Spin size="large" />
      </div>
    );
  }

  const recentCols: ColumnsType<Transaction> = [
    { title: 'Date', dataIndex: 'date', render: (v: string) => dayjs(v).format('MM/DD/YY') },
    { title: 'Seller', dataIndex: 'sellerName', ellipsis: true },
    { title: 'Weight', dataIndex: 'weightKg', render: (v: number) => `${v.toFixed(1)} kg`, align: 'right' },
    { title: 'Total', dataIndex: 'totalAmount', render: (v: number) => `₱${v.toFixed(2)}`, align: 'right' },
  ];

  const creditCols: ColumnsType<Credit> = [
    { title: 'Seller', dataIndex: 'sellerName', ellipsis: true },
    { title: 'Balance', dataIndex: 'balanceRemaining', render: (v: number) => <Text type="danger">₱{v.toFixed(2)}</Text>, align: 'right' },
    { title: 'Status', dataIndex: 'status', render: (v: string) => <Tag color={v === 'Unpaid' ? 'red' : 'orange'}>{v}</Tag> },
  ];

  return (
    <div>
      <div className="page-header-lg">
        <div>
          <Title level={3} className="page-title">Welcome back, {fullName || 'User'}!</Title>
          <Text type="secondary">{dayjs().format('dddd, MM/DD/YY')}</Text>
        </div>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/transactions')}>
            New Purchase
          </Button>
          <Button icon={<UserAddOutlined />} onClick={() => navigate('/sellers')}>
            Add Seller
          </Button>
          <Button icon={<FileTextOutlined />} onClick={() => navigate('/reports')}>
            Reports
          </Button>
          {isAdmin && (
            <Tooltip title="Download database backup">
              <Button
                icon={<CloudDownloadOutlined />}
                onClick={async () => {
                  try {
                    await backupApi.download();
                    message.success('Backup downloaded');
                  } catch {
                    message.error('Backup failed');
                  }
                }}
              >
                Backup
              </Button>
            </Tooltip>
          )}
        </Space>
      </div>

      {/* KPI Cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            className="stat-card-indigo"
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" className="text-sm">Registered Sellers</Text>}
              value={stats?.sellerCount ?? 0}
              prefix={<TeamOutlined className="icon-indigo" />}
              valueStyle={{ color: '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            className="stat-card-green"
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" className="text-sm">Total Purchases</Text>}
              value={stats?.transactionCount ?? 0}
              prefix={<ShoppingCartOutlined className="icon-green" />}
              valueStyle={{ color: '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            className="stat-card-amber"
            style={{ position: 'relative' }}
            styles={{ body: { padding: '20px 24px' } }}
            onClick={isAdmin ? openPriceModal : undefined}
          >
            {isAdmin && (
              <Tooltip title="Click to update price">
                <EditOutlined className="price-edit-icon" />
              </Tooltip>
            )}
            <Statistic
              title={<Text type="secondary" className="text-sm">Current Price / Kg</Text>}
              value={stats?.currentPrice ?? 0}
              precision={2}
              prefix={<DollarOutlined className="icon-amber" />}
              suffix="₱"
              valueStyle={{ color: '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            className={`card-rounded`}
            style={{ borderLeft: `4px solid ${(stats?.unpaidCredits ?? 0) > 0 ? '#ef4444' : '#10b981'}` }}
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" className="text-sm">Unpaid Credits</Text>}
              value={stats?.unpaidCredits ?? 0}
              prefix={<WarningOutlined style={{ color: (stats?.unpaidCredits ?? 0) > 0 ? '#ef4444' : '#10b981' }} />}
              valueStyle={{ color: (stats?.unpaidCredits ?? 0) > 0 ? '#ef4444' : '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Today's Summary + Outstanding */}
      <Row gutter={[16, 16]} className="section-gap-sm" style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} xl={6}>
          <Card className="gradient-card-purple" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title={<Text className="text-white-85 text-sm">Today's Weight</Text>}
              value={stats?.todayWeight ?? 0}
              precision={1}
              suffix="kg"
              prefix={<ArrowUpOutlined />}
              valueStyle={{ color: '#fff', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card className="gradient-card-pink" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title={<Text className="text-white-85 text-sm">Today's Revenue</Text>}
              value={stats?.todayRevenue ?? 0}
              precision={2}
              prefix={<RiseOutlined />}
              suffix="₱"
              valueStyle={{ color: '#fff', fontWeight: 700 }}
            />
          </Card>
        </Col>
        {(stats?.totalOutstanding ?? 0) > 0 && (
          <Col xs={24} sm={12} xl={6}>
            <Card className="gradient-card-sunset" styles={{ body: { padding: '20px 24px' } }}>
              <Statistic
                title={<Text className="text-white-85 text-sm">Total Outstanding</Text>}
                value={stats?.totalOutstanding ?? 0}
                precision={2}
                prefix="₱"
                valueStyle={{ color: '#fff', fontWeight: 700 }}
              />
            </Card>
          </Col>
        )}
      </Row>

      {/* Recent Tables */}
      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={14}>
          <Card
            title={<Space><ShoppingCartOutlined /> Recent Purchases</Space>}
            extra={<Button type="link" onClick={() => navigate('/transactions')}>View All</Button>}
            className="card-rounded"
            styles={{ body: { padding: 0 } }}
          >
            <Table
              rowKey="id"
              columns={recentCols}
              dataSource={recentTxns}
              pagination={false}
              size="small"
              locale={{ emptyText: 'No purchases yet' }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card
            title={<Space><WarningOutlined className="icon-red" /> Unpaid Credits</Space>}
            extra={<Button type="link" onClick={() => navigate('/credits')}>View All</Button>}
            className="card-rounded"
            styles={{ body: { padding: 0 } }}
          >
            <Table
              rowKey="id"
              columns={creditCols}
              dataSource={unpaidList}
              pagination={false}
              size="small"
              locale={{ emptyText: 'No unpaid credits' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Quick Price Update Modal (Admin only) */}
      <Modal
        title="Update Current Price"
        open={priceModalOpen}
        onCancel={() => setPriceModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={priceForm} layout="vertical" onFinish={handlePriceUpdate}>
          <Form.Item
            name="pricePerKg"
            label="New Price per Kg (₱)"
            rules={[{ required: true, message: 'Enter new price' }]}
          >
            <InputNumber
              min={0.01}
              precision={2}
              style={{ width: '100%' }}
              placeholder="e.g. 28.50"
              prefix="₱"
            />
          </Form.Item>
          <Form.Item
            name="effectiveDate"
            label="Effective Date"
            rules={[{ required: true }]}
          >
            <DatePicker style={{ width: '100%' }} format="MM/DD/YY" />
          </Form.Item>
          <Form.Item name="notes" label="Notes (optional)">
            <Input.TextArea rows={2} placeholder="Reason for price change" />
          </Form.Item>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setPriceModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit">
                Update Price
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
