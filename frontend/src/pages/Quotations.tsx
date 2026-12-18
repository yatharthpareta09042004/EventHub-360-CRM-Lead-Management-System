import { useState, useEffect, useCallback } from 'react';
import { Card, Table, Button, Tag, Space, Modal, Form, Select, InputNumber, DatePicker, Divider, message } from 'antd';
import { PlusOutlined, SendOutlined, CheckCircleOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Quotations() {
  const [quotations, setQuotations] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchData = useCallback(async () => {
    try {
      const [qRes, lRes] = await Promise.all([api.get('/quotations'), api.get('/leads')]);
      setQuotations(Array.isArray(qRes.data) ? qRes.data : []);
      setLeads(Array.isArray(lRes.data) ? lRes.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load quotations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useRealtime(['quotations', 'leads'], fetchData);

  const handleSendQuote = async (id: string) => {
    try {
      await api.patch(`/quotations/${id}/send`);
      message.success(`Quotation #${id} marked as Sent.`);
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to send quotation');
    }
  };

  const handleConvertBooking = async (record: any) => {
    try {
      const res = await api.post(`/quotations/${record.id}/convert-booking`);
      message.success(
        `Quotation #${record.id} approved! Booking ${res.data?.booking?.bookingRef} and Invoice ${res.data?.invoice?.invoiceNumber} created.`,
      );
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to convert quotation to booking');
    }
  };

  const handleCreateQuote = async (values: any) => {
    try {
      await api.post('/quotations', {
        leadId: values.leadId,
        total: values.total,
        estimatedCost: values.estimatedCost,
        expiryDate: values.expiryDate ? values.expiryDate.format('YYYY-MM-DD') : undefined,
      });
      setIsModalOpen(false);
      form.resetFields();
      message.success('New quotation drafted and saved.');
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to create quotation');
    }
  };

  const columns = [
    {
      title: 'Quotation ID',
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => <span className="font-semibold text-[#1C8EFF]">Q-{id}</span>,
    },
    {
      title: 'Lead Account',
      key: 'leadName',
      render: (_: any, r: any) => {
        const contact = r.lead?.contact;
        const name = contact ? `${contact.firstName} ${contact.lastName}` : '—';
        return <span className="font-semibold text-[#111827]">{name} ({r.lead?.eventType || 'Event'})</span>;
      },
    },
    {
      title: 'Revision',
      dataIndex: 'version',
      key: 'version',
      render: (v: number) => <Tag color="blue">v{v}</Tag>,
    },
    {
      title: 'Subtotal',
      dataIndex: 'subtotal',
      key: 'subtotal',
      render: (val: number) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`,
    },
    {
      title: 'GST (18%)',
      dataIndex: 'tax',
      key: 'tax',
      render: (val: number) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`,
    },
    {
      title: 'Total Amount',
      dataIndex: 'total',
      key: 'total',
      render: (val: number) => <span className="font-bold text-[#111827]">₹{Number(val || 0).toLocaleString('en-IN')}</span>,
    },
    {
      title: 'P&L Margin',
      dataIndex: 'margin',
      key: 'margin',
      render: (val: number) => <span className="text-[#10B981] font-semibold">₹{Number(val || 0).toLocaleString('en-IN')}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        let color = 'default';
        if (status === 'Approved') color = 'green';
        if (status === 'Sent') color = 'magenta';
        if (status === 'Draft') color = 'orange';
        return <Tag color={color}>{status}</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space size="middle">
          <Button
            size="small"
            type="text"
            icon={<SendOutlined />}
            onClick={() => handleSendQuote(record.id)}
            disabled={record.status === 'Approved'}
            style={{ color: '#1C8EFF' }}
          >
            Send
          </Button>
          <Button
            size="small"
            type="text"
            icon={<CheckCircleOutlined />}
            onClick={() => handleConvertBooking(record)}
            disabled={record.status === 'Approved' || (record.bookings && record.bookings.length > 0)}
            style={{ color: '#10B981' }}
          >
            Lock Booking
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-[#64748B] text-xs m-0">Catalog-driven costing sheets with automated 18% GST calculation</p>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setIsModalOpen(true)}
          className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl shadow-sm"
        >
          Draft Proposal
        </Button>
      </div>

      <Card className="saas-card">
        <Table
          dataSource={quotations}
          columns={columns}
          rowKey="id"
          loading={loading}
          locale={{ emptyText: 'No quotations drafted yet. Create a lead first, then draft a proposal.' }}
          pagination={false}
        />
      </Card>

      <Modal
        title="Draft Proposal & Margin Sheet"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreateQuote}>
          <Form.Item
            name="leadId"
            label="Associate CRM Lead"
            rules={[{ required: true, message: 'Please select an existing CRM lead' }]}
          >
            <Select placeholder="Select a CRM lead">
              {leads.map((l) => (
                <Option key={l.id} value={l.id}>
                  {l.contact?.firstName} {l.contact?.lastName} — {l.eventType} (Budget: ₹{Number(l.budget || 0).toLocaleString('en-IN')})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Divider orientation="left" className="text-[#64748B] text-xs">Pricing Details</Divider>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="total"
              label="Package Quoted Total (₹ incl. 18% GST)"
              rules={[{ required: true, message: 'Quotation total is required' }]}
              initialValue={500000}
            >
              <InputNumber style={{ width: '100%' }} min={1000} />
            </Form.Item>

            <Form.Item
              name="estimatedCost"
              label="Estimated Vendor/Ops Cost (₹)"
              rules={[{ required: true, message: 'Estimated cost is required' }]}
              initialValue={300000}
            >
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </div>

          <Form.Item name="expiryDate" label="Proposal Valid Until">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                Create Proposal Draft
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
