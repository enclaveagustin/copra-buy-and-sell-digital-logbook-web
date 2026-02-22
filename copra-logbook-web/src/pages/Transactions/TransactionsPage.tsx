import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  InputNumber,
  DatePicker,
  Select,
  Switch,
  Space,
  message,
  Typography,
  Card,
  Tag,
  Row,
  Col,
  Statistic,
  Tooltip,
  Input,
} from 'antd';
import { PlusOutlined, EyeOutlined, ShoppingCartOutlined, DollarOutlined, DownloadOutlined, FilterOutlined, PrinterOutlined } from '@ant-design/icons';
import { transactionsApi, sellersApi, priceHistoryApi } from '../../services/endpoints';
import type { Transaction, Seller, CreateTransactionRequest } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import isBetween from 'dayjs/plugin/isBetween';
import SignatureModal from '../../components/Signature/SignatureModal';
import { exportToCsv } from '../../utils/exportCsv';

dayjs.extend(isBetween);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [selectedTxnId, setSelectedTxnId] = useState<string | null>(null);
  const [hasCredit, setHasCredit] = useState(false);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [sellerFilter, setSellerFilter] = useState<string | undefined>(undefined);
  const [form] = Form.useForm();

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await transactionsApi.getAll();
      setTransactions(data);
    } catch {
      message.error('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
    sellersApi.getAll().then((data) => setSellers(data)).catch(() => {});
    priceHistoryApi.getCurrent().then((r) => setCurrentPrice(r.data.pricePerKg)).catch(() => {});
  }, [fetchTransactions]);

  const openCreate = () => {
    form.resetFields();
    setHasCredit(false);
    setModalOpen(true);
  };

  const handleCreate = async (values: {
    sellerId: string;
    date: dayjs.Dayjs;
    weightKg: number;
    hasCredit: boolean;
    creditAmount?: number;
    notes?: string;
  }) => {
    const req: CreateTransactionRequest = {
      sellerId: values.sellerId,
      date: values.date.format('YYYY-MM-DD'),
      weightKg: values.weightKg,
      hasCredit: values.hasCredit ?? false,
      creditAmount: values.creditAmount,
      notes: values.notes,
    };
    try {
      const { data } = await transactionsApi.create(req);
      message.success(`Transaction created: ₱${data.totalAmount.toFixed(2)}`);
      setModalOpen(false);
      setSelectedTxnId(data.id);
      setSignatureModalOpen(true);
      fetchTransactions();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to create transaction');
    }
  };

  const openSignature = (txnId: string) => {
    setSelectedTxnId(txnId);
    setSignatureModalOpen(true);
  };

  const onSignatureSaved = () => {
    setSignatureModalOpen(false);
    fetchTransactions();
  };

  const printReceipt = (txn: Transaction) => {
    const printWindow = window.open('', '_blank', 'width=400,height=600');
    if (!printWindow) {
      message.error('Please allow popups for this site');
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Transaction Receipt</title>
        <style>
          body { font-family: 'Courier New', monospace; padding: 20px; max-width: 300px; margin: 0 auto; }
          .header { text-align: center; border-bottom: 2px dashed #333; padding-bottom: 10px; margin-bottom: 10px; }
          .title { font-size: 18px; font-weight: bold; }
          .subtitle { font-size: 12px; color: #666; }
          .row { display: flex; justify-content: space-between; margin: 8px 0; }
          .label { color: #666; }
          .value { font-weight: bold; }
          .divider { border-top: 1px dashed #ccc; margin: 10px 0; }
          .total { font-size: 20px; text-align: center; margin: 15px 0; }
          .footer { text-align: center; font-size: 11px; color: #999; margin-top: 20px; border-top: 2px dashed #333; padding-top: 10px; }
          @media print { body { margin: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">COPRA TRANSACTION</div>
          <div class="subtitle">Official Receipt</div>
        </div>
        <div class="row"><span class="label">Date:</span><span class="value">${dayjs(txn.date).format('MMM DD, YYYY')}</span></div>
        <div class="row"><span class="label">Receipt #:</span><span class="value">${txn.id.slice(0, 8).toUpperCase()}</span></div>
        <div class="divider"></div>
        <div class="row"><span class="label">Seller:</span><span class="value">${txn.sellerName}</span></div>
        <div class="row"><span class="label">Weight:</span><span class="value">${txn.weightKg.toFixed(2)} kg</span></div>
        <div class="row"><span class="label">Price/kg:</span><span class="value">₱${txn.pricePerKg.toFixed(2)}</span></div>
        <div class="divider"></div>
        <div class="total">TOTAL: ₱${txn.totalAmount.toFixed(2)}</div>
        ${txn.hasCredit ? '<div style="text-align:center;color:#dc2626;font-weight:bold;">* With Credit/Utang *</div>' : ''}
        ${txn.notes ? `<div class="row"><span class="label">Notes:</span><span class="value">${txn.notes}</span></div>` : ''}
        <div class="footer">
          <div>Thank you for your business!</div>
          <div>${dayjs().format('YYYY-MM-DD HH:mm:ss')}</div>
        </div>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const weightValue = Form.useWatch('weightKg', form);
  const estimatedTotal = currentPrice && weightValue ? currentPrice * weightValue : null;

  // Apply client-side filters
  const filtered = transactions.filter((t) => {
    if (dateRange) {
      const d = dayjs(t.date);
      if (!d.isBetween(dateRange[0].startOf('day'), dateRange[1].endOf('day'), null, '[]')) return false;
    }
    if (sellerFilter && t.sellerName !== sellers.find((s) => s.id === sellerFilter)?.fullName) return false;
    return true;
  });

  const totalWeight = filtered.reduce((s, t) => s + t.weightKg, 0);
  const totalRevenue = filtered.reduce((s, t) => s + t.totalAmount, 0);

  const handleExportCsv = () => {
    exportToCsv(`transactions_${dayjs().format('YYYY-MM-DD')}.csv`, filtered, [
      { key: 'date', header: 'Date', format: (v) => dayjs(v as string).format('YYYY-MM-DD') },
      { key: 'sellerName', header: 'Seller' },
      { key: 'weightKg', header: 'Weight (kg)', format: (v) => (v as number).toFixed(2) },
      { key: 'pricePerKg', header: 'Price/Kg', format: (v) => (v as number).toFixed(2) },
      { key: 'totalAmount', header: 'Total Amount', format: (v) => (v as number).toFixed(2) },
      { key: 'hasCredit', header: 'Has Credit', format: (v) => (v ? 'Yes' : 'No') },
      { key: 'notes', header: 'Notes', format: (v) => (v as string) || '' },
    ]);
    message.success(`Exported ${filtered.length} transactions`);
  };

  const columns: ColumnsType<Transaction> = [
    {
      title: 'Date',
      dataIndex: 'date',
      render: (val: string) => dayjs(val).format('MMM D, YYYY'),
      sorter: (a, b) => dayjs(a.date).unix() - dayjs(b.date).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Seller',
      dataIndex: 'sellerName',
      render: (val: string) => <Text strong>{val}</Text>,
    },
    {
      title: 'Weight (kg)',
      dataIndex: 'weightKg',
      render: (val: number) => val.toFixed(2),
      align: 'right' as const,
    },
    {
      title: 'Price/Kg',
      dataIndex: 'pricePerKg',
      render: (val: number) => `₱${val.toFixed(2)}`,
      align: 'right' as const,
    },
    {
      title: 'Total',
      dataIndex: 'totalAmount',
      render: (val: number) => (
        <Text strong style={{ color: '#6366f1' }}>₱{val.toFixed(2)}</Text>
      ),
      align: 'right' as const,
      sorter: (a, b) => a.totalAmount - b.totalAmount,
    },
    {
      title: 'Credit',
      dataIndex: 'hasCredit',
      render: (val: boolean) =>
        val ? <Tag color="red">With Credit</Tag> : <Tag color="green">No Credit</Tag>,
    },
    {
      title: 'Notes',
      dataIndex: 'notes',
      width: 120,
      ellipsis: true,
      render: (val: string | null) => val ? <Tooltip title={val}><Text type="secondary">{val}</Text></Tooltip> : '-',
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Print Receipt">
            <Button
              type="text"
              icon={<PrinterOutlined />}
              onClick={() => printReceipt(record)}
            />
          </Tooltip>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => openSignature(record.id)}
            size="small"
          >
            {record.signaturePath ? 'View' : 'Sign'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={4} style={{ margin: 0, fontWeight: 700 }}>Transactions</Title>
          <Text type="secondary">Track all copra buy transactions</Text>
        </div>
        <Space>
          <Tooltip title="Export filtered transactions to CSV">
            <Button icon={<DownloadOutlined />} onClick={handleExportCsv} style={{ borderRadius: 8, height: 40 }}>
              Export CSV
            </Button>
          </Tooltip>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
            style={{ borderRadius: 8, height: 40, fontWeight: 600, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}>
            New Transaction
          </Button>
        </Space>
      </div>

      {/* Filters */}
      <Card styles={{ body: { padding: '12px 20px' } }} style={{ borderRadius: 12, marginBottom: 16 }}>
        <Space wrap>
          <FilterOutlined style={{ color: '#9ca3af' }} />
          <RangePicker
            value={dateRange}
            onChange={(vals) => setDateRange(vals as [dayjs.Dayjs, dayjs.Dayjs] | null)}
            style={{ borderRadius: 8 }}
            allowClear
            placeholder={['Start Date', 'End Date']}
          />
          <Select
            placeholder="Filter by seller"
            allowClear
            style={{ width: 200, borderRadius: 8 }}
            value={sellerFilter}
            onChange={setSellerFilter}
            showSearch
            optionFilterProp="label"
            options={sellers.map((s) => ({ value: s.id, label: s.fullName }))}
          />
          {(dateRange || sellerFilter) && (
            <Button type="link" onClick={() => { setDateRange(null); setSellerFilter(undefined); }}>
              Clear Filters
            </Button>
          )}
          <Text type="secondary" style={{ fontSize: 12 }}>
            Showing {filtered.length} of {transactions.length} transactions
          </Text>
        </Space>
      </Card>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #6366f1' }}>
            <Statistic title="Filtered Transactions" value={filtered.length} prefix={<ShoppingCartOutlined style={{ color: '#6366f1' }} />} />
          </Card>
        </Col>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #10b981' }}>
            <Statistic title="Total Weight" value={totalWeight} precision={2} suffix="kg" valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} style={{ borderRadius: 12, borderLeft: '4px solid #f59e0b' }}>
            <Statistic title="Total Revenue" value={totalRevenue} precision={2} prefix="₱" valueStyle={{ color: '#f59e0b' }} />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} style={{ borderRadius: 12 }}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filtered}
          loading={loading}
          pagination={{ pageSize: 15, showSizeChanger: true, showTotal: (t) => `${t} transactions` }}
          summary={(data) => {
            const tw = data.reduce((s, r) => s + r.weightKg, 0);
            const ta = data.reduce((s, r) => s + r.totalAmount, 0);
            return (
              <Table.Summary.Row style={{ background: '#fafafa' }}>
                <Table.Summary.Cell index={0} colSpan={2}>
                  <strong>Page Total</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} align="right">
                  <strong>{tw.toFixed(2)}</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={3} />
                <Table.Summary.Cell index={4} align="right">
                  <strong style={{ color: '#6366f1' }}>₱{ta.toFixed(2)}</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={5} colSpan={2} />
              </Table.Summary.Row>
            );
          }}
        />
      </Card>

      {/* Create Transaction Modal */}
      <Modal
        title="New Transaction"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
        width={500}
      >
        {currentPrice && (
          <Card size="small" style={{ marginBottom: 16, background: '#f0f9ff', borderColor: '#bae6fd', borderRadius: 10 }}>
            <DollarOutlined style={{ color: '#0284c7', marginRight: 8 }} />
            <Text>Current price: <Text strong>₱{currentPrice.toFixed(2)} / kg</Text></Text>
          </Card>
        )}
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item
            name="sellerId"
            label="Seller"
            rules={[{ required: true, message: 'Select a seller' }]}
          >
            <Select
              showSearch
              placeholder="Select seller"
              optionFilterProp="label"
              options={sellers.map((s) => ({ value: s.id, label: s.fullName }))}
              style={{ borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item
            name="date"
            label="Transaction Date"
            rules={[{ required: true }]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%', borderRadius: 8 }} />
          </Form.Item>
          <Form.Item
            name="weightKg"
            label="Weight (kg)"
            rules={[{ required: true, message: 'Enter weight' }]}
          >
            <InputNumber min={0.01} step={0.5} precision={2} style={{ width: '100%', borderRadius: 8 }} placeholder="e.g. 100.5" />
          </Form.Item>

          {estimatedTotal && (
            <Card size="small" style={{ marginBottom: 16, background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)', border: 'none', borderRadius: 10 }}>
              <Text strong style={{ color: '#059669', fontSize: 16 }}>Estimated Total: ₱{estimatedTotal.toFixed(2)}</Text>
            </Card>
          )}

          <Form.Item name="hasCredit" label="Has Credit (Utang)?" valuePropName="checked">
            <Switch onChange={setHasCredit} />
          </Form.Item>

          {hasCredit && (
            <Form.Item
              name="creditAmount"
              label="Credit Amount (₱)"
              rules={[{ required: true, message: 'Enter credit amount' }]}
            >
              <InputNumber min={0.01} precision={2} style={{ width: '100%', borderRadius: 8 }} placeholder="Amount to borrow" />
            </Form.Item>
          )}

          <Form.Item name="notes" label="Notes (optional)">
            <Input.TextArea rows={2} placeholder="Any remarks or notes for this transaction" style={{ borderRadius: 8 }} />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit"
                style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}>
                Create Transaction
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Signature Modal */}
      {selectedTxnId && (
        <SignatureModal
          transactionId={selectedTxnId}
          open={signatureModalOpen}
          onClose={() => setSignatureModalOpen(false)}
          onSaved={onSignatureSaved}
        />
      )}
    </div>
  );
}
