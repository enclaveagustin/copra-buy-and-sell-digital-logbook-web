import { useEffect, useState } from 'react';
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
} from 'antd';
import {
  ArrowLeftOutlined,
  UserOutlined,
  DollarOutlined,
  ShoppingCartOutlined,
  WalletOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { sellersApi, creditsApi, paymentsApi } from '../../services/endpoints';
import type { SellerProfile, Transaction, Credit, Payment, SellerType, CreateFinancingRequest, CreatePaymentRequest } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const TYPE_COLORS: Record<SellerType, string> = {
  Seller: 'blue',
  Koprasero: 'green',
  Partidaryo: 'purple',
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

  const transactionColumns: ColumnsType<Transaction> = [
    { title: 'Date', dataIndex: 'date', render: (v: string) => dayjs(v).format('MMM D, YYYY'), sorter: (a, b) => dayjs(a.date).unix() - dayjs(b.date).unix() },
    { title: 'Weight (kg)', dataIndex: 'weightKg', render: (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: 2 }) },
    { title: 'Price/kg', dataIndex: 'pricePerKg', render: (v: number) => `₱${v.toFixed(2)}` },
    { title: 'Total', dataIndex: 'totalAmount', render: (v: number) => <Text strong>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
    { title: 'Has Credit', dataIndex: 'hasCredit', render: (v: boolean) => v ? <Tag color="orange">Yes</Tag> : <Tag>No</Tag> },
  ];

  const creditColumns: ColumnsType<Credit> = [
    { title: 'Date', dataIndex: 'dateIssued', render: (v: string) => dayjs(v).format('MMM D, YYYY'), sorter: (a, b) => dayjs(a.dateIssued).unix() - dayjs(b.dateIssued).unix() },
    { title: 'Type', dataIndex: 'isFinancing', render: (v: boolean) => v ? <Tag color="purple">Financing</Tag> : <Tag color="blue">Transaction</Tag> },
    { title: 'Amount', dataIndex: 'amountBorrowed', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    { title: 'Interest', dataIndex: 'interestAmount', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    { title: 'Total Due', dataIndex: 'totalWithInterest', render: (v: number) => <Text strong>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
    { title: 'Paid', dataIndex: 'totalPaid', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    { title: 'Balance', dataIndex: 'balanceRemaining', render: (v: number) => <Text type={v > 0 ? 'danger' : 'success'}>₱{v.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text> },
    { title: 'Status', dataIndex: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{v}</Tag> },
    { title: 'Remarks', dataIndex: 'remarks', ellipsis: true },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => record.status !== 'Paid' && (
        <Button size="small" onClick={() => openPaymentModal(record)}>Pay</Button>
      ),
    },
  ];

  const paymentColumns: ColumnsType<Payment> = [
    { title: 'Date', dataIndex: 'paymentDate', render: (v: string) => dayjs(v).format('MMM D, YYYY') },
    { title: 'Amount Paid', dataIndex: 'amountPaid', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
    { title: 'Balance After', dataIndex: 'balanceRemaining', render: (v: number) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}` },
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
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
            <div style={{
              width: 80, height: 80, borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <UserOutlined style={{ fontSize: 36, color: '#fff' }} />
            </div>
          </Col>
          <Col flex="auto">
            <Title level={3} style={{ margin: 0 }}>
              {profile.fullName}
              <Tag color={TYPE_COLORS[profile.type]} style={{ marginLeft: 12 }}>{profile.type}</Tag>
            </Title>
            <Text type="secondary">
              {profile.logbookPageNumber && `Page ${profile.logbookPageNumber} • `}
              Customer since {dayjs(profile.createdAt).format('MMMM YYYY')}
            </Text>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => { financingForm.resetFields(); financingForm.setFieldsValue({ dateIssued: dayjs() }); setFinancingModalOpen(true); }}
              style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}
            >
              Add Financing
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Stats */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderLeft: '4px solid #10b981' }}>
            <Statistic
              title="Total Sold"
              value={profile.totalWeightSold}
              suffix="kg"
              prefix={<ShoppingCartOutlined style={{ color: '#10b981' }} />}
              precision={2}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderLeft: '4px solid #3b82f6' }}>
            <Statistic
              title="Total Earned"
              value={profile.totalAmountEarned}
              prefix={<DollarOutlined style={{ color: '#3b82f6' }} />}
              precision={2}
              formatter={(v) => `₱${Number(v).toLocaleString()}`}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderLeft: '4px solid #f59e0b' }}>
            <Statistic
              title="Total Borrowed"
              value={profile.totalBorrowed}
              prefix={<WalletOutlined style={{ color: '#f59e0b' }} />}
              precision={2}
              formatter={(v) => `₱${Number(v).toLocaleString()}`}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderLeft: profile.outstandingBalance > 0 ? '4px solid #ef4444' : '4px solid #10b981' }}>
            <Statistic
              title="Outstanding Balance"
              value={profile.outstandingBalance}
              precision={2}
              valueStyle={{ color: profile.outstandingBalance > 0 ? '#ef4444' : '#10b981' }}
              formatter={(v) => `₱${Number(v).toLocaleString()}`}
            />
          </Card>
        </Col>
      </Row>

      {/* Details */}
      <Card style={{ marginBottom: 20, borderRadius: 12 }}>
        <Descriptions title="Contact Information" column={{ xs: 1, sm: 2 }}>
          <Descriptions.Item label="Address">{profile.address || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Contact">{profile.contactNumber || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Logbook Page">{profile.logbookPageNumber || 'Not assigned'}</Descriptions.Item>
          <Descriptions.Item label="Registered">{dayjs(profile.createdAt).format('MMMM D, YYYY')}</Descriptions.Item>
        </Descriptions>
      </Card>

      {/* History Tabs */}
      <Card style={{ borderRadius: 12 }}>
        <Tabs
          items={[
            {
              key: 'transactions',
              label: `Transactions (${profile.transactions.length})`,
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
                <Table
                  rowKey="id"
                  columns={creditColumns}
                  dataSource={profile.credits}
                  pagination={{ pageSize: 10, showSizeChanger: true }}
                  size="small"
                />
              ),
            },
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
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="amountBorrowed" label="Amount (₱)" rules={[{ required: true, type: 'number', min: 1 }]}>
            <InputNumber style={{ width: '100%' }} min={1} placeholder="Enter amount" />
          </Form.Item>
          <Form.Item name="remarks" label="Remarks">
            <Input.TextArea rows={2} placeholder="e.g. For pamasahe, farm needs, etc." />
          </Form.Item>
          <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
            10% interest will be automatically applied.
          </Text>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setFinancingModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}>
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
                    <DatePicker style={{ width: '100%' }} />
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
              <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
                <Space>
                  <Button onClick={() => setPaymentModalOpen(false)}>Cancel</Button>
                  <Button
                    onClick={() => paymentForm.setFieldsValue({ amountPaid: selectedCredit.balanceRemaining })}
                  >
                    Pay Full
                  </Button>
                  <Button type="primary" htmlType="submit" style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none' }}>
                    Record Payment
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>
    </div>
  );
}
