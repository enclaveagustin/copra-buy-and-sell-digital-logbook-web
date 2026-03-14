import { useEffect, useState } from 'react';
import { Row, Col, DatePicker, Space, Typography, Card, Statistic, message, Spin, Table, Tag } from 'antd';
import {
  ShoppingCartOutlined,
  DollarOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { inventoryApi, transactionsApi } from '../../services/endpoints';
import type { InventorySummary, Transaction } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

export default function InventoryPage() {
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [summaryData, txnData] = await Promise.allSettled([
          inventoryApi.getSummary('daily', selectedDate.format('YYYY-MM-DD')),
          transactionsApi.getAll(),
        ]);
        if (summaryData.status === 'fulfilled') setSummary(summaryData.value);
        if (txnData.status === 'fulfilled') setTransactions(txnData.value);
      } catch {
        message.error('Failed to load inventory');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedDate]);

  // Compute weekly & monthly from client-side transactions
  const weekStart = selectedDate.startOf('week');
  const weekEnd = selectedDate.endOf('week');
  const monthStart = selectedDate.startOf('month');
  const monthEnd = selectedDate.endOf('month');

  const weeklyTxns = transactions.filter((t) => {
    const d = dayjs(t.date);
    return d.isAfter(weekStart.subtract(1, 'day')) && d.isBefore(weekEnd.add(1, 'day'));
  });
  const monthlyTxns = transactions.filter((t) => {
    const d = dayjs(t.date);
    return d.isAfter(monthStart.subtract(1, 'day')) && d.isBefore(monthEnd.add(1, 'day'));
  });

  const weeklyWeight = weeklyTxns.reduce((s, t) => s + t.weightKg, 0);
  const weeklyAmount = weeklyTxns.reduce((s, t) => s + t.totalAmount, 0);
  const monthlyWeight = monthlyTxns.reduce((s, t) => s + t.weightKg, 0);
  const monthlyAmount = monthlyTxns.reduce((s, t) => s + t.totalAmount, 0);
  const allWeight = transactions.reduce((s, t) => s + t.weightKg, 0);
  const allAmount = transactions.reduce((s, t) => s + t.totalAmount, 0);

  // Daily transactions for the selected date
  const dailyTxns = transactions.filter((t) => dayjs(t.date).isSame(selectedDate, 'day'));

  const txnColumns: ColumnsType<Transaction> = [
    { title: 'Date', dataIndex: 'date', render: (v: string) => dayjs(v).format('MM/DD/YY'), sorter: (a, b) => dayjs(a.date).unix() - dayjs(b.date).unix() },
    { title: 'Seller', dataIndex: 'sellerName', render: (v: string) => <Text strong>{v}</Text> },
    { title: 'Sacks', dataIndex: 'numberOfSacks', render: (v: number) => v > 0 ? v : '-', align: 'right' as const },
    { title: 'Net Wt (kg)', dataIndex: 'weightKg', render: (v: number) => v.toFixed(2), align: 'right' as const },
    { title: 'Price/Kg', dataIndex: 'pricePerKg', render: (v: number) => `₱${v.toFixed(2)}`, align: 'right' as const },
    { title: 'Total', dataIndex: 'totalAmount', render: (v: number) => <Text strong style={{ color: '#6366f1' }}>₱{v.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</Text>, align: 'right' as const },
    { title: 'Credit', dataIndex: 'hasCredit', render: (v: boolean) => v ? <Tag color="red">C.A.</Tag> : <Tag color="green">No</Tag> },
  ];

  if (loading && !summary) {
    return <div className="spinner-center"><Spin size="large" /></div>;
  }

  return (
    <div>
      <div className="page-header-lg">
        <div>
          <Title level={3} className="page-title">Inventory Summary</Title>
          <Text type="secondary">Overview of copra purchases and revenue</Text>
        </div>
        <Space>
          <Text type="secondary">Select date:</Text>
          <DatePicker value={selectedDate} onChange={(d) => d && setSelectedDate(d)} allowClear={false} format="MM/DD/YY" />
        </Space>
      </div>

      {/* Daily Summary */}
      <Title level={5} style={{ marginBottom: 12 }}>📅 Daily — {selectedDate.format('MMMM D, YYYY')}</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card className="stat-card-indigo" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title="Total Weight"
              value={summary?.totalWeightKg ?? 0}
              precision={2}
              suffix="kg"
              prefix={<InboxOutlined className="icon-indigo" />}
              valueStyle={{ fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stat-card-green" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title="Total Revenue"
              value={summary?.totalAmount ?? 0}
              precision={2}
              prefix={<span><DollarOutlined className="icon-green" /> ₱</span>}
              valueStyle={{ fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stat-card-amber" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title="Purchases"
              value={summary?.transactionCount ?? 0}
              prefix={<ShoppingCartOutlined className="icon-amber" />}
              valueStyle={{ fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Weekly Summary */}
      <Title level={5} className="section-mt-lg">📆 Weekly — {weekStart.format('MMM D')} to {weekEnd.format('MMM D, YYYY')}</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card className="card-rounded" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Weight" value={weeklyWeight} precision={2} suffix="kg" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="card-rounded" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Revenue" value={weeklyAmount} precision={2} prefix="₱" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="card-rounded" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Purchases" value={weeklyTxns.length} valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      {/* Monthly Summary */}
      <Title level={5} className="section-mt-lg">🗓️ Monthly — {monthStart.format('MMMM YYYY')}</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card className="card-rounded" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Weight" value={monthlyWeight} precision={2} suffix="kg" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="card-rounded" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Revenue" value={monthlyAmount} precision={2} prefix="₱" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="card-rounded" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Purchases" value={monthlyTxns.length} valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      {/* All-Time Summary */}
      <Title level={5} className="section-mt-lg">📊 All-Time Totals</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card className="gradient-card-purple" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title={<Text className="text-white-85">Total Weight</Text>} value={allWeight} precision={2} suffix="kg" valueStyle={{ color: '#fff', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="gradient-card-pink" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title={<Text className="text-white-85">Total Revenue</Text>} value={allAmount} precision={2} prefix="₱" valueStyle={{ color: '#fff', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="gradient-card-cyan" styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title={<Text className="text-white-85">Total Purchases</Text>} value={transactions.length} valueStyle={{ color: '#fff', fontWeight: 700 }} />
          </Card>
        </Col>
      </Row>

      {/* Daily Transactions Table */}
      <Title level={5} className="section-mt-lg">📋 Transactions — {selectedDate.format('MMMM D, YYYY')}</Title>
      <Card className="card-rounded">
        <Table<Transaction>
          rowKey="id"
          columns={txnColumns}
          dataSource={dailyTxns}
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (t) => `${t} transactions` }}
          size="small"
          summary={(data) => {
            const tw = data.reduce((s, r) => s + r.weightKg, 0);
            const ta = data.reduce((s, r) => s + r.totalAmount, 0);
            return (
              <Table.Summary.Row style={{ background: '#fafafa', fontWeight: 'bold' }}>
                <Table.Summary.Cell index={0} colSpan={3}>Total</Table.Summary.Cell>
                <Table.Summary.Cell index={3} align="right">{tw.toFixed(2)}</Table.Summary.Cell>
                <Table.Summary.Cell index={4} />
                <Table.Summary.Cell index={5} align="right">₱{ta.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</Table.Summary.Cell>
                <Table.Summary.Cell index={6} />
              </Table.Summary.Row>
            );
          }}
        />
      </Card>
    </div>
  );
}
