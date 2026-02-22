import { useState } from 'react';
import { Typography, Card, Space, Button, message, Row, Col, DatePicker, Spin } from 'antd';
import { FilePdfOutlined, FileExcelOutlined, ShoppingCartOutlined, CreditCardOutlined, BarChartOutlined, CalendarOutlined } from '@ant-design/icons';
import api from '../../services/api';
import dayjs, { type Dayjs } from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  // Quick date range presets
  const setPreset = (preset: 'today' | 'week' | 'month' | 'year') => {
    const now = dayjs();
    switch (preset) {
      case 'today':
        setDateRange([now.startOf('day'), now.endOf('day')]);
        break;
      case 'week':
        setDateRange([now.startOf('week'), now.endOf('week')]);
        break;
      case 'month':
        setDateRange([now.startOf('month'), now.endOf('month')]);
        break;
      case 'year':
        setDateRange([now.startOf('year'), now.endOf('year')]);
        break;
    }
  };

  const downloadReport = async (type: 'pdf' | 'excel', reportName: string) => {
    const key = `${reportName}-${type}`;
    setDownloading(key);
    try {
      const params: Record<string, string> = { format: type };
      if (dateRange?.[0]) params.from = dateRange[0].format('YYYY-MM-DD');
      if (dateRange?.[1]) params.to = dateRange[1].format('YYYY-MM-DD');

      const response = await api.get(`/reports/${reportName}`, {
        responseType: 'blob',
        params,
      });
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportName}-report.${type === 'pdf' ? 'pdf' : 'xlsx'}`;
      a.click();
      window.URL.revokeObjectURL(url);
      message.success(`${reportName} ${type.toUpperCase()} downloaded`);
    } catch {
      message.error(`Failed to download ${reportName} report`);
    } finally {
      setDownloading(null);
    }
  };

  const reports = [
    {
      key: 'transactions',
      icon: <ShoppingCartOutlined style={{ fontSize: 28, color: '#6366f1' }} />,
      title: 'Transaction Summary',
      description: 'All transactions with seller details, weights, prices, and grand totals.',
      color: '#6366f1',
    },
    {
      key: 'credits',
      icon: <CreditCardOutlined style={{ fontSize: 28, color: '#f59e0b' }} />,
      title: 'Credits / Utang Report',
      description: 'All credits with interest breakdown, payment history, and outstanding balances.',
      color: '#f59e0b',
    },
    {
      key: 'inventory',
      icon: <BarChartOutlined style={{ fontSize: 28, color: '#10b981' }} />,
      title: 'Inventory Summary',
      description: 'Daily inventory aggregation: weight purchased, revenue, and transaction counts.',
      color: '#10b981',
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={4} style={{ margin: 0, fontWeight: 700 }}>Reports</Title>
          <Text type="secondary">Generate and download PDF or Excel reports for your records</Text>
        </div>
        <Space wrap>
          <CalendarOutlined style={{ color: '#6366f1' }} />
          <RangePicker
            value={dateRange as [Dayjs, Dayjs] | undefined}
            onChange={(v) => setDateRange(v as [Dayjs | null, Dayjs | null] | null)}
            style={{ borderRadius: 8 }}
            placeholder={['From date', 'To date']}
            allowClear
          />
          <Button size="small" onClick={() => setPreset('today')}>Today</Button>
          <Button size="small" onClick={() => setPreset('week')}>This Week</Button>
          <Button size="small" onClick={() => setPreset('month')}>This Month</Button>
          <Button size="small" onClick={() => setPreset('year')}>This Year</Button>
        </Space>
      </div>

      {dateRange?.[0] && dateRange?.[1] && (
        <Card size="small" style={{ marginBottom: 16, borderRadius: 10, background: '#f0f5ff', border: '1px solid #d6e4ff' }}>
          <Text>Filtering reports from <strong>{dateRange[0].format('MMM DD, YYYY')}</strong> to <strong>{dateRange[1].format('MMM DD, YYYY')}</strong></Text>
          <Button type="link" size="small" onClick={() => setDateRange(null)}>Clear</Button>
        </Card>
      )}

      <Row gutter={[20, 20]}>
        {reports.map((report) => {
          const pdfKey = `${report.key}-pdf`;
          const excelKey = `${report.key}-excel`;
          return (
            <Col xs={24} md={8} key={report.key}>
              <Card
                style={{ borderRadius: 12, borderTop: `3px solid ${report.color}`, height: '100%' }}
                styles={{ body: { padding: 24, display: 'flex', flexDirection: 'column', height: '100%' } }}
              >
                <div style={{
                  width: 56, height: 56, borderRadius: 14,
                  background: `${report.color}10`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  marginBottom: 16,
                }}>
                  {report.icon}
                </div>
                <Title level={5} style={{ marginBottom: 4 }}>{report.title}</Title>
                <Paragraph type="secondary" style={{ flex: 1 }}>{report.description}</Paragraph>
                <Space style={{ marginTop: 12 }}>
                  <Button
                    icon={downloading === pdfKey ? <Spin size="small" /> : <FilePdfOutlined />}
                    onClick={() => downloadReport('pdf', report.key)}
                    disabled={downloading !== null}
                    style={{ borderRadius: 8, fontWeight: 600 }}
                    type="primary"
                    ghost
                  >
                    PDF
                  </Button>
                  <Button
                    icon={downloading === excelKey ? <Spin size="small" /> : <FileExcelOutlined />}
                    onClick={() => downloadReport('excel', report.key)}
                    disabled={downloading !== null}
                    style={{ borderRadius: 8, fontWeight: 600, borderColor: '#10b981', color: '#10b981' }}
                  >
                    Excel
                  </Button>
                </Space>
              </Card>
            </Col>
          );
        })}
      </Row>
    </div>
  );
}
