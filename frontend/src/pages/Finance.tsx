import { useState, useEffect, useCallback } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, InputNumber, DatePicker, Tabs, message, Col, Row, Empty } from 'antd';
import { WalletOutlined, PrinterOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;
const SEGMENT_COLORS = ['#F45B9E', '#1C8EFF', '#10B981', '#F59E0B', '#9333EA'];

export default function Finance() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [pnl, setPnl] = useState<any>({
    totalRevenue: 0,
    collectedRevenue: 0,
    pendingReceivables: 0,
    netProfit: 0,
    categories: [],
  });
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [form] = Form.useForm();
  const [expenseForm] = Form.useForm();

  const fetchFinance = useCallback(async () => {
    try {
      const [invRes, pnlRes, expRes] = await Promise.all([
        api.get('/finance/invoices'),
        api.get('/finance/pnl'),
        api.get('/finance/expenses'),
      ]);
      setInvoices(Array.isArray(invRes.data) ? invRes.data : []);
      setExpenses(Array.isArray(expRes.data) ? expRes.data : []);
      if (pnlRes.data) {
        setPnl(pnlRes.data);
      }
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load financial data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFinance();
  }, [fetchFinance]);

  useRealtime(['finance', 'bookings', 'events'], fetchFinance);

  const handleRecordPayment = (record: any) => {
    setSelectedInvoice(record);
    form.setFieldsValue({
      amount: Number(record.balance || 0),
      mode: 'BankTransfer',
      gatewayRef: '',
    });
    setIsModalOpen(true);
  };

  const submitPayment = async (values: any) => {
    if (!selectedInvoice) return;
    try {
      await api.post('/finance/payments', {
        invoiceId: selectedInvoice.id,
        amount: values.amount,
        mode: values.mode,
        gatewayRef: values.gatewayRef,
      });
      setIsModalOpen(false);
      form.resetFields();
      message.success(
        `Payment of ₹${Number(values.amount).toLocaleString('en-IN')} recorded against ${selectedInvoice.invoiceNumber}.`,
      );
      fetchFinance();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to record payment');
    }
  };

  const handleCreateExpense = async (values: any) => {
    try {
      await api.post('/finance/expenses', {
        ...values,
        expenseDate: values.expenseDate ? values.expenseDate.format('YYYY-MM-DD') : undefined,
      });
      setIsExpenseModalOpen(false);
      expenseForm.resetFields();
      message.success('Expense recorded.');
      fetchFinance();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to record expense');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await api.delete(`/finance/expenses/${id}`);
      message.success('Expense removed.');
      fetchFinance();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to delete expense');
    }
  };

  const handlePrintInvoice = (record: any) => {
    const contact = record.booking?.quotation?.lead?.contact;
    const clientName = contact ? `${contact.firstName} ${contact.lastName}` : 'Client';
    const win = window.open('', '_blank', 'width=800,height=900');
    if (!win) {
      message.warning('Please allow pop-ups to print or save the invoice PDF.');
      return;
    }
    const html = `<!doctype html>
<html><head><title>${record.invoiceNumber}</title>
<style>
  body { font-family: Arial, sans-serif; padding: 40px; color: #111827; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #1C8EFF; padding-bottom: 16px; margin-bottom: 24px; }
  .brand { font-size: 24px; font-weight: 800; color: #111827; }
  .brand span { color: #1C8EFF; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; }
  th, td { border-bottom: 1px solid #E5E7EB; padding: 12px 8px; text-align: left; }
  .totals { margin-top: 24px; width: 320px; margin-left: auto; }
  .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
  .grand { font-weight: 800; font-size: 18px; border-top: 2px solid #111827; padding-top: 10px; }
</style></head><body>
  <div class="header">
    <div><div class="brand">eventhub<span>.</span></div><div>Tax / Proforma Invoice</div></div>
    <div style="text-align:right"><strong>${record.invoiceNumber}</strong><br/>Status: ${record.status}<br/>Due: ${String(record.dueDate || '').slice(0, 10)}</div>
  </div>
  <div><strong>Billed To:</strong> ${clientName}<br/><strong>Booking Ref:</strong> ${record.booking?.bookingRef || '—'}</div>
  <table>
    <thead><tr><th>Description</th><th>Type</th><th>Subtotal</th><th>GST (18%)</th><th>Total</th></tr></thead>
    <tbody><tr><td>${record.booking?.quotation?.lead?.eventType || 'Event'} Package</td><td>${record.type}</td><td>₹${Number(record.subtotal || 0).toLocaleString('en-IN')}</td><td>₹${Number(record.tax || 0).toLocaleString('en-IN')}</td><td>₹${Number(record.total || 0).toLocaleString('en-IN')}</td></tr></tbody>
  </table>
  <div class="totals">
    <div><span>Total Amount</span><span>₹${Number(record.total || 0).toLocaleString('en-IN')}</span></div>
    <div><span>Outstanding Balance</span><span>₹${Number(record.balance || 0).toLocaleString('en-IN')}</span></div>
    <div class="grand"><span>Paid</span><span>₹${(Number(record.total || 0) - Number(record.balance || 0)).toLocaleString('en-IN')}</span></div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body></html>`;
    win.document.write(html);
    win.document.close();
  };

  const pnlBreakdown = (pnl.categories || [])
    .filter((c: any) => Number(c.profit) > 0 || Number(c.revenue) > 0)
    .map((c: any, idx: number) => ({
      name: c.name,
      value: Number(c.profit > 0 ? c.profit : c.revenue),
      color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
    }));

  const columns = [
    {
      title: 'Invoice No',
      dataIndex: 'invoiceNumber',
      key: 'invoiceNumber',
      render: (id: string) => <span className="font-semibold text-[#1C8EFF]">{id}</span>,
    },
    {
      title: 'Booking',
      key: 'bookingRef',
      render: (_: any, r: any) => r.booking?.bookingRef || '—',
    },
    {
      title: 'Client Account',
      key: 'clientName',
      render: (_: any, r: any) => {
        const contact = r.booking?.quotation?.lead?.contact;
        return contact ? <span className="font-semibold text-[#111827]">{contact.firstName} {contact.lastName}</span> : '—';
      },
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => <Tag color={type === 'Tax' ? 'purple' : 'blue'}>{type}</Tag>,
    },
    {
      title: 'Gross Amount',
      dataIndex: 'total',
      key: 'total',
      render: (val: number) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
    },
    {
      title: 'Outstanding Balance',
      dataIndex: 'balance',
      key: 'balance',
      render: (val: number) => (
        <span className={Number(val) > 0 ? 'text-[#F43F5E] font-semibold' : 'text-[#64748B]'}>
          ₹{Number(val || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        let color = 'default';
        if (status === 'Paid') color = 'green';
        if (status === 'PartiallyPaid') color = 'orange';
        if (status === 'Issued') color = 'blue';
        return <Tag color={color}>{status}</Tag>;
      },
    },
    {
      title: 'Due Date',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (d: string) => (d ? String(d).slice(0, 10) : '—'),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: any) => (
        <Space size="small">
          {Number(record.balance) > 0 && (
            <Button
              size="small"
              type="primary"
              className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-lg"
              icon={<WalletOutlined />}
              onClick={() => handleRecordPayment(record)}
            >
              Collect
            </Button>
          )}
          <Button
            size="small"
            icon={<PrinterOutlined />}
            onClick={() => handlePrintInvoice(record)}
            className="rounded-lg"
          >
            PDF
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-[#64748B] text-xs m-0">Real-time GST invoices, expenses ledger, and PostgreSQL P&amp;L</p>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setIsExpenseModalOpen(true)}
          className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl"
        >
          Log Expense
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card className="saas-card">
            <Tabs
              items={[
                {
                  key: 'invoices',
                  label: `Billing Invoices (${invoices.length})`,
                  children: (
                    <Table
                      dataSource={invoices}
                      columns={columns}
                      rowKey="id"
                      loading={loading}
                      locale={{ emptyText: 'No invoices issued yet. Approve a quotation or confirm a booking to generate an invoice.' }}
                      pagination={false}
                    />
                  ),
                },
                {
                  key: 'expenses',
                  label: `Operating Expenses (${expenses.length})`,
                  children: (
                    <Table
                      dataSource={expenses}
                      rowKey="id"
                      loading={loading}
                      locale={{ emptyText: 'No operating expenses logged yet.' }}
                      pagination={false}
                      columns={[
                        { title: 'Category', dataIndex: 'category', key: 'category', render: (c) => <Tag color="magenta">{c}</Tag> },
                        { title: 'Description', dataIndex: 'description', key: 'description', render: (d) => d || '—' },
                        { title: 'Date', dataIndex: 'expenseDate', key: 'expenseDate', render: (d) => String(d).slice(0, 10) },
                        { title: 'Amount', dataIndex: 'amount', key: 'amount', render: (v) => <span className="font-bold text-[#F43F5E]">₹{Number(v || 0).toLocaleString('en-IN')}</span> },
                        { title: 'Status', dataIndex: 'status', key: 'status', render: (s) => <Tag color="green">{s}</Tag> },
                        {
                          title: 'Action',
                          key: 'action',
                          render: (_: any, r: any) => (
                            <Button size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteExpense(r.id)} />
                          ),
                        },
                      ]}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Per-Segment Net P&L" className="saas-card">
            {pnlBreakdown.length > 0 ? (
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={pnlBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pnlBreakdown.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#EEF1F6', borderRadius: 12 }}
                      formatter={(value: any) => `₹${Number(value).toLocaleString('en-IN')}`}
                    />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[220px] flex items-center justify-center">
                <Empty description="No segment revenue yet" />
              </div>
            )}
            <div className="mt-4 pt-4 border-t border-[#F1F5F9] space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#64748B]">Collected Revenue</span>
                <span className="text-[#1C8EFF] font-semibold">
                  ₹{Number(pnl.collectedRevenue || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#64748B]">Total Costs &amp; Expenses</span>
                <span className="text-[#F43F5E] font-semibold">
                  ₹{Number(pnl.totalCost || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748B] text-xs">Total Net Margins (INR)</span>
                <span className="text-xl font-extrabold text-[#10B981]">
                  ₹{Number(pnl.netProfit || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Modal
        title={selectedInvoice ? `Collect Payment for ${selectedInvoice.invoiceNumber}` : 'Record Receipt'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={submitPayment}>
          <div className="mb-4 text-sm">
            <span className="text-[#64748B]">Total Due: </span>
            <span className="text-[#111827] font-bold">
              ₹{Number(selectedInvoice?.balance || 0).toLocaleString('en-IN')}
            </span>
          </div>

          <Form.Item
            name="amount"
            label="Received Amount (₹)"
            rules={[
              { required: true, message: 'Please specify payment amount' },
              {
                validator: (_, value) => {
                  if (Number(value) > Number(selectedInvoice?.balance || 0)) {
                    return Promise.reject(new Error('Collected amount cannot exceed pending balance'));
                  }
                  if (Number(value) <= 0) {
                    return Promise.reject(new Error('Amount must be greater than zero'));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>

          <Form.Item name="mode" label="Payment Mode" rules={[{ required: true }]} initialValue="BankTransfer">
            <Select>
              <Option value="BankTransfer">Direct Bank Transfer</Option>
              <Option value="UPI">UPI Payment (GPay/PhonePe)</Option>
              <Option value="Card">Credit/Debit Card POS</Option>
              <Option value="Cash">Cash settlement</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="gatewayRef"
            label="Transaction Reference / Receipt ID"
            rules={[{ required: true, message: 'Receipt reference required' }]}
          >
            <Input placeholder="E.g., TXN-100499211" />
          </Form.Item>

          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                Submit Receipt
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Log Operating Expense"
        open={isExpenseModalOpen}
        onCancel={() => setIsExpenseModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={expenseForm} layout="vertical" onFinish={handleCreateExpense}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="category" label="Category" initialValue="Vendor" rules={[{ required: true }]}>
              <Select>
                <Option value="Vendor">Vendor</Option>
                <Option value="Fuel">Fuel</Option>
                <Option value="Marketing">Marketing</Option>
                <Option value="Salary">Salary</Option>
                <Option value="Operations">Operations</Option>
              </Select>
            </Form.Item>
            <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true }]} initialValue={10000}>
              <InputNumber style={{ width: '100%' }} min={1} />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="expenseDate" label="Expense Date">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="status" label="Status" initialValue="Approved">
              <Select>
                <Option value="Pending">Pending</Option>
                <Option value="Approved">Approved</Option>
                <Option value="Paid">Paid</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item name="description" label="Description">
            <Input placeholder="Optional details..." />
          </Form.Item>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsExpenseModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Save Expense</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
