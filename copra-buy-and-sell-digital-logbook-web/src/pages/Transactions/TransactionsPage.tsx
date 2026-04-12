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
  Divider,
} from 'antd';
import { PlusOutlined, EyeOutlined, ShoppingCartOutlined, DollarOutlined, DownloadOutlined, FilterOutlined, PrinterOutlined, EditOutlined, MinusCircleOutlined } from '@ant-design/icons';
import { transactionsApi, sellersApi, priceHistoryApi, creditsApi, paymentsApi } from '../../services/endpoints';
import type { Credit, CreatePaymentRequest } from '../../types';
import type { Transaction, Seller, CreateTransactionRequest, UpdateTransactionRequest, CreateSellerRequest, SackEntry } from '../../types';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import isBetween from 'dayjs/plugin/isBetween';
import SignatureModal from '../../components/Signature/SignatureModal';
import { exportToCsv } from '../../utils/exportCsv';

dayjs.extend(isBetween);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const DATE_FORMAT = 'MM/DD/YY';

interface SackRow {
  sacks: number | null;
  weightKg: number | null;
}

function computeSackTotals(rows: SackRow[], price: number | null) {
  const valid = rows.filter(r => r.sacks && r.sacks > 0 && r.weightKg && r.weightKg > 0);
  const totalSacks = valid.reduce((s, r) => s + (r.sacks ?? 0), 0);
  const grossWeight = valid.reduce((s, r) => s + (r.weightKg ?? 0), 0);
  const tareWeight = totalSacks > 1 ? Math.round(totalSacks * 0.3) : totalSacks === 1 ? 0.5 : 0;
  const netWeight = Math.round((grossWeight - tareWeight) * 100) / 100;
  const totalAmount = price && netWeight > 0 ? Math.round(netWeight * price * 100) / 100 : 0;
  return { totalSacks, grossWeight, tareWeight, netWeight, totalAmount };
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [selectedTxnId, setSelectedTxnId] = useState<string | null>(null);
  const [hasCredit, setHasCredit] = useState(false);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [sellerFilter, setSellerFilter] = useState<string | undefined>(undefined);
  const [newSellerName, setNewSellerName] = useState('');
  const [sackRows, setSackRows] = useState<SackRow[]>([{ sacks: null, weightKg: null }]);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [selectedSellerBalance, setSelectedSellerBalance] = useState<number | null>(null);
  const [selectedSellerTotalSales, setSelectedSellerTotalSales] = useState<number | null>(null);
  const [sellerCredits, setSellerCredits] = useState<Credit[]>([]);
  const [payCredit, setPayCredit] = useState(false);
  const [selectedCreditId, setSelectedCreditId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState<number | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState<Transaction | null>(null);
  const [receiptTotalSales, setReceiptTotalSales] = useState(0);
  const [receiptCABalance, setReceiptCABalance] = useState(0);
  const [receiptDeduction, setReceiptDeduction] = useState<number>(0);

  const fetchSellers = useCallback(async () => {
    try {
      const data = await sellersApi.getAll();
      setSellers(data);
    } catch { /* ignore */ }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await transactionsApi.getAll();
      setTransactions(data);
    } catch {
      message.error('Failed to load purchases');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
    fetchSellers();
    priceHistoryApi.getCurrent().then((r) => setCurrentPrice(r.data.pricePerKg)).catch(() => {});
  }, [fetchTransactions, fetchSellers]);

  const openCreate = () => {
    form.resetFields();
    setHasCredit(false);
    setNewSellerName('');
    setSackRows([{ sacks: null, weightKg: null }]);
    setSelectedSellerBalance(null);
    setSelectedSellerTotalSales(null);
    setSellerCredits([]);
    setPayCredit(false);
    setSelectedCreditId(null);
    setPayAmount(null);
    setModalOpen(true);
  };

  const handleAddNewSeller = async () => {
    if (!newSellerName.trim()) return;
    try {
      const req: CreateSellerRequest = { fullName: newSellerName.trim() };
      const { data } = await sellersApi.create(req);
      message.success(`Seller "${data.fullName}" created`);
      await fetchSellers();
      form.setFieldsValue({ sellerId: data.id });
      setNewSellerName('');
    } catch {
      message.error('Failed to create seller');
    }
  };

  const addSackRow = () => setSackRows(prev => {
    const lastRow = [...prev].reverse().find(r => r.sacks && r.sacks > 0);
    return [...prev, {
      sacks: lastRow?.sacks ?? null,
      weightKg: null,
    }];
  });
  const removeSackRow = (idx: number) => setSackRows(prev => prev.filter((_, i) => i !== idx));
  const updateSackRow = (idx: number, field: keyof SackRow, value: number | null) => {
    setSackRows(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r));
  };

  const totals = computeSackTotals(sackRows, currentPrice);

  const handleCreate = async (values: {
    sellerId: string;
    date: dayjs.Dayjs;
    hasCredit: boolean;
    creditAmount?: number;
    notes?: string;
  }) => {
    const validEntries: SackEntry[] = sackRows
      .filter(r => r.sacks && r.sacks > 0 && r.weightKg && r.weightKg > 0)
      .map(r => ({ sacks: r.sacks!, weightKg: r.weightKg! }));

    if (validEntries.length === 0) {
      message.error('Add at least one sack entry with valid values');
      return;
    }

    const req: CreateTransactionRequest = {
      sellerId: values.sellerId,
      date: values.date.format('YYYY-MM-DD'),
      sackEntries: validEntries,
      hasCredit: values.hasCredit ?? false,
      creditAmount: values.creditAmount,
      notes: values.notes,
    };
    try {
      const { data } = await transactionsApi.create(req);
      message.success(`Purchase created: ₱${data.totalAmount.toFixed(2)}`);

      // Process C.A. payment if selected
      if (payCredit && selectedCreditId && payAmount && payAmount > 0) {
        try {
          const payReq: CreatePaymentRequest = {
            creditId: selectedCreditId,
            paymentDate: values.date.format('YYYY-MM-DD'),
            amountPaid: payAmount,
          };
          await paymentsApi.create(payReq);
          message.success(`C.A. payment of ₱${payAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} recorded`);

          // Print separate C.A. payment receipt
          const credit = sellerCredits.find(c => c.id === selectedCreditId);
          if (credit) {
            printPaymentReceipt({
              sellerName: data.sellerName,
              paymentDate: values.date.format('YYYY-MM-DD'),
              amountPaid: payAmount,
              creditAmountBorrowed: credit.amountBorrowed,
              previousBalance: credit.balanceRemaining,
              newBalance: credit.balanceRemaining - payAmount,
            });
          }
        } catch {
          message.warning('Purchase created but C.A. payment failed. Please record payment separately.');
        }
      }

      setModalOpen(false);
      setSelectedTxnId(data.id);
      setSignatureModalOpen(true);
      fetchTransactions();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to create purchase');
    }
  };

  const openEdit = (txn: Transaction) => {
    setEditingTxn(txn);
    editForm.setFieldsValue({
      date: dayjs(txn.date),
      notes: txn.notes,
    });
    setEditModalOpen(true);
  };

  const handleEdit = async (values: { date: dayjs.Dayjs; notes?: string }) => {
    if (!editingTxn) return;
    const req: UpdateTransactionRequest = {
      date: values.date.format('YYYY-MM-DD'),
      notes: values.notes,
    };
    try {
      await transactionsApi.update(editingTxn.id, req);
      message.success('Purchase updated');
      setEditModalOpen(false);
      fetchTransactions();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      message.error(error.response?.data?.detail || 'Failed to update purchase');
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

  const openReceiptModal = async (txn: Transaction) => {
    setReceiptTxn(txn);
    let totalSales = 0;
    let outstandingCA = 0;
    try {
      const profile = await sellersApi.getProfile(txn.sellerId);
      totalSales = profile.totalAmountEarned;
      outstandingCA = profile.outstandingBalance;
    } catch { /* proceed without seller data */ }
    setReceiptTotalSales(totalSales);
    setReceiptCABalance(outstandingCA);
    setReceiptDeduction(outstandingCA);
    setReceiptModalOpen(true);
  };

  const printReceiptWithDeduction = (txn: Transaction, totalSales: number, deductionAmount: number) => {
    const netPayout = totalSales - deductionAmount;

    const printWindow = window.open('', '_blank', 'width=500,height=700');
    if (!printWindow) {
      message.error('Please allow popups for this site');
      return;
    }

    const entries = txn.sackEntries ?? [];
    const hasSackData = entries.length > 0 && txn.numberOfSacks > 0;

    // Build sack entries HTML
    let sackEntriesHtml = '';
    if (hasSackData) {
      sackEntriesHtml = entries.map(e => `
        <div class="sack-row">
          <span class="sack-count">${e.sacks}</span>
          <span class="sack-dash"> — </span>
          <span class="sack-weight">${e.weightKg.toFixed(0)}</span>
        </div>
      `).join('');
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Purchase Receipt</title>
        <style>
          @page { size: 148.5mm 210mm; margin: 8mm; }
          body { font-family: 'Courier New', monospace; padding: 10px; max-width: 380px; margin: 0 auto; font-size: 13px; }
          .business-header { text-align: center; margin-bottom: 6px; }
          .business-header .biz-name { font-size: 16px; font-weight: bold; letter-spacing: 1px; }
          .business-header .biz-address, .business-header .biz-contact { font-size: 10px; color: #555; }
          .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 6px; margin-bottom: 10px; }
          .header .title { font-size: 18px; font-weight: bold; letter-spacing: 2px; }
          .header .seller { font-size: 15px; margin-top: 3px; }
          .header .date { font-size: 12px; color: #555; }
          .section { margin: 8px 0; }
          .sack-row { display: flex; gap: 4px; font-size: 14px; line-height: 1.5; }
          .sack-count { width: 30px; text-align: right; }
          .sack-weight { width: 60px; text-align: right; }
          .totals-line { display: flex; justify-content: space-between; border-top: 1px dashed #999; padding-top: 3px; margin-top: 3px; font-weight: bold; font-size: 14px; }
          .calc-row { display: flex; justify-content: space-between; margin: 3px 0; font-size: 13px; }
          .calc-label { color: #555; }
          .calc-value { font-weight: bold; }
          .divider { border-top: 2px dashed #333; margin: 8px 0; }
          .divider-light { border-top: 1px dashed #ccc; margin: 6px 0; }
          .grand-total { text-align: center; font-size: 20px; font-weight: bold; margin: 10px 0; padding: 6px; border: 2px solid #333; }
          .deduction { color: #dc2626; }
          .payout { color: #059669; }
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
          <div class="title">PURCHASE RECEIPT</div>
          <div class="seller">${txn.sellerName}</div>
          <div class="date">${dayjs(txn.date).format(DATE_FORMAT)}</div>
        </div>

        ${hasSackData ? `
          <div class="section">
            ${sackEntriesHtml}
            <div class="totals-line">
              <span>${txn.numberOfSacks} sacks</span>
              <span>${txn.grossWeightKg.toFixed(0)} kg</span>
            </div>
          </div>

          <div class="section">
            <div class="calc-row">
              <span class="calc-label">Gross Weight:</span>
              <span class="calc-value">${txn.grossWeightKg.toFixed(2)} kg</span>
            </div>
            <div class="calc-row">
              <span class="calc-label">Tare (${txn.numberOfSacks} × 0.3):</span>
              <span class="calc-value deduction">−${txn.tareWeight.toFixed(2)} kg</span>
            </div>
            <div class="divider-light"></div>
            <div class="calc-row">
              <span class="calc-label">Net Weight:</span>
              <span class="calc-value">${txn.weightKg.toFixed(2)} kg</span>
            </div>
          </div>
          <div class="divider"></div>
        ` : `
          <div class="section">
            <div class="calc-row">
              <span class="calc-label">Weight:</span>
              <span class="calc-value">${txn.weightKg.toFixed(2)} kg</span>
            </div>
          </div>
          <div class="divider"></div>
        `}

        <div class="section">
          <div class="calc-row">
            <span class="calc-label">${txn.weightKg.toFixed(2)} kg × ₱${txn.pricePerKg.toFixed(2)}</span>
            <span class="calc-value">=</span>
          </div>
        </div>

        <div class="grand-total">₱${txn.totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</div>

        ${txn.hasCredit ? '<div style="text-align:center;color:#dc2626;font-weight:bold;margin-bottom:6px;font-size:12px;">* C.A. / Utang Deducted *</div>' : ''}
        ${txn.notes ? `<div class="calc-row"><span class="calc-label">Notes:</span><span class="calc-value">${txn.notes}</span></div>` : ''}

        ${totalSales > 0 || deductionAmount > 0 ? `
          <div class="divider"></div>
          <div class="section">
            <div class="calc-row">
              <span class="calc-label">Total Sales:</span>
              <span class="calc-value">₱${totalSales.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
            </div>
            ${deductionAmount > 0 ? `
              <div class="calc-row">
                <span class="calc-label">C.A. Deduction:</span>
                <span class="calc-value deduction">−₱${deductionAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
              </div>
              <div class="divider-light"></div>
              <div style="text-align:center;font-size:11px;color:#666;margin:4px 0;">
                ₱${totalSales.toLocaleString('en-PH', { minimumFractionDigits: 2 })} − ₱${deductionAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} = ₱${netPayout.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
              </div>
              <div class="calc-row">
                <span class="calc-label">Net Payout:</span>
                <span class="calc-value ${netPayout >= 0 ? 'payout' : 'deduction'}">₱${netPayout.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div class="footer">
          <div>Receipt #${txn.id.slice(0, 8).toUpperCase()}</div>
          <div>${dayjs().format('YYYY-MM-DD HH:mm:ss')}</div>
        </div>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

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
    exportToCsv(`purchases_${dayjs().format('YYYY-MM-DD')}.csv`, filtered, [
      { key: 'date', header: 'Date', format: (v) => dayjs(v as string).format('YYYY-MM-DD') },
      { key: 'sellerName', header: 'Seller' },
      { key: 'numberOfSacks', header: 'Sacks' },
      { key: 'grossWeightKg', header: 'Gross (kg)', format: (v) => (v as number).toFixed(2) },
      { key: 'tareWeight', header: 'Tare (kg)', format: (v) => (v as number).toFixed(2) },
      { key: 'weightKg', header: 'Net Weight (kg)', format: (v) => (v as number).toFixed(2) },
      { key: 'pricePerKg', header: 'Price/Kg', format: (v) => (v as number).toFixed(2) },
      { key: 'totalAmount', header: 'Total Amount', format: (v) => (v as number).toFixed(2) },
      { key: 'hasCredit', header: 'Has Credit', format: (v) => (v ? 'Yes' : 'No') },
      { key: 'notes', header: 'Notes', format: (v) => (v as string) || '' },
    ]);
    message.success(`Exported ${filtered.length} purchases`);
  };

  const columns: ColumnsType<Transaction> = [
    {
      title: 'Date',
      dataIndex: 'date',
      render: (val: string) => dayjs(val).format(DATE_FORMAT),
      sorter: (a, b) => dayjs(a.date).unix() - dayjs(b.date).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Seller',
      dataIndex: 'sellerName',
      render: (val: string) => <Text strong>{val}</Text>,
    },
    {
      title: 'Sacks',
      dataIndex: 'numberOfSacks',
      render: (val: number) => val > 0 ? val : '-',
      align: 'right' as const,
    },
    {
      title: 'Net Wt (kg)',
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
        <Text strong style={{ color: '#6366f1' }}>₱{val.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</Text>
      ),
      align: 'right' as const,
      sorter: (a, b) => a.totalAmount - b.totalAmount,
    },
    {
      title: 'Credit',
      dataIndex: 'hasCredit',
      render: (val: boolean) =>
        val ? <Tag color="red">With C.A.</Tag> : <Tag color="green">No Credit</Tag>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Edit">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => openEdit(record)}
            />
          </Tooltip>
          <Tooltip title="Print Receipt">
            <Button
              type="text"
              icon={<PrinterOutlined />}
              onClick={() => openReceiptModal(record)}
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
      <div className="page-header">
        <div>
          <Title level={4} className="page-title">Purchases</Title>
          <Text type="secondary">Track all copra purchases</Text>
        </div>
        <Space>
          <Tooltip title="Export filtered purchases to CSV">
            <Button icon={<DownloadOutlined />} onClick={handleExportCsv} className="btn-rounded">
              Export CSV
            </Button>
          </Tooltip>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
            className="gradient-btn">
            New Purchase
          </Button>
        </Space>
      </div>

      {/* Filters */}
      <Card styles={{ body: { padding: '12px 20px' } }} className="filter-card">
        <Space wrap>
          <FilterOutlined className="text-muted-icon" />
          <RangePicker
            value={dateRange}
            onChange={(vals) => setDateRange(vals as [dayjs.Dayjs, dayjs.Dayjs] | null)}
            style={{ borderRadius: 8 }}
            allowClear
            format={DATE_FORMAT}
            placeholder={['Start Date', 'End Date']}
          />
          <Select
            placeholder="Filter by seller"
            allowClear
            style={{ width: 200 }}
            value={sellerFilter}
            onChange={setSellerFilter}
            showSearch
            optionFilterProp="label"
            filterOption={(input, option) =>
              (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
            }
            options={sellers.map((s) => ({ value: s.id, label: s.fullName }))}
          />
          {(dateRange || sellerFilter) && (
            <Button type="link" onClick={() => { setDateRange(null); setSellerFilter(undefined); }}>
              Clear Filters
            </Button>
          )}
          <Text type="secondary" style={{ fontSize: 12 }}>
            Showing {filtered.length} of {transactions.length} purchases
          </Text>
        </Space>
      </Card>

      <Row gutter={16} className="section-gap">
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-indigo">
            <Statistic title="Filtered Purchases" value={filtered.length} prefix={<ShoppingCartOutlined className="icon-indigo" />} />
          </Card>
        </Col>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-green">
            <Statistic title="Total Weight" value={totalWeight} precision={2} suffix="kg" valueStyle={{ color: '#10b981' }} />
          </Card>
        </Col>
        <Col xs={8}>
          <Card styles={{ body: { padding: '16px 20px' } }} className="stat-card-amber">
            <Statistic title="Total Revenue" value={totalRevenue} precision={2} prefix="₱" valueStyle={{ color: '#f59e0b' }} />
          </Card>
        </Col>
      </Row>

      <Card styles={{ body: { padding: 20 } }} className="card-rounded">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filtered}
          loading={loading}
          pagination={{ pageSize: 15, showSizeChanger: true, showTotal: (t) => `${t} purchases` }}
          summary={(data) => {
            const tw = data.reduce((s, r) => s + r.weightKg, 0);
            const ta = data.reduce((s, r) => s + r.totalAmount, 0);
            return (
              <Table.Summary.Row style={{ background: '#fafafa' }}>
                <Table.Summary.Cell index={0} colSpan={3}>
                  <strong>Page Total</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={3} align="right">
                  <strong>{tw.toFixed(2)}</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4} />
                <Table.Summary.Cell index={5} align="right">
                <strong className="table-summary-total">₱{ta.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={6} colSpan={2} />
              </Table.Summary.Row>
            );
          }}
        />
      </Card>

      {/* Create Purchase Modal */}
      <Modal
        title="New Purchase"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
        width={600}
      >
        {currentPrice && (
          <Card size="small" className="info-card-blue">
            <DollarOutlined className="icon-blue" style={{ marginRight: 8 }} />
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
              placeholder="Select or create seller"
              optionFilterProp="label"
              filterOption={(input, option) =>
                (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
              }
              options={sellers.map((s) => ({ value: s.id, label: s.fullName }))}
              style={{ borderRadius: 8 }}
              onChange={(sellerId: string) => {
                setSelectedSellerBalance(null);
                setSelectedSellerTotalSales(null);
                setSellerCredits([]);
                setPayCredit(false);
                setSelectedCreditId(null);
                setPayAmount(null);
                sellersApi.getProfile(sellerId).then(p => {
                  setSelectedSellerBalance(p.outstandingBalance);
                  setSelectedSellerTotalSales(p.totalAmountEarned);
                }).catch(() => {});
                creditsApi.getAll(undefined, sellerId).then(credits => {
                  const unpaid = credits.filter((c: Credit) => c.status !== 'Paid');
                  setSellerCredits(unpaid);
                }).catch(() => {});
              }}
              dropdownRender={(menu) => (
                <>
                  {menu}
                  <Divider style={{ margin: '8px 0' }} />
                  <Space style={{ padding: '0 8px 4px' }}>
                    <Input
                      placeholder="New seller name"
                      value={newSellerName}
                      onChange={(e) => setNewSellerName(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      style={{ width: 200 }}
                    />
                    <Button type="text" icon={<PlusOutlined />} onClick={handleAddNewSeller}>
                      Add
                    </Button>
                  </Space>
                </>
              )}
            />
          </Form.Item>

          {/* Show seller's existing C.A. balance after seller is selected */}
          {selectedSellerBalance !== null && selectedSellerBalance > 0 && (
            <Card size="small" style={{ marginBottom: 12, background: '#fef2f2', borderColor: '#fecaca' }}>
              <Text type="danger" strong>
                ⚠ Existing C.A. Balance: ₱{selectedSellerBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
              </Text>
              {selectedSellerTotalSales !== null && (
                <div style={{ marginTop: 4 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Total Sales to Date: ₱{selectedSellerTotalSales.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </Text>
                </div>
              )}
            </Card>
          )}

          <Form.Item
            name="date"
            label="Purchase Date"
            rules={[{ required: true }]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%', borderRadius: 8 }} format={DATE_FORMAT} />
          </Form.Item>

          {/* Sack Weight Entries */}
          <div className="sack-weights-section">
            <Text strong style={{ display: 'block', marginBottom: 8 }}>Sack Weights</Text>
            {sackRows.map((row, idx) => (
              <Row key={idx} gutter={8} align="middle" style={{ marginBottom: 6 }}>
                <Col span={6}>
                  <InputNumber
                    min={1}
                    placeholder="Sacks"
                    value={row.sacks}
                    onChange={(v) => updateSackRow(idx, 'sacks', v)}
                    style={{ width: '100%' }}
                    addonAfter="pcs"
                  />
                </Col>
                <Col span={1} style={{ textAlign: 'center' }}>
                  <Text type="secondary">—</Text>
                </Col>
                <Col span={10}>
                  <InputNumber
                    min={0.01}
                    step={1}
                    precision={2}
                    placeholder="Weight (kg)"
                    value={row.weightKg}
                    onChange={(v) => updateSackRow(idx, 'weightKg', v)}
                    style={{ width: '100%' }}
                    addonAfter="kg"
                  />
                </Col>
                <Col span={5} style={{ textAlign: 'right' }}>
                  {sackRows.length > 1 && (
                    <Button
                      type="text"
                      danger
                      icon={<MinusCircleOutlined />}
                      onClick={() => removeSackRow(idx)}
                      size="small"
                    />
                  )}
                </Col>
              </Row>
            ))}
            <Space style={{ width: '100%', marginTop: 4 }}>
              <Button type="dashed" onClick={addSackRow} icon={<PlusOutlined />} style={{ flex: 1 }}>
                Add Row
              </Button>
              {sackRows.length > 1 && sackRows.some(r => r.weightKg && r.weightKg > 0) && (
                <Tooltip title="Copy first row's weight to all empty weight fields">
                  <Button
                    onClick={() => {
                      const ref = sackRows.find(r => r.weightKg && r.weightKg > 0);
                      if (ref) {
                        setSackRows(prev => prev.map(r => ({
                          ...r,
                          weightKg: r.weightKg ?? ref.weightKg,
                        })));
                      }
                    }}
                  >
                    Fill Weights
                  </Button>
                </Tooltip>
              )}
            </Space>
          </div>

          {/* Computation Summary */}
          {totals.totalSacks > 0 && (
            <Card size="small" style={{ marginBottom: 16, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
              <Row gutter={8}>
                <Col span={12}>
                  <Text type="secondary">Sacks:</Text> <Text strong>{totals.totalSacks}</Text>
                </Col>
                <Col span={12}>
                  <Text type="secondary">Gross:</Text> <Text strong>{totals.grossWeight.toFixed(2)} kg</Text>
                </Col>
              </Row>
              <Row gutter={8}>
                <Col span={12}>
                  <Text type="secondary">Tare ({totals.totalSacks > 1 ? `${totals.totalSacks} × 0.3` : '1 sack = 0.5'}):</Text>{' '}
                  <Text strong style={{ color: '#dc2626' }}>−{totals.tareWeight.toFixed(2)} kg</Text>
                </Col>
                <Col span={12}>
                  <Text type="secondary">Net:</Text> <Text strong>{totals.netWeight.toFixed(2)} kg</Text>
                </Col>
              </Row>
              {totals.totalAmount > 0 && (
                <>
                  <Divider style={{ margin: '8px 0' }} />
                  <div className="sack-total-preview">
                    <Text style={{ fontSize: 11, color: '#666' }}>
                      {totals.netWeight.toFixed(2)} kg × ₱{currentPrice?.toFixed(2)} =
                    </Text>
                    <br />
                    <Text strong style={{ color: '#059669', fontSize: 20 }}>
                      ₱{totals.totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </Text>
                  </div>
                </>
              )}
            </Card>
          )}

          <Form.Item name="hasCredit" label="Has Credit / C.A. (Utang)?" valuePropName="checked">
            <Switch onChange={setHasCredit} />
          </Form.Item>

          {hasCredit && (
            <>
              <Form.Item
                name="creditAmount"
                label="Credit Amount (₱)"
                rules={[{ required: true, message: 'Enter credit amount' }]}
              >
                <InputNumber min={0.01} precision={2} style={{ width: '100%', borderRadius: 8 }} placeholder="Amount to borrow" />
              </Form.Item>
            </>
          )}

          {/* Pay Existing C.A. */}
          {sellerCredits.length > 0 && (
            <Card size="small" style={{ marginBottom: 12, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: payCredit ? 12 : 0 }}>
                <Text strong style={{ color: '#166534' }}>💳 Pay Existing C.A.?</Text>
                <Switch checked={payCredit} onChange={(checked) => { setPayCredit(checked); if (!checked) { setSelectedCreditId(null); setPayAmount(null); } }} />
              </div>
              {payCredit && (
                <>
                  <Form.Item label="Select Credit" style={{ marginBottom: 8 }}>
                    <Select
                      placeholder="Select credit to pay"
                      value={selectedCreditId}
                      onChange={(v) => { setSelectedCreditId(v); setPayAmount(null); }}
                      options={sellerCredits.map(c => ({
                        value: c.id,
                        label: `₱${c.balanceRemaining.toLocaleString('en-PH', { minimumFractionDigits: 2 })} remaining (borrowed ₱${c.amountBorrowed.toLocaleString('en-PH', { minimumFractionDigits: 2 })})`,
                      }))}
                    />
                  </Form.Item>
                  {selectedCreditId && (
                    <Form.Item label="Payment Amount (₱)" style={{ marginBottom: 0 }}>
                      <InputNumber
                        min={0.01}
                        max={sellerCredits.find(c => c.id === selectedCreditId)?.balanceRemaining}
                        precision={2}
                        style={{ width: '100%', borderRadius: 8 }}
                        placeholder="Amount to deduct from C.A."
                        value={payAmount}
                        onChange={(v) => setPayAmount(v)}
                      />
                    </Form.Item>
                  )}
                </>
              )}
            </Card>
          )}

          <Form.Item name="notes" label="Notes (optional)">
            <Input.TextArea rows={2} placeholder="Any remarks or notes for this purchase" style={{ borderRadius: 8 }} />
          </Form.Item>

          <Form.Item className="form-footer">
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit"
                className="gradient-btn-submit">
                Create Purchase
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit Purchase Modal */}
      <Modal
        title="Edit Purchase"
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {editingTxn && (
          <Form form={editForm} layout="vertical" onFinish={handleEdit}>
            <Form.Item label="Seller">
              <Input value={editingTxn.sellerName} disabled />
            </Form.Item>
            <Form.Item
              name="date"
              label="Purchase Date"
              rules={[{ required: true }]}
            >
              <DatePicker style={{ width: '100%', borderRadius: 8 }} format={DATE_FORMAT} />
            </Form.Item>
            {editingTxn.numberOfSacks > 0 && (
              <Form.Item label="Sack Details">
                <div className="sack-details-readonly">
                  {(editingTxn.sackEntries ?? []).map((e, i) => (
                    <div key={i}>{e.sacks} — {e.weightKg.toFixed(0)} kg</div>
                  ))}
                  <Divider style={{ margin: '4px 0' }} />
                  <div><strong>{editingTxn.numberOfSacks} sacks, Gross: {editingTxn.grossWeightKg.toFixed(2)} kg</strong></div>
                  <div>Tare: −{editingTxn.tareWeight.toFixed(2)} kg</div>
                  <div><strong>Net: {editingTxn.weightKg.toFixed(2)} kg</strong></div>
                </div>
              </Form.Item>
            )}
            <Form.Item label="Total">
              <Input value={`₱${editingTxn.totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`} disabled />
            </Form.Item>
            <Form.Item name="notes" label="Notes (optional)">
              <Input.TextArea rows={2} style={{ borderRadius: 8 }} />
            </Form.Item>
            <Form.Item className="form-footer">
              <Space>
                <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
                <Button type="primary" htmlType="submit" className="gradient-btn-submit">
                  Save Changes
                </Button>
              </Space>
            </Form.Item>
          </Form>
        )}
      </Modal>

      {/* Receipt Deduction Modal */}
      <Modal
        title="Print Receipt"
        open={receiptModalOpen}
        onCancel={() => setReceiptModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setReceiptModalOpen(false)}>Cancel</Button>,
          <Button key="print" type="primary" icon={<PrinterOutlined />} onClick={() => {
            if (receiptTxn) {
              printReceiptWithDeduction(receiptTxn, receiptTotalSales, receiptDeduction);
              setReceiptModalOpen(false);
            }
          }}>Print Receipt</Button>,
        ]}
      >
        {receiptTxn && (
          <div>
            <Row gutter={[16, 12]}>
              <Col span={12}>
                <Text type="secondary">Seller</Text>
                <div><Text strong>{receiptTxn.sellerName}</Text></div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Total Sales</Text>
                <div><Text strong>₱{receiptTotalSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text></div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Outstanding C.A. Balance</Text>
                <div><Text strong style={{ color: receiptCABalance > 0 ? '#ff4d4f' : undefined }}>₱{receiptCABalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text></div>
              </Col>
              <Col span={12}>
                <Text type="secondary">C.A. Deduction</Text>
                <div>
                  <InputNumber
                    style={{ width: '100%' }}
                    min={0}
                    max={Math.min(receiptCABalance, receiptTotalSales)}
                    value={receiptDeduction}
                    onChange={(val) => setReceiptDeduction(val ?? 0)}
                    formatter={(value) => `₱ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => Number(value?.replace(/₱\s?|(,*)/g, '') || 0)}
                  />
                </div>
              </Col>
            </Row>
            <Divider />
            <div style={{ textAlign: 'center' }}>
              <Text type="secondary">Net Payout</Text>
              <div>
                <Text strong style={{ fontSize: 24, color: '#6366f1' }}>
                  ₱{(receiptTotalSales - receiptDeduction).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </Text>
              </div>
            </div>
          </div>
        )}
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
