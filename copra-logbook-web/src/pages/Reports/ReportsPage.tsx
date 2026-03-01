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
      icon: <ShoppingCartOutlined className="report-icon-lg icon-indigo" />,
      title: 'Purchase Summary',
      description: 'All purchases with seller details, weights, prices, and grand totals.',
    },
    {
      key: 'credits',
      icon: <CreditCardOutlined className="report-icon-lg icon-amber" />,
      title: 'Credits / Utang Report',
      description: 'All credits with interest breakdown, payment history, and outstanding balances.',
    },
    {
      key: 'inventory',
      icon: <BarChartOutlined className="report-icon-lg icon-green" />,
      title: 'Inventory Summary',
      description: 'Daily inventory aggregation: weight purchased, revenue, and transaction counts.',
    },
  ];

  return (
    <div>
      <div className="page-header-wrap">
        <div>
          <Title level={4} className="page-title">Reports</Title>
          <Text type="secondary">Generate and download PDF or Excel reports for your records</Text>
        </div>
        <Space wrap>
          <CalendarOutlined className="icon-indigo" />
          <RangePicker
            value={dateRange as [Dayjs, Dayjs] | undefined}
            onChange={(v) => setDateRange(v as [Dayjs | null, Dayjs | null] | null)}
            style={{ borderRadius: 8 }}
            placeholder={['From date', 'To date']}
            allowClear
            format="MM/DD/YY"
          />
          <Button size="small" onClick={() => setPreset('today')}>Today</Button>
          <Button size="small" onClick={() => setPreset('week')}>This Week</Button>
          <Button size="small" onClick={() => setPreset('month')}>This Month</Button>
          <Button size="small" onClick={() => setPreset('year')}>This Year</Button>
        </Space>
      </div>

      {dateRange?.[0] && dateRange?.[1] && (
        <Card size="small" className="report-date-card">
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
                className={`report-card report-card-${report.key}`}
                styles={{ body: { padding: 24, display: 'flex', flexDirection: 'column', height: '100%' } }}
              >
                <div className={`report-icon-container report-icon-bg-${report.key === 'transactions' ? 'indigo' : report.key === 'credits' ? 'amber' : 'green'}`}>
                  {report.icon}
                </div>
                <Title level={5} className="mb-4">{report.title}</Title>
                <Paragraph type="secondary" className="flex-1">{report.description}</Paragraph>
                <Space className="mt-12">
                  <Button
                    icon={downloading === pdfKey ? <Spin size="small" /> : <FilePdfOutlined />}
                    onClick={() => downloadReport('pdf', report.key)}
                    disabled={downloading !== null}
                    className="btn-rounded-sm"
                    type="primary"
                    ghost
                  >
                    PDF
                  </Button>
                  <Button
                    icon={downloading === excelKey ? <Spin size="small" /> : <FileExcelOutlined />}
                    onClick={() => downloadReport('excel', report.key)}
                    disabled={downloading !== null}
                    className="btn-rounded-sm btn-excel"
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
