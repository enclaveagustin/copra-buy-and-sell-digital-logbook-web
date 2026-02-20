import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col, Card, Statistic, Typography, Spin, message, Table, Tag, Space, Button } from 'antd';
import {
  TeamOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  WarningOutlined,
  ArrowUpOutlined,
  RiseOutlined,
} from '@ant-design/icons';
import { sellersApi, transactionsApi, creditsApi, priceHistoryApi } from '../../services/endpoints';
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
  const navigate = useNavigate();

  useEffect(() => {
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
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const recentCols: ColumnsType<Transaction> = [
    { title: 'Date', dataIndex: 'date', render: (v: string) => dayjs(v).format('MMM D') },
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
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0 }}>Dashboard</Title>
        <Text type="secondary">{dayjs().format('dddd, MMMM D, YYYY')}</Text>
      </div>

      {/* KPI Cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            style={{ borderRadius: 12, borderLeft: '4px solid #6366f1' }}
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 13 }}>Registered Sellers</Text>}
              value={stats?.sellerCount ?? 0}
              prefix={<TeamOutlined style={{ color: '#6366f1' }} />}
              valueStyle={{ color: '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            style={{ borderRadius: 12, borderLeft: '4px solid #10b981' }}
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 13 }}>Total Transactions</Text>}
              value={stats?.transactionCount ?? 0}
              prefix={<ShoppingCartOutlined style={{ color: '#10b981' }} />}
              valueStyle={{ color: '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            style={{ borderRadius: 12, borderLeft: '4px solid #f59e0b' }}
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 13 }}>Current Price / Kg</Text>}
              value={stats?.currentPrice ?? 0}
              precision={2}
              prefix={<DollarOutlined style={{ color: '#f59e0b' }} />}
              suffix="₱"
              valueStyle={{ color: '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card
            hoverable
            style={{ borderRadius: 12, borderLeft: `4px solid ${(stats?.unpaidCredits ?? 0) > 0 ? '#ef4444' : '#10b981'}` }}
            styles={{ body: { padding: '20px 24px' } }}
          >
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 13 }}>Unpaid Credits</Text>}
              value={stats?.unpaidCredits ?? 0}
              prefix={<WarningOutlined style={{ color: (stats?.unpaidCredits ?? 0) > 0 ? '#ef4444' : '#10b981' }} />}
              valueStyle={{ color: (stats?.unpaidCredits ?? 0) > 0 ? '#ef4444' : '#1f2937', fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Today's Summary + Outstanding */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} xl={6}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title={<Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>Today's Weight</Text>}
              value={stats?.todayWeight ?? 0}
              precision={1}
              suffix="kg"
              prefix={<ArrowUpOutlined />}
              valueStyle={{ color: '#fff', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title={<Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>Today's Revenue</Text>}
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
            <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' }} styles={{ body: { padding: '20px 24px' } }}>
              <Statistic
                title={<Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>Total Outstanding</Text>}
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
            title={<Space><ShoppingCartOutlined /> Recent Transactions</Space>}
            extra={<Button type="link" onClick={() => navigate('/transactions')}>View All</Button>}
            style={{ borderRadius: 12 }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              rowKey="id"
              columns={recentCols}
              dataSource={recentTxns}
              pagination={false}
              size="small"
              locale={{ emptyText: 'No transactions yet' }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card
            title={<Space><WarningOutlined style={{ color: '#ef4444' }} /> Unpaid Credits</Space>}
            extra={<Button type="link" onClick={() => navigate('/credits')}>View All</Button>}
            style={{ borderRadius: 12 }}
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
    </div>
  );
}
