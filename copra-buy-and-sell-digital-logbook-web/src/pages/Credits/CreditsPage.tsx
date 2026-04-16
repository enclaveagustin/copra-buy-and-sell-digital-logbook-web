import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Select,
  Modal,
  Form,
  InputNumber,
  DatePicker,
  Space,
  message,
  Typography,
  Card,
  Tag,
  Descriptions,
  Timeline,
  Row,
  Col,
  Statistic,
  Tooltip,
  Tabs,
  Input,
  Popconfirm,
  Alert,
  Divider,
} from 'antd';
import { DollarOutlined, EyeOutlined, WarningOutlined, DownloadOutlined, PlusOutlined, BankOutlined, EditOutlined, PrinterOutlined, DeleteOutlined, CompressOutlined } from '@ant-design/icons';
import { creditsApi, paymentsApi, sellersApi } from '../../services/endpoints';
import type { Credit, Payment, CreatePaymentRequest, CreateFinancingRequest, UpdateCreditRequest, Seller } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { exportToCsv } from '../../utils/exportCsv';

const { Title, Text } = Typography;

const DATE_FORMAT = 'MM/DD/YY';

const statusColors: Record<string, string> = {
  Unpaid: 'red',
  Partial: 'orange',
  Paid: 'green',
};

export default function CreditsPage() {
  const [credits, setCredits] = useState<Credit[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<string>('all'); // 'all', 'transaction', 'financing'
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [financingModalOpen, setFinancingModalOpen] = useState(false);
  const [selectedCredit, setSelectedCredit] = useState<Credit | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [form] = Form.useForm();
  const [financingForm] = Form.useForm();
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm] = Form.useForm();
  const [selectedCreditIds, setSelectedCreditIds] = useState<string[]>([]);
  const [consolidateModalOpen, setConsolidateModalOpen] = useState(false);

  // Fetch sellers for the financing dropdown
  useEffect(() => {
    sellersApi.getAll().then(setSellers).catch(() => {});
  }, []);

  const fetchCredits = useCallback(async () => {
    setLoading(true);
    try {
      const data = await creditsApi.getAll(statusFilter);
      setCredits(data);
    } catch {
      message.error('Failed to load credits');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchCredits();
  }, [fetchCredits]);

  // Filter credits by type
  const filteredCredits = credits.filter((c) => {
    if (typeFilter === 'transaction') return !c.isFinancing;
    if (typeFilter === 'financing') return c.isFinancing;
    return true;
  });

  const openEdit = (credit: Credit) => {
    setSelectedCredit(credit);
    editForm.setFieldsValue({
      dateIssued: dayjs(credit.dateIssued),
      amountBorrowed: credit.amountBorrowed,
      remarks: credit.remarks,
    });
    setEditModalOpen(true);
  };

  const handleEditCredit = async (values: { dateIssued: dayjs.Dayjs; amountBorrowed: number; remarks?: string }) => {
    if (!selectedCredit) return;
    const req: UpdateCreditRequest = {
      dateIssued: values.dateIssued.format('YYYY-MM-DD'),
      amountBorrowed: values.amountBorrowed,
      remarks: values.remarks,
    };
    try {
      await creditsApi.update(selectedCredit.id, req);
      message.success('Credit updated');
      setEditModalOpen(false);
      fetchCredits();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to update credit');
    }
  };

  const handleDeleteCredit = async (id: string) => {
    try {
      await creditsApi.delete(id);
      message.success('Financing entry deleted');
      fetchCredits();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to delete entry');
    }
  };

  const openConsolidateModal = () => {
    if (selectedCreditIds.length < 2) {
      message.warning('Select at least 2 credits to consolidate');
      return;
    }
    const selectedCreditsData = filteredCredits.filter(c => selectedCreditIds.includes(c.id));
    const uniqueSellers = new Set(selectedCreditsData.map(c => c.sellerId));
    if (uniqueSellers.size > 1) {
      message.error('All selected credits must belong to the same seller');
      return;
    }
    setConsolidateModalOpen(true);
  };

  const handleConsolidate = async () => {
    try {
      await creditsApi.consolidate(selectedCreditIds as string[]);
      message.success('Credits consolidated into a new entry');
      setConsolidateModalOpen(false);
      setSelectedCreditIds([]);
      fetchCredits();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to consolidate credits');
    }
  };

  const fetchPayments = async (creditId: string) => {
    setPaymentsLoading(true);
    try {
      const data = await paymentsApi.getByCreditId(creditId);
      setPayments(data);
    } catch {
      message.error('Failed to load payments');
    } finally {
      setPaymentsLoading(false);
    }
  };

  const openDetail = async (credit: Credit) => {
    setSelectedCredit(credit);
    setDetailModalOpen(true);
    fetchPayments(credit.id);
  };

  const openPay = (credit: Credit) => {
    setSelectedCredit(credit);
    form.resetFields();
    setPayModalOpen(true);
  };

  const openFinancing = () => {
    financingForm.resetFields();
    financingForm.setFieldsValue({ dateIssued: dayjs() });
    setFinancingModalOpen(true);
  };

  const handleAddFinancing = async (values: { sellerId: string; dateIssued: dayjs.Dayjs; amountBorrowed: number; remarks?: string }) => {
    const req: CreateFinancingRequest = {
      sellerId: values.sellerId,
      dateIssued: values.dateIssued.format('YYYY-MM-DD'),
      amountBorrowed: values.amountBorrowed,
      remarks: values.remarks,
    };
    try {
      await creditsApi.createFinancing(req);
      message.success('Financing/loan recorded successfully');
      setFinancingModalOpen(false);
      fetchCredits();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to create financing');
    }
  };

  const printPaymentReceipt = (params: {
    sellerName: string;
    paymentDate: string;
    amountPaid: number;
    creditAmountBorrowed: number;
    previousBalance: number;
    newBalance: number;
  }) => {
    const printWindow = window.open('', '_blank', 'width=500,height=700');
    if (!printWindow) {
      message.error('Please allow popups for this site');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>C.A. Payment Receipt</title>
        <style>
          @page { size: 148.5mm 210mm; margin: 8mm; }
          body { font-family: 'Courier New', monospace; padding: 10px; max-width: 380px; margin: 0 auto; font-size: 13px; }
          .business-header { text-align: center; margin-bottom: 6px; }
          .business-header .biz-name { font-size: 16px; font-weight: bold; letter-spacing: 1px; }
          .business-header .biz-address, .business-header .biz-contact { font-size: 10px; color: #555; }
          .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 6px; margin-bottom: 10px; }
          .header .title { font-size: 18px; font-weight: bold; letter-spacing: 2px; color: #059669; }
          .header .seller { font-size: 15px; margin-top: 3px; }
          .header .date { font-size: 12px; color: #555; }
          .section { margin: 8px 0; }
          .calc-row { display: flex; justify-content: space-between; margin: 5px 0; font-size: 13px; }
          .calc-label { color: #555; }
          .calc-value { font-weight: bold; }
          .divider { border-top: 2px dashed #333; margin: 8px 0; }
          .divider-light { border-top: 1px dashed #ccc; margin: 6px 0; }
          .grand-total { text-align: center; font-size: 20px; font-weight: bold; margin: 10px 0; padding: 6px; border: 2px solid #059669; color: #059669; }
          .deduction { color: #dc2626; }
          .payout { color: #059669; }
          .badge { text-align: center; font-size: 11px; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 4px 8px; border-radius: 4px; margin: 6px 0; color: #166534; font-weight: bold; }
          .footer { text-align: center; font-size: 10px; color: #999; margin-top: 10px; border-top: 2px dashed #333; padding-top: 6px; }
          @media print { body { margin: 0; padding: 8px; } }
        </style>
      </head>
      <body>
        <div class="business-header">
          <div class="biz-name">ROY COPRA BUY & SELL</div>
          <div class="biz-address">Purok 6, Poblacion Mawab, Davao de Oro</div>
          <div class="biz-contact">Contact: 0907 483 4678 / 0948 582 6794</div>
        </div>

        <div class="header">
          <div class="title">C.A. PAYMENT RECEIPT</div>
          <div class="seller">${params.sellerName}</div>
          <div class="date">${dayjs(params.paymentDate).format(DATE_FORMAT)}</div>
        </div>

        <div class="section">
          <div class="calc-row">
            <span class="calc-label">Amount Borrowed:</span>
            <span class="calc-value">₱${params.creditAmountBorrowed.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="calc-row">
            <span class="calc-label">Previous Balance:</span>
            <span class="calc-value deduction">₱${params.previousBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div class="divider"></div>

        <div class="grand-total">PAID: ₱${params.amountPaid.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</div>

        <div class="divider"></div>

        <div class="section">
          <div class="calc-row">
            <span class="calc-label">₱${params.previousBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })} − ₱${params.amountPaid.toLocaleString('en-PH', { minimumFractionDigits: 2 })} =</span>
            <span class="calc-value">₱${params.newBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="divider-light"></div>
          <div class="calc-row">
            <span class="calc-label">Remaining Balance:</span>
            <span class="calc-value ${params.newBalance <= 0 ? 'payout' : 'deduction'}">₱${params.newBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          ${params.newBalance <= 0 ? '<div class="badge">✅ FULLY PAID</div>' : ''}
        </div>

        <div class="footer">
          <div>${dayjs().format('YYYY-MM-DD HH:mm:ss')}</div>
        </div>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePayment = async (values: { paymentDate: dayjs.Dayjs; amountPaid: number }) => {
    if (!selectedCredit) return;
    const req: CreatePaymentRequest = {
      creditId: selectedCredit.id,
      paymentDate: values.paymentDate.format('YYYY-MM-DD'),
      amountPaid: values.amountPaid,
    };
    try {
      await paymentsApi.create(req);
      message.success('Payment recorded successfully');

      // Print C.A. payment receipt
      printPaymentReceipt({
        sellerName: selectedCredit.sellerName,
        paymentDate: values.paymentDate.format('YYYY-MM-DD'),
        amountPaid: values.amountPaid,
        creditAmountBorrowed: selectedCredit.amountBorrowed,
        previousBalance: selectedCredit.balanceRemaining,
        newBalance: selectedCredit.balanceRemaining - values.amountPaid,
      });

      setPayModalOpen(false);
      fetchCredits();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to record payment');
    }
  };

  const columns: ColumnsType<Credit> = [
    { title: 'Seller', dataIndex: 'sellerName', sorter: (a, b) => a.sellerName.localeCompare(b.sellerName) },
    {
      title: 'Type',
      key: 'type',
      width: 120,
      render: (_, record) => (
        <Tag color={record.isFinancing ? 'purple' : 'blue'}>
          {record.isFinancing ? 'Financing' : 'Purchase'}
        </Tag>
      ),
      filters: [
        { text: 'Purchase', value: false },
        { text: 'Financing', value: true },
      ],
      onFilter: (value, record) => record.isFinancing === value,
    },
    {
      title: 'Borrowed',
      dataIndex: 'amountBorrowed',
      render: (val: number) => `₱${val.toFixed(2)}`,
      align: 'right',
    },
    {
      title: 'Interest',
      key: 'interest',
      align: 'right',
      render: (_, record) => {
        const rate = record.monthsElapsed > 8 ? '20%' : '10%';
        return (
          <Tooltip title={`${record.monthsElapsed} mo → ${rate} rate | 10%: ₱${record.interest10Pct.toFixed(2)} | 20%: ₱${record.interest20Pct.toFixed(2)}`}>
            <span>₱{record.interestAmount.toFixed(2)} <Text type="secondary" style={{ fontSize: 11 }}>({rate})</Text></span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Total Due',
      dataIndex: 'totalWithInterest',
      render: (val: number) => `₱${val.toFixed(2)}`,
      align: 'right',
    },
    {
      title: 'Paid',
      dataIndex: 'totalPaid',
      render: (val: number) => `₱${val.toFixed(2)}`,
      align: 'right',
    },
    {
      title: 'Balance',
      dataIndex: 'balanceRemaining',
      render: (val: number) => (
        <Text strong type={val > 0 ? 'danger' : 'success'}>
          ₱{val.toFixed(2)}
        </Text>
      ),
      align: 'right',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (val: string) => <Tag color={statusColors[val]}>{val}</Tag>,
    },
    {
      title: 'Months',
      dataIndex: 'monthsElapsed',
      width: 80,
      align: 'center',
      render: (val: number) => (
        <Tag color={val > 8 ? 'red' : 'blue'}>{val} mo</Tag>
      ),
    },
    {
      title: 'Date',
      dataIndex: 'createdAt',
      render: (val: string) => dayjs(val).format(DATE_FORMAT),
      sorter: (a, b) => dayjs(a.createdAt).unix() - dayjs(b.createdAt).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EyeOutlined />} onClick={() => openDetail(record)}>
            Details
          </Button>
          {record.status !== 'Paid' && (
            <>
              <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>
                Edit
              </Button>
              <Button type="link" icon={<DollarOutlined />} onClick={() => openPay(record)}>
                Pay
              </Button>
            </>
          )}
          {record.isFinancing && (
            <Popconfirm
              title="Delete this financing entry?"
              description="This cannot be undone. Only entries with no payments can be deleted."
              onConfirm={() => handleDeleteCredit(record.id)}
              okText="Delete"
              okButtonProps={{ danger: true }}
            >
              <Button type="link" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const handleExportCsv = () => {
    exportToCsv(`credits_${dayjs().format('YYYY-MM-DD')}.csv`, filteredCredits, [
      { key: 'sellerName', header: 'Seller' },
      { key: 'isFinancing', header: 'Type', format: (v) => v ? 'Financing' : 'Purchase' },
      { key: 'amountBorrowed', header: 'Amount Borrowed', format: (v) => (v as number).toFixed(2) },
      { key: 'monthsElapsed', header: 'Months Elapsed' },
      { key: 'interest10Pct', header: '10% Interest', format: (v) => (v as number).toFixed(2) },
      { key: 'interest20Pct', header: '20% Interest', format: (v) => (v as number).toFixed(2) },
      { key: 'interestAmount', header: 'Applied Interest', format: (v) => (v as number).toFixed(2) },
      { key: 'totalWithInterest', header: 'Total Due', format: (v) => (v as number).toFixed(2) },
      { key: 'totalPaid', header: 'Total Paid', format: (v) => (v as number).toFixed(2) },
      { key: 'balanceRemaining', header: 'Balance', format: (v) => (v as number).toFixed(2) },
      { key: 'status', header: 'Status' },
      { key: 'createdAt', header: 'Date', format: (v) => dayjs(v as string).format(DATE_FORMAT) },
    ]);
    message.success(`Exported ${filteredCredits.length} credits`);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={4} className="page-title">Credits / Utang</Title>
          <Text type="secondary">Track seller credits, loans, and payment history</Text>
        </div>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={openFinancing} className="btn-rounded">
            Add Financing
          </Button>
          {selectedCreditIds.length >= 2 && (
            <Button icon={<CompressOutlined />} onClick={openConsolidateModal} className="btn-rounded">
              Consolidate ({selectedCreditIds.length})
            </Button>
          )}
          <Tooltip title="Export credits to CSV">
            <Button icon={<DownloadOutlined />} onClick={handleExportCsv} className="btn-rounded">
              Export CSV
            </Button>
          </Tooltip>
          <Select
            placeholder="Filter by status"
            allowClear
            style={{ width: 160, borderRadius: 8 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'Unpaid', label: 'Unpaid' },
              { value: 'Partial', label: 'Partial' },
              { value: 'Paid', label: 'Paid' },
            ]}
          />
        </Space>
      </div>

      <Tabs
        activeKey={typeFilter}
        onChange={setTypeFilter}
        style={{ marginBottom: 16 }}
        items={[
          {
            key: 'all',
            label: `All (${credits.length})`,
            icon: <BankOutlined />,
          },
          {
            key: 'transaction',
            label: `From Purchases (${credits.filter(c => !c.isFinancing).length})`,
          },
          {
            key: 'financing',
            label: `Standalone Loans (${credits.filter(c => c.isFinancing).length})`,
          },
        ]}
      />

      <Row gutter={16} className="section-gap">
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-amber">
            <Statistic
              title="Total Borrowed"
              value={credits.reduce((s, c) => s + c.amountBorrowed, 0)}
              precision={2}
              prefix="₱"
              valueStyle={{ color: '#f59e0b' }}
            />
          </Card>
        </Col>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-red">
            <Statistic
              title="Outstanding Balance"
              value={credits.reduce((s, c) => s + c.balanceRemaining, 0)}
              precision={2}
              prefix="₱"
              valueStyle={{ color: '#ef4444' }}
              suffix={<WarningOutlined />}
            />
          </Card>
        </Col>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-green">
            <Statistic
              title="Fully Paid"
              value={credits.filter((c) => c.status === 'Paid').length}
              suffix={`/ ${credits.length}`}
              valueStyle={{ color: '#10b981' }}
            />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} className="card-rounded">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredCredits}
          loading={loading}
          rowSelection={{
            selectedRowKeys: selectedCreditIds,
            onChange: (keys) => setSelectedCreditIds(keys as string[]),
            getCheckboxProps: (record) => ({ disabled: record.status === 'Paid' }),
          }}
          pagination={{ pageSize: 15, showSizeChanger: true, showTotal: (t) => `${t} credits` }}
          summary={(data) => {
            const totalBorrowed = data.reduce((s, r) => s + r.amountBorrowed, 0);
            const totalBalance = data.reduce((s, r) => s + r.balanceRemaining, 0);
            return (
              <Table.Summary.Row style={{ background: '#fafafa' }}>
                <Table.Summary.Cell index={0}><strong>Totals</strong></Table.Summary.Cell>
                <Table.Summary.Cell index={1} />
                <Table.Summary.Cell index={2} align="right"><strong>₱{totalBorrowed.toFixed(2)}</strong></Table.Summary.Cell>
                <Table.Summary.Cell index={3} colSpan={3} />
                <Table.Summary.Cell index={6} align="right">
                  <Text strong type="danger">₱{totalBalance.toFixed(2)}</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={7} colSpan={3} />
              </Table.Summary.Row>
            );
          }}
        />

        {/* Interest rate label based on loan span */}
        {(() => {
          const unpaid = filteredCredits.filter(c => c.status !== 'Paid');
          if (unpaid.length === 0) return null;
          const dates = unpaid.map(c => dayjs(c.dateIssued));
          const startDate = dates.reduce((a, b) => (a.isBefore(b) ? a : b));
          const newestDate = dates.reduce((a, b) => (a.isAfter(b) ? a : b));
          const monthsElapsed = dayjs().diff(startDate, 'month');
          let rateLabel: string;
          let rateColor: string;
          if (monthsElapsed <= 1) {
            rateLabel = '0% — within grace period (≤ 1 month)';
            rateColor = '#52c41a';
          } else if (monthsElapsed <= 8) {
            rateLabel = `10% interest applies — loan is ${monthsElapsed} month${monthsElapsed !== 1 ? 's' : ''} old`;
            rateColor = '#faad14';
          } else {
            rateLabel = `20% interest applies — loan is ${monthsElapsed} months old (beyond 8 months)`;
            rateColor = '#ff4d4f';
          }
          return (
            <div style={{ marginTop: 8, padding: '8px 12px', background: '#fafafa', borderRadius: 6, border: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Interest period:
              </Text>
              <Text strong style={{ fontSize: 12 }}>
                {startDate.format('MM/DD/YY')}
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                (starting loan) → {newestDate.format('MM/DD/YY')} (newest loan)
              </Text>
              <Tag color={rateColor} style={{ marginLeft: 4, fontWeight: 600 }}>
                {rateLabel}
              </Tag>
            </div>
          );
        })()}
      </Card>

      {/* Credit Detail Modal */}
      <Modal
        title="Credit Details"
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        footer={
          selectedCredit?.status !== 'Paid' ? (
            <Button type="primary" icon={<DollarOutlined />} onClick={() => { setDetailModalOpen(false); openPay(selectedCredit!); }}>
              Record Payment
            </Button>
          ) : null
        }
        width={600}
      >
        {selectedCredit && (
          <>
            <Descriptions bordered column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Seller">{selectedCredit.sellerName}</Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={statusColors[selectedCredit.status]}>{selectedCredit.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Amount Borrowed">₱{selectedCredit.amountBorrowed.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="Months Elapsed">
                <Tag color={selectedCredit.monthsElapsed > 8 ? 'red' : 'blue'}>
                  {selectedCredit.monthsElapsed} month{selectedCredit.monthsElapsed !== 1 ? 's' : ''}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="10% Interest">₱{selectedCredit.interest10Pct.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="20% Interest">₱{selectedCredit.interest20Pct.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="Applied Rate" span={2}>
                <Tag color={selectedCredit.monthsElapsed <= 1 ? 'green' : selectedCredit.monthsElapsed > 8 ? 'red' : 'green'}>
                  {selectedCredit.monthsElapsed <= 1 ? '0% (grace period)' : selectedCredit.monthsElapsed > 8 ? '20% (beyond 8 months)' : '10% (within 8 months)'}
                </Tag>
                {' '}→ Total Interest: <Text strong>₱{selectedCredit.interestAmount.toFixed(2)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Total Due">₱{selectedCredit.totalWithInterest.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="Total Paid">₱{selectedCredit.totalPaid.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="Balance Remaining" span={2}>
                <Text type={selectedCredit.balanceRemaining > 0 ? 'danger' : 'success'} strong>
                  ₱{selectedCredit.balanceRemaining.toFixed(2)}
                </Text>
              </Descriptions.Item>
            </Descriptions>

            <Title level={5}>Payment History</Title>
            {paymentsLoading ? (
              <Text type="secondary">Loading...</Text>
            ) : payments.length === 0 ? (
              <Text type="secondary">No payments recorded yet.</Text>
            ) : (
              <Timeline
                items={payments.map((p, idx) => ({
                  color: 'green',
                  children: (
                    <div>
                      <Text strong>₱{p.amountPaid.toFixed(2)}</Text>
                      <Text type="secondary"> — {dayjs(p.paymentDate).format(DATE_FORMAT)}</Text>
                      <Tooltip title="Print Receipt">
                        <Button
                          type="link"
                          size="small"
                          icon={<PrinterOutlined />}
                          onClick={() => {
                            if (!selectedCredit) return;
                            const prevBalance = idx === 0
                              ? p.balanceRemaining + p.amountPaid
                              : payments[idx - 1].balanceRemaining;
                            printPaymentReceipt({
                              sellerName: selectedCredit.sellerName,
                              paymentDate: p.paymentDate,
                              amountPaid: p.amountPaid,
                              creditAmountBorrowed: selectedCredit.amountBorrowed,
                              previousBalance: prevBalance,
                              newBalance: p.balanceRemaining,
                            });
                          }}
                        />
                      </Tooltip>
                      <br />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Balance after: ₱{p.balanceRemaining.toFixed(2)}
                      </Text>
                    </div>
                  ),
                }))}
              />
            )}
          </>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        title={`Record Payment — ${selectedCredit?.sellerName}`}
        open={payModalOpen}
        onCancel={() => setPayModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {selectedCredit && (
          <>
            <Card size="small" className="info-card-yellow">
              <Text>
                Balance remaining: <Text strong type="danger">₱{selectedCredit.balanceRemaining.toFixed(2)}</Text>
              </Text>
            </Card>
            <Form form={form} layout="vertical" onFinish={handlePayment}>
              <Form.Item
                name="paymentDate"
                label="Payment Date"
                rules={[{ required: true }]}
                initialValue={dayjs()}
              >
                <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
              </Form.Item>
              <Form.Item
                name="amountPaid"
                label="Amount (₱)"
                rules={[
                  { required: true, message: 'Enter amount' },
                  {
                    validator: (_, value) =>
                      value && value > selectedCredit.balanceRemaining
                        ? Promise.reject('Amount exceeds balance')
                        : Promise.resolve(),
                  },
                ]}
              >
                <InputNumber
                  min={0.01}
                  max={selectedCredit.balanceRemaining}
                  precision={2}
                  style={{ width: '100%' }}
                  placeholder={`Max: ₱${selectedCredit.balanceRemaining.toFixed(2)}`}
                />
              </Form.Item>
              <Form.Item className="form-footer">
                <Space>
                  <Button onClick={() => setPayModalOpen(false)}>Cancel</Button>
                  <Button type="primary" htmlType="submit">Record Payment</Button>
                </Space>
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>

      {/* Add Financing Modal */}
      <Modal
        title="Add Standalone Financing / Loan"
        open={financingModalOpen}
        onCancel={() => setFinancingModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={financingForm} layout="vertical" onFinish={handleAddFinancing}>
          <Form.Item
            name="sellerId"
            label="Seller"
            rules={[{ required: true, message: 'Select a seller' }]}
          >
            <Select
            showSearch
              placeholder="Select seller"
              optionFilterProp="label"
              filterOption={(input, option) =>
                (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
              }
              options={sellers.map((s) => ({ value: s.id, label: s.fullName }))}
            />
          </Form.Item>
          <Form.Item
            name="dateIssued"
            label="Date Issued"
            rules={[{ required: true }]}
          >
            <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item
            name="amountBorrowed"
            label="Amount Borrowed (₱)"
            rules={[{ required: true, message: 'Enter amount' }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} placeholder="e.g. 5000.00" />
          </Form.Item>
          <Form.Item
            name="remarks"
            label="Remarks (optional)"
          >
            <Input.TextArea rows={2} placeholder="Purpose of loan, notes, etc." />
          </Form.Item>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setFinancingModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit">Add Financing</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit Credit Modal */}
      <Modal
        title={`Edit Credit — ${selectedCredit?.sellerName}`}
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {selectedCredit && (
          <Form form={editForm} layout="vertical" onFinish={handleEditCredit}>
            <Form.Item
              name="dateIssued"
              label="Date Issued"
              rules={[{ required: true }]}
            >
              <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
            </Form.Item>
            <Form.Item
              name="amountBorrowed"
              label="Amount Borrowed (₱)"
              rules={[{ required: true, message: 'Enter amount' }]}
            >
              <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="remarks" label="Remarks (optional)">
              <Input.TextArea rows={2} />
            </Form.Item>
            <Form.Item className="form-footer">
              <Space>
                <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
                <Button type="primary" htmlType="submit" className="gradient-btn-submit">Save Changes</Button>
              </Space>
            </Form.Item>
          </Form>
        )}
      </Modal>

      {/* Consolidate Credits Modal */}
      <Modal
        title={<><CompressOutlined style={{ marginRight: 8 }} />Consolidate Credits</>}
        open={consolidateModalOpen}
        onCancel={() => setConsolidateModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setConsolidateModalOpen(false)}>Cancel</Button>,
          <Button key="confirm" type="primary" onClick={handleConsolidate}>Confirm Consolidation</Button>,
        ]}
        width={500}
      >
        {(() => {
          const selected = filteredCredits.filter(c => selectedCreditIds.includes(c.id));
          // Sum principals only — interest will be calculated fresh once on the combined total
          const totalPrincipal = selected.reduce((s, c) => s + c.amountBorrowed, 0);
          const latestDate = selected.reduce((latest, c) =>
            dayjs(c.dateIssued).isAfter(dayjs(latest)) ? c.dateIssued : latest,
            selected[0]?.dateIssued ?? ''
          );
          const estimated10Pct = totalPrincipal * 0.10;
          return (
            <div>
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                message="Debts are combined first, then 10% (or 20%) interest is applied once on the total — not individually per entry."
              />
              {selected.map(c => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #f0f0f0' }}>
                  <Text>{dayjs(c.dateIssued).format(DATE_FORMAT)} — ₱{c.amountBorrowed.toFixed(2)} principal</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>bal: ₱{c.balanceRemaining.toFixed(2)}</Text>
                </div>
              ))}
              <Divider />
              <Row gutter={[0, 4]}>
                <Col span={12}><Text type="secondary">New Date Issued:</Text><div><Text strong>{dayjs(latestDate).format(DATE_FORMAT)}</Text></div></Col>
                <Col span={12} style={{ textAlign: 'right' }}>
                  <Text type="secondary">Combined Principal:</Text>
                  <div><Text strong style={{ fontSize: 18, color: '#6366f1' }}>₱{totalPrincipal.toFixed(2)}</Text></div>
                </Col>
                <Col span={24} style={{ textAlign: 'right' }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>+ 10% interest = ₱{(totalPrincipal + estimated10Pct).toFixed(2)} total due</Text>
                </Col>
              </Row>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
