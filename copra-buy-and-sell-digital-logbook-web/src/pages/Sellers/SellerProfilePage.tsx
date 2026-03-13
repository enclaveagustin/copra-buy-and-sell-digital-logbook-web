import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Typography,
  Descriptions,
  Table,
  Tag,
  Statistic,
  Row,
  Col,
  Button,
  Tabs,
  Spin,
  Space,
  message,
  Modal,
  Form,
  InputNumber,
  Input,
  DatePicker,
  Select,
  Tooltip,
  Upload,
  Image,
} from 'antd';
import {
  ArrowLeftOutlined,
  UserOutlined,
  DollarOutlined,
  ShoppingCartOutlined,
  WalletOutlined,
  PlusOutlined,
  TeamOutlined,
  SwapOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { sellersApi, creditsApi, paymentsApi } from '../../services/endpoints';
import type { SellerProfile, Transaction, Credit, Payment, SellerType, SellerMember, Seller, CreateFinancingRequest, CreatePaymentRequest, TransferMemberRequest, UpdateCreditRequest } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import SignatureCanvas from 'react-signature-canvas';

const { Title, Text } = Typography;
const DATE_FORMAT = 'MM/DD/YY';

const TYPE_COLORS: Record<SellerType, string> = {
  Seller: 'blue',
  Koprasero: 'green',
};

const STATUS_COLORS: Record<string, string> = {
  Unpaid: 'red',
  Partial: 'orange',
  Paid: 'green',
};

export default function SellerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [financingModalOpen, setFinancingModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedCredit, setSelectedCredit] = useState<Credit | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [financingForm] = Form.useForm();
  const [paymentForm] = Form.useForm();
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState<SellerMember | null>(null);
  const [allSellers, setAllSellers] = useState<Seller[]>([]);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [signatureSaving, setSignatureSaving] = useState(false);
  const sigCanvasRef = useRef<SignatureCanvas>(null);
  const [editCreditModalOpen, setEditCreditModalOpen] = useState(false);
  const [editCreditForm] = Form.useForm();
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [allPaymentsLoading, setAllPaymentsLoading] = useState(false);
  const [directPayCredit, setDirectPayCredit] = useState<string | undefined>(undefined);
  const [directPayForm] = Form.useForm();

  // Fetch all sellers for the transfer dropdown
  useEffect(() => {
    sellersApi.getAll().then(setAllSellers).catch(() => {});
  }, []);

  const fetchProfile = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await sellersApi.getProfile(id);
      setProfile(data);
    } catch {
      message.error('Failed to load seller profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [id]);

  const fetchAllPayments = async () => {
    if (!profile) return;
    setAllPaymentsLoading(true);
    try {
      const paymentPromises = profile.credits.map(c => paymentsApi.getByCreditId(c.id));
      const results = await Promise.all(paymentPromises);
      const all = results.flat().sort((a, b) => dayjs(b.paymentDate).unix() - dayjs(a.paymentDate).unix());
      setAllPayments(all);
    } catch { /* ignore */ }
    finally { setAllPaymentsLoading(false); }
  };

  useEffect(() => {
    if (profile) fetchAllPayments();
  }, [profile?.credits.length]);

  const handleAddFinancing = async (values: { amountBorrowed: number; dateIssued: dayjs.Dayjs; remarks?: string }) => {
    if (!id) return;
    try {
      const request: CreateFinancingRequest = {
        sellerId: id,
        dateIssued: values.dateIssued.format('YYYY-MM-DD'),
        amountBorrowed: values.amountBorrowed,
        remarks: values.remarks,
      };
      await creditsApi.createFinancing(request);
      message.success('Financing loan added');
      setFinancingModalOpen(false);
      financingForm.resetFields();
      fetchProfile();
    } catch {
      message.error('Failed to add financing');
    }
  };

  const openPaymentModal = async (credit: Credit) => {
    setSelectedCredit(credit);
    const paymentList = await paymentsApi.getByCreditId(credit.id);
    setPayments(paymentList);
    paymentForm.resetFields();
    paymentForm.setFieldsValue({ paymentDate: dayjs() });
    setPaymentModalOpen(true);
  };

  const handleAddPayment = async (values: { amountPaid: number; paymentDate: dayjs.Dayjs }) => {
    if (!selectedCredit) return;
    try {
      const request: CreatePaymentRequest = {
        creditId: selectedCredit.id,
        paymentDate: values.paymentDate.format('YYYY-MM-DD'),
        amountPaid: values.amountPaid,
      };
      await paymentsApi.create(request);
      message.success('Payment recorded');
      setPaymentModalOpen(false);
      paymentForm.resetFields();
      fetchProfile();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to record payment');
    }
  };

  const handleDirectPayment = async (values: { creditId: string; amountPaid: number; paymentDate: dayjs.Dayjs }) => {
    try {
      const request: CreatePaymentRequest = {
        creditId: values.creditId,
        paymentDate: values.paymentDate.format('YYYY-MM-DD'),
        amountPaid: values.amountPaid,
      };
      await paymentsApi.create(request);
      message.success('Payment recorded');
      directPayForm.resetFields();
      directPayForm.setFieldsValue({ paymentDate: dayjs() });
      setDirectPayCredit(undefined);
      fetchProfile();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to record payment');
    }
  };

  const handleSignatureDrawSave = async () => {
    if (!id || !sigCanvasRef.current || sigCanvasRef.current.isEmpty()) {
      message.warning('Please draw a signature first');
      return;
    }
    setSignatureSaving(true);
    try {
      const base64 = sigCanvasRef.current.toDataURL('image/png');
      const base64Data = base64.split(',')[1];
      await sellersApi.uploadSignatureBase64(id, base64Data);
      message.success('E-Signature saved');
      setSignatureModalOpen(false);
      fetchProfile();
    } catch {
      message.error('Failed to save e-signature');
    } finally {
      setSignatureSaving(false);
    }
  };

  const handleSignatureUpload = async (file: File) => {
    if (!id) return;
    setSignatureSaving(true);
    try {
      await sellersApi.uploadSignature(id, file);
      message.success('E-Signature uploaded');
      setSignatureModalOpen(false);
      fetchProfile();
    } catch {
      message.error('Failed to upload e-signature');
    } finally {
      setSignatureSaving(false);
    }
  };

  const openEditCredit = (credit: Credit) => {
    editCreditForm.setFieldsValue({
      dateIssued: dayjs(credit.dateIssued),
      amountBorrowed: credit.amountBorrowed,
      remarks: credit.remarks,
    });
    setSelectedCredit(credit);
    setEditCreditModalOpen(true);
  };

  const handleEditCredit = async (values: { dateIssued: dayjs.Dayjs; amountBorrowed: number; remarks?: string }) => {
    if (!selectedCredit) return;
    try {
      const request: UpdateCreditRequest = {
        dateIssued: values.dateIssued.format('YYYY-MM-DD'),
        amountBorrowed: values.amountBorrowed,
        remarks: values.remarks,
      };
      await creditsApi.update(selectedCredit.id, request);
      message.success('Credit updated');
      setEditCreditModalOpen(false);
      editCreditForm.resetFields();
      fetchProfile();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to update credit');
    }
  };

  const transactionColumns: ColumnsType<Transaction> = [
    { title: 'Date', dataIndex: 'date', render: (v: string) => dayjs(v).format('MM/DD/YY'), sorter: (a, b) => dayjs(a.date).unix() - dayjs(b.date).unix() },
    { title: 'Weight (kg)', dataIndex: 'weightKg', render: (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: 2 }) },
    { title: 'Price/kg', dataIndex: 'pricePerKg', render: (v: number) => `₱${v.toFixed(2)}` },
    { title: 'Total', dataIndex: 'totalAmount', render: (v: number) => <Text strong>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
    { title: 'Has Credit', dataIndex: 'hasCredit', render: (v: boolean) => v ? <Tag color="orange">Yes</Tag> : <Tag>No</Tag> },
  ];

  const creditColumns: ColumnsType<Credit> = [
    { title: 'Date', dataIndex: 'dateIssued', render: (v: string) => dayjs(v).format('MM/DD/YY'), sorter: (a, b) => dayjs(a.dateIssued).unix() - dayjs(b.dateIssued).unix() },
    { title: 'Type', dataIndex: 'isFinancing', render: (v: boolean) => v ? <Tag color="purple">Financing</Tag> : <Tag color="blue">Purchase</Tag> },
    { title: 'Amount', dataIndex: 'amountBorrowed', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    {
      title: 'Interest',
      key: 'interest',
      render: (_, record) => {
        const rate = record.monthsElapsed <= 1 ? '0%' : record.monthsElapsed > 8 ? '20%' : '10%';
        return (
          <Tooltip title={`${record.monthsElapsed} mo → ${rate} | 10%: ₱${record.interest10Pct.toFixed(2)} | 20%: ₱${record.interest20Pct.toFixed(2)}`}>
            <span>₱{record.interestAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} <Text type="secondary" style={{ fontSize: 11 }}>({rate})</Text></span>
          </Tooltip>
        );
      },
    },
    { title: 'Months', dataIndex: 'monthsElapsed', width: 70, align: 'center', render: (v: number) => <Tag color={v <= 1 ? 'green' : v > 8 ? 'red' : 'blue'}>{v}</Tag> },
    { title: 'Total Due', dataIndex: 'totalWithInterest', render: (v: number) => <Text strong>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
    { title: 'Paid', dataIndex: 'totalPaid', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    { title: 'Balance', dataIndex: 'balanceRemaining', render: (v: number) => <Text type={v > 0 ? 'danger' : 'success'}>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
    { title: 'Status', dataIndex: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{v}</Tag> },
    { title: 'Remarks', dataIndex: 'remarks', ellipsis: true },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => record.status !== 'Paid' && (
        <Space>
          <Button size="small" onClick={() => openPaymentModal(record)}>Pay</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEditCredit(record)}>Edit</Button>
        </Space>
      ),
    },
  ];

  const paymentColumns: ColumnsType<Payment> = [
    { title: 'Date', dataIndex: 'paymentDate', render: (v: string) => dayjs(v).format('MM/DD/YY') },
    { title: 'Amount Paid', dataIndex: 'amountPaid', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    { title: 'Balance After', dataIndex: 'balanceRemaining', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
  ];

  if (loading) {
    return (
      <div className="spinner-flex-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!profile) {
    return (
      <Card>
        <Text type="danger">Seller not found</Text>
        <Button onClick={() => navigate('/sellers')} style={{ marginLeft: 16 }}>Back to Sellers</Button>
      </Card>
    );
  }

  return (
    <div>
      <Button
        type="link"
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/sellers')}
        style={{ marginBottom: 16, padding: 0 }}
      >
        Back to Sellers
      </Button>

      {/* Header */}
      <Card style={{ marginBottom: 20, borderRadius: 12 }}>
        <Row gutter={24} align="middle">
          <Col>
            <div className="profile-avatar">
              <UserOutlined style={{ fontSize: 36, color: '#fff' }} />
            </div>
          </Col>
          <Col flex="auto">
            <Title level={3} style={{ margin: 0 }}>
              {profile.fullName}
              <Tag color={TYPE_COLORS[profile.type]} style={{ marginLeft: 12 }}>{profile.type}</Tag>
            </Title>
            <Text type="secondary">
              {profile.logbookPageNumber && `Page ${profile.logbookPageNumber}`}
              {profile.logbookPageNumber && profile.areaName && ` – ${profile.areaName} Area`}
              {(profile.logbookPageNumber || profile.areaName) && ' • '}
              Customer since {dayjs(profile.createdAt).format('MM/DD/YY')}
            </Text>
            {profile.parentSellerName && (
              <div><Text type="secondary" style={{ fontSize: 12 }}>Under koprasero: <Text strong>{profile.parentSellerName}</Text></Text></div>
            )}
          </Col>
          <Col>
            <Space direction="vertical" align="center">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => { financingForm.resetFields(); financingForm.setFieldsValue({ dateIssued: dayjs() }); setFinancingModalOpen(true); }}
                className="gradient-btn-submit"
              >
                Add Financing
              </Button>
              <Button
                icon={<EditOutlined />}
                onClick={() => setSignatureModalOpen(true)}
              >
                {profile.signaturePath ? 'Update E-Signature' : 'Add E-Signature'}
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Stats */}
      <Row gutter={16} className="section-gap">
        <Col xs={12} sm={6}>
          <Card className="stat-card-green">
            <Statistic
              title="Total Weight"
              value={profile.totalWeightSold}
              suffix="kg"
              prefix={<ShoppingCartOutlined className="icon-green" />}
              precision={2}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card-blue">
            <Statistic
              title="Total Revenue"
              value={profile.totalAmountEarned}
              prefix={<DollarOutlined className="icon-blue-primary" />}
              precision={2}
              formatter={(v) => `₱${Number(v).toLocaleString()}`}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card-amber">
            <Statistic
              title="Total C.A."
              value={profile.outstandingBalance}
              prefix={<WalletOutlined className="icon-amber" />}
              precision={2}
              valueStyle={{ color: profile.outstandingBalance > 0 ? '#ef4444' : '#10b981' }}
              formatter={(v) => `₱${Number(v).toLocaleString()}`}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="card-rounded" style={{ borderLeft: (profile.totalAmountEarned - profile.outstandingBalance) >= 0 ? '4px solid #10b981' : '4px solid #ef4444' }}>
            <Statistic
              title="Net Payout"
              value={profile.totalAmountEarned - profile.outstandingBalance}
              precision={2}
              valueStyle={{ color: (profile.totalAmountEarned - profile.outstandingBalance) >= 0 ? '#10b981' : '#ef4444' }}
              formatter={(v) => `₱${Number(v).toLocaleString()}`}
            />
          </Card>
        </Col>
      </Row>

      {/* Details */}
      <Card className="card-rounded" style={{ marginBottom: 20 }}>
        <Descriptions title="Contact Information" column={{ xs: 1, sm: 2 }}>
          <Descriptions.Item label="Address">{profile.address || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Contact">{profile.contactNumber || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Logbook Page">{profile.logbookPageNumber || 'Not assigned'}</Descriptions.Item>
          <Descriptions.Item label="Area">{profile.areaName || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Registered">{dayjs(profile.createdAt).format('MM/DD/YY')}</Descriptions.Item>
          {profile.parentSellerName && (
            <Descriptions.Item label="Koprasero">{profile.parentSellerName}</Descriptions.Item>
          )}
          {profile.signaturePath && (
            <Descriptions.Item label="E-Signature">
              <Image
                src={sellersApi.getSignatureUrl(profile.id)}
                alt="E-Signature"
                width={120}
                style={{ border: '1px solid #d9d9d9', borderRadius: 4, padding: 4 }}
              />
            </Descriptions.Item>
          )}
        </Descriptions>
      </Card>

      {/* History Tabs */}
      <Card className="card-rounded">
        <Tabs
          items={[
            {
              key: 'transactions',
              label: `Purchases (${profile.transactions.length})`,
              children: (
                <Table
                  rowKey="id"
                  columns={transactionColumns}
                  dataSource={profile.transactions}
                  pagination={{ pageSize: 10, showSizeChanger: true }}
                  size="small"
                />
              ),
            },
            {
              key: 'credits',
              label: `Credits/Loans (${profile.credits.length})`,
              children: (
                <>
                  <Table
                    rowKey="id"
                    columns={creditColumns}
                    dataSource={profile.credits}
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    size="small"
                    summary={() => {
                      const totalDue = profile.credits.reduce((s, c) => s + c.totalWithInterest, 0);
                      const totalBalance = profile.credits.reduce((s, c) => s + c.balanceRemaining, 0);
                      const totalPaid = profile.credits.reduce((s, c) => s + c.totalPaid, 0);
                      return (
                        <Table.Summary fixed>
                          <Table.Summary.Row style={{ background: '#fafafa', fontWeight: 'bold' }}>
                            <Table.Summary.Cell index={0} colSpan={5} align="right">Totals:</Table.Summary.Cell>
                            <Table.Summary.Cell index={5}>₱{totalDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Table.Summary.Cell>
                            <Table.Summary.Cell index={6}>₱{totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Table.Summary.Cell>
                            <Table.Summary.Cell index={7}><Text type={totalBalance > 0 ? 'danger' : 'success'} strong>₱{totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text></Table.Summary.Cell>
                            <Table.Summary.Cell index={8} colSpan={3} />
                          </Table.Summary.Row>
                        </Table.Summary>
                      );
                    }}
                  />
                </>
              ),
            },
            {
              key: 'payments',
              label: <span><WalletOutlined /> Payments</span>,
              children: (
                <div>
                  {/* Quick Payment Form */}
                  {profile.credits.filter(c => c.status !== 'Paid').length > 0 && (
                    <Card size="small" style={{ marginBottom: 16, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
                      <Title level={5} style={{ margin: '0 0 12px' }}>Quick Payment</Title>
                      <Form form={directPayForm} layout="inline" onFinish={handleDirectPayment} initialValues={{ paymentDate: dayjs() }}>
                        <Form.Item name="creditId" rules={[{ required: true, message: 'Select credit' }]}>
                          <Select
                            placeholder="Select credit to pay"
                            style={{ width: 280 }}
                            value={directPayCredit}
                            onChange={(v) => {
                              setDirectPayCredit(v);
                              directPayForm.setFieldsValue({ creditId: v, amountPaid: undefined });
                            }}
                            options={profile.credits
                              .filter(c => c.status !== 'Paid')
                              .map(c => ({
                                value: c.id,
                                label: `${dayjs(c.dateIssued).format(DATE_FORMAT)} — ₱${c.balanceRemaining.toLocaleString(undefined, { minimumFractionDigits: 2 })} remaining`,
                              }))}
                          />
                        </Form.Item>
                        <Form.Item name="paymentDate" rules={[{ required: true }]}>
                          <DatePicker format={DATE_FORMAT} />
                        </Form.Item>
                        <Form.Item
                          name="amountPaid"
                          rules={[{
                            required: true,
                            type: 'number',
                            min: 1,
                            max: directPayCredit ? profile.credits.find(c => c.id === directPayCredit)?.balanceRemaining : undefined,
                          }]}
                        >
                          <InputNumber
                            min={1}
                            max={directPayCredit ? profile.credits.find(c => c.id === directPayCredit)?.balanceRemaining : undefined}
                            placeholder="Amount"
                            style={{ width: 150 }}
                          />
                        </Form.Item>
                        <Form.Item>
                          <Space>
                            {directPayCredit && (
                              <Button
                                onClick={() => {
                                  const bal = profile.credits.find(c => c.id === directPayCredit)?.balanceRemaining;
                                  if (bal) directPayForm.setFieldsValue({ amountPaid: bal });
                                }}
                              >
                                Pay Full
                              </Button>
                            )}
                            <Button type="primary" htmlType="submit" className="gradient-btn-submit">
                              Record Payment
                            </Button>
                          </Space>
                        </Form.Item>
                      </Form>
                    </Card>
                  )}

                  {/* Payment History */}
                  <Table<Payment>
                    rowKey="id"
                    columns={[
                      { title: 'Date', dataIndex: 'paymentDate', render: (v: string) => dayjs(v).format(DATE_FORMAT), sorter: (a: Payment, b: Payment) => dayjs(a.paymentDate).unix() - dayjs(b.paymentDate).unix(), defaultSortOrder: 'descend' },
                      { title: 'Amount Paid', dataIndex: 'amountPaid', render: (v: number) => <Text strong>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
                      { title: 'Balance After', dataIndex: 'balanceRemaining', render: (v: number) => <Text type={v > 0 ? 'danger' : 'success'}>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
                    ]}
                    dataSource={allPayments}
                    loading={allPaymentsLoading}
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    size="small"
                    summary={(data) => {
                      const totalPaidSum = data.reduce((s, p) => s + p.amountPaid, 0);
                      return (
                        <Table.Summary.Row style={{ background: '#fafafa', fontWeight: 'bold' }}>
                          <Table.Summary.Cell index={0}>Total</Table.Summary.Cell>
                          <Table.Summary.Cell index={1}><Text strong>₱{totalPaidSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text></Table.Summary.Cell>
                          <Table.Summary.Cell index={2} />
                        </Table.Summary.Row>
                      );
                    }}
                  />
                </div>
              ),
            },
            ...(profile.type === 'Koprasero' && profile.members ? [{
              key: 'members',
              label: <span><TeamOutlined /> Members ({profile.members.length})</span>,
              children: (
                <div>
                  <Table<SellerMember>
                    rowKey="id"
                    dataSource={profile.members}
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    size="small"
                    columns={[
                      { title: 'Name', dataIndex: 'fullName', sorter: (a: SellerMember, b: SellerMember) => a.fullName.localeCompare(b.fullName) },
                      { title: 'Page / Area', key: 'pageArea', render: (_: unknown, record: SellerMember) => record.logbookPageNumber ? `Page ${record.logbookPageNumber}${record.areaName ? ` – ${record.areaName}` : ''}` : 'N/A' },
                      { title: 'Contact', dataIndex: 'contactNumber', render: (v: string) => v || 'N/A' },
                      {
                        title: 'Outstanding',
                        dataIndex: 'outstandingBalance',
                        render: (v: number) => <Text type={v > 0 ? 'danger' : 'success'}>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>,
                        align: 'right' as const,
                      },
                      { title: 'Since', dataIndex: 'createdAt', render: (v: string) => dayjs(v).format('MM/DD/YY') },
                      {
                        title: 'Actions',
                        key: 'actions',
                        render: (_: unknown, record: SellerMember) => (
                          <Space>
                            <Button size="small" onClick={() => navigate(`/sellers/${record.id}`)}>View</Button>
                            <Button size="small" icon={<SwapOutlined />} onClick={() => { setTransferTarget(record); setTransferModalOpen(true); }}>Transfer</Button>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            }] : []),
          ]}
        />
      </Card>

      {/* Financing Modal */}
      <Modal
        title="Add Financing Loan"
        open={financingModalOpen}
        onCancel={() => setFinancingModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={financingForm} layout="vertical" onFinish={handleAddFinancing}>
          <Form.Item name="dateIssued" label="Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item name="amountBorrowed" label="Amount (₱)" rules={[{ required: true, type: 'number', min: 1 }]}>
            <InputNumber style={{ width: '100%' }} min={1} placeholder="Enter amount" />
          </Form.Item>
          <Form.Item name="remarks" label="Remarks">
            <Input.TextArea rows={2} placeholder="e.g. For pamasahe, farm needs, etc." />
          </Form.Item>
          <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
            Interest: No interest within 1 month. 10% for months 2–8, then 20% beyond 8 months (of original amount).
          </Text>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setFinancingModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="gradient-btn-submit">
                Add Loan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Payment Modal */}
      <Modal
        title={`Payment for ${selectedCredit?.sellerName}`}
        open={paymentModalOpen}
        onCancel={() => setPaymentModalOpen(false)}
        footer={null}
        destroyOnClose
        width={600}
      >
        {selectedCredit && (
          <>
            <Descriptions column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Total Due">₱{selectedCredit.totalWithInterest.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="Paid So Far">₱{selectedCredit.totalPaid.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="Balance">
                <Text type="danger" strong>₱{selectedCredit.balanceRemaining.toLocaleString()}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selectedCredit.status]}>{selectedCredit.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Applied Rate">
                <Tag color={selectedCredit.monthsElapsed <= 1 ? 'green' : selectedCredit.monthsElapsed > 8 ? 'red' : 'green'}>
                  {selectedCredit.monthsElapsed <= 1 ? '0% (grace)' : selectedCredit.monthsElapsed > 8 ? '20%' : '10%'} ({selectedCredit.monthsElapsed} mo)
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Interest">₱{selectedCredit.interestAmount.toLocaleString()}</Descriptions.Item>
            </Descriptions>

            {payments.length > 0 && (
              <>
                <Title level={5}>Payment History</Title>
                <Table
                  rowKey="id"
                  columns={paymentColumns}
                  dataSource={payments}
                  pagination={false}
                  size="small"
                  style={{ marginBottom: 16 }}
                />
              </>
            )}

            <Title level={5}>New Payment</Title>
            <Form form={paymentForm} layout="vertical" onFinish={handleAddPayment}>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="paymentDate" label="Payment Date" rules={[{ required: true }]}>
                    <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="amountPaid"
                    label="Amount (₱)"
                    rules={[{ required: true, type: 'number', min: 1, max: selectedCredit.balanceRemaining }]}
                  >
                    <InputNumber
                      style={{ width: '100%' }}
                      min={1}
                      max={selectedCredit.balanceRemaining}
                      placeholder={`Max: ₱${selectedCredit.balanceRemaining}`}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item className="form-footer">
                <Space>
                  <Button onClick={() => setPaymentModalOpen(false)}>Cancel</Button>
                  <Button
                    onClick={() => paymentForm.setFieldsValue({ amountPaid: selectedCredit.balanceRemaining })}
                  >
                    Pay Full
                  </Button>
                  <Button type="primary" htmlType="submit" className="gradient-btn-submit">
                    Record Payment
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>

      {/* E-Signature Modal */}
      <Modal
        title="Seller E-Signature"
        open={signatureModalOpen}
        onCancel={() => setSignatureModalOpen(false)}
        footer={null}
        width={520}
        destroyOnClose
      >
        <Tabs items={[
          {
            key: 'draw',
            label: <span><EditOutlined /> Draw</span>,
            children: (
              <div>
                <div className="signature-canvas-wrapper">
                  <SignatureCanvas
                    ref={sigCanvasRef}
                    penColor="black"
                    canvasProps={{
                      width: 450,
                      height: 200,
                      style: { borderRadius: 8 },
                    }}
                  />
                </div>
                <Space>
                  <Button onClick={() => sigCanvasRef.current?.clear()}>Clear</Button>
                  <Button type="primary" onClick={handleSignatureDrawSave} loading={signatureSaving}>
                    Save E-Signature
                  </Button>
                </Space>
              </div>
            ),
          },
          {
            key: 'upload',
            label: <span>Upload</span>,
            children: (
              <Upload
                accept="image/*"
                maxCount={1}
                beforeUpload={(file) => { handleSignatureUpload(file); return false; }}
                showUploadList={false}
              >
                <Button loading={signatureSaving}>Upload Signature Image</Button>
              </Upload>
            ),
          },
        ]} />
      </Modal>

      {/* Transfer Member Modal */}
      <Modal
        title={`Transfer Member: ${transferTarget?.fullName}`}
        open={transferModalOpen}
        onCancel={() => setTransferModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {transferTarget && (
          <TransferForm
            member={transferTarget}
            sellers={allSellers.filter(s => s.type === 'Koprasero' && s.id !== id)}
            onTransfer={async (req: TransferMemberRequest) => {
              try {
                await sellersApi.transferMember(req);
                message.success(`${transferTarget.fullName} transferred successfully`);
                setTransferModalOpen(false);
                fetchProfile();
              } catch (err: unknown) {
                const error = err as { response?: { data?: { detail?: string } } };
                message.error(error.response?.data?.detail || 'Transfer failed');
              }
            }}
            onCancel={() => setTransferModalOpen(false)}
          />
        )}
      </Modal>

      {/* Edit Credit Modal */}
      <Modal
        title="Edit Credit"
        open={editCreditModalOpen}
        onCancel={() => setEditCreditModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={editCreditForm} layout="vertical" onFinish={handleEditCredit}>
          <Form.Item name="dateIssued" label="Date Issued" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item name="amountBorrowed" label="Amount Borrowed (₱)" rules={[{ required: true, type: 'number', min: 1 }]}>
            <InputNumber style={{ width: '100%' }} min={1} placeholder="Enter amount" />
          </Form.Item>
          <Form.Item name="remarks" label="Remarks">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setEditCreditModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="gradient-btn-submit">Save Changes</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function TransferForm({ member, sellers, onTransfer, onCancel }: {
  member: SellerMember;
  sellers: Seller[];
  onTransfer: (req: TransferMemberRequest) => Promise<void>;
  onCancel: () => void;
}) {
  const [newParentId, setNewParentId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  return (
    <div>
      <Text style={{ display: 'block', marginBottom: 16 }}>
        Transfer <Text strong>{member.fullName}</Text> (outstanding: ₱{member.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}) to a different koprasero:
      </Text>
      <Select
        showSearch
        placeholder="Select new koprasero"
        optionFilterProp="label"
        style={{ width: '100%', marginBottom: 16 }}
        value={newParentId || undefined}
        onChange={setNewParentId}
        options={sellers.map(s => ({ value: s.id, label: s.fullName }))}
      />
      <div className="text-right">
        <Space>
          <Button onClick={onCancel}>Cancel</Button>
          <Button
            type="primary"
            icon={<SwapOutlined />}
            disabled={!newParentId}
            loading={submitting}
            onClick={async () => {
              setSubmitting(true);
              await onTransfer({ memberSellerId: member.id, newParentSellerId: newParentId });
              setSubmitting(false);
            }}
          >
            Transfer
          </Button>
        </Space>
      </div>
    </div>
  );
}
