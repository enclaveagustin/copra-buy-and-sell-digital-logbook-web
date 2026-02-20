import { useEffect, useState } from 'react';
import { Row, Col, DatePicker, Space, Typography, Card, Statistic, message, Spin } from 'antd';
import {
  ShoppingCartOutlined,
  DollarOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { inventoryApi, transactionsApi } from '../../services/endpoints';
import type { InventorySummary, Transaction } from '../../types';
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

  if (loading && !summary) {
    return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Inventory Summary</Title>
          <Text type="secondary">Overview of copra purchases and revenue</Text>
        </div>
        <Space>
          <Text type="secondary">Select date:</Text>
          <DatePicker value={selectedDate} onChange={(d) => d && setSelectedDate(d)} allowClear={false} />
        </Space>
      </div>

      {/* Daily Summary */}
      <Title level={5} style={{ marginBottom: 12 }}>📅 Daily — {selectedDate.format('MMMM D, YYYY')}</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12, borderLeft: '4px solid #6366f1' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title="Total Weight"
              value={summary?.totalWeightKg ?? 0}
              precision={2}
              suffix="kg"
              prefix={<InboxOutlined style={{ color: '#6366f1' }} />}
              valueStyle={{ fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12, borderLeft: '4px solid #10b981' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title="Total Revenue"
              value={summary?.totalAmount ?? 0}
              precision={2}
              prefix={<span><DollarOutlined style={{ color: '#10b981' }} /> ₱</span>}
              valueStyle={{ fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12, borderLeft: '4px solid #f59e0b' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic
              title="Transactions"
              value={summary?.transactionCount ?? 0}
              prefix={<ShoppingCartOutlined style={{ color: '#f59e0b' }} />}
              valueStyle={{ fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Weekly Summary */}
      <Title level={5} style={{ marginTop: 24, marginBottom: 12 }}>📆 Weekly — {weekStart.format('MMM D')} to {weekEnd.format('MMM D, YYYY')}</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Weight" value={weeklyWeight} precision={2} suffix="kg" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Revenue" value={weeklyAmount} precision={2} prefix="₱" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Transactions" value={weeklyTxns.length} valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      {/* Monthly Summary */}
      <Title level={5} style={{ marginTop: 24, marginBottom: 12 }}>🗓️ Monthly — {monthStart.format('MMMM YYYY')}</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Weight" value={monthlyWeight} precision={2} suffix="kg" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Revenue" value={monthlyAmount} precision={2} prefix="₱" valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title="Transactions" value={monthlyTxns.length} valueStyle={{ fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      {/* All-Time Summary */}
      <Title level={5} style={{ marginTop: 24, marginBottom: 12 }}>📊 All-Time Totals</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title={<Text style={{ color: 'rgba(255,255,255,0.85)' }}>Total Weight</Text>} value={allWeight} precision={2} suffix="kg" valueStyle={{ color: '#fff', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title={<Text style={{ color: 'rgba(255,255,255,0.85)' }}>Total Revenue</Text>} value={allAmount} precision={2} prefix="₱" valueStyle={{ color: '#fff', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }} styles={{ body: { padding: '20px 24px' } }}>
            <Statistic title={<Text style={{ color: 'rgba(255,255,255,0.85)' }}>Total Transactions</Text>} value={transactions.length} valueStyle={{ color: '#fff', fontWeight: 700 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
