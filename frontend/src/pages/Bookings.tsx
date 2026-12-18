import { useState, useEffect, useCallback } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Form, DatePicker, message, Alert, Select, InputNumber } from 'antd';
import { PlusOutlined, SafetyCertificateOutlined, CalendarOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Bookings() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [logsModal, setLogsModal] = useState<any>(null);
  const [form] = Form.useForm();

  const fetchBookings = useCallback(async () => {
    try {
      const [bRes, lRes] = await Promise.all([api.get('/bookings'), api.get('/leads')]);
      setBookings(Array.isArray(bRes.data) ? bRes.data : []);
      setLeads(Array.isArray(lRes.data) ? lRes.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useRealtime(['bookings', 'leads'], fetchBookings);

  const handleCreateHold = async (values: any) => {
    try {
      setConflictMessage(null);
      const heldDate = values.dateRange ? values.dateRange.format('YYYY-MM-DD') : undefined;
      await api.post('/bookings', {
        leadId: values.leadId,
        resourceId: values.resourceId,
        heldFrom: heldDate ? `${heldDate}T09:00:00Z` : undefined,
        heldTo: heldDate ? `${heldDate}T23:00:00Z` : undefined,
        holdHours: values.holdHours,
        amount: values.amount,
      });

      setIsModalOpen(false);
      form.resetFields();
      message.success('Resource hold saved in PostgreSQL.');
      fetchBookings();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to place hold';
      if (err.response?.status === 409) {
        setConflictMessage(errMsg);
      }
      message.error(errMsg);
    }
  };

  const handleConfirm = async (id: string) => {
    try {
      await api.patch(`/bookings/${id}/confirm`);
      message.success('Booking confirmed. Event and Invoice synced.');
      fetchBookings();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to confirm booking');
    }
  };

  const handleOpenLogs = async (id: string) => {
    try {
      const res = await api.get(`/bookings/${id}/logs`);
      setLogsModal(res.data);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to fetch booking logs');
    }
  };

  const columns = [
    {
      title: 'Booking Ref',
      dataIndex: 'bookingRef',
      key: 'bookingRef',
      render: (ref: string) => <span className="font-semibold text-[#1C8EFF]">{ref}</span>,
    },
    {
      title: 'Client Account',
      key: 'clientName',
      render: (_: any, record: any) => {
        const contact = record.quotation?.lead?.contact;
        return contact ? <span className="font-semibold text-[#111827]">{contact.firstName} {contact.lastName}</span> : '—';
      },
    },
    {
      title: 'Type',
      key: 'eventType',
      render: (_: any, record: any) => (
        <Tag color="blue">{record.quotation?.lead?.eventType || 'Event'}</Tag>
      ),
    },
    {
      title: 'Held Resource',
      key: 'resource',
      render: (_: any, record: any) =>
        record.bookingHolds?.[0]?.resourceId || <span className="text-[#94A3B8]">—</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        let color = 'default';
        if (status === 'Confirmed') color = 'green';
        if (status === 'Tentative') color = 'gold';
        if (status === 'Completed') color = 'blue';
        return <Tag color={color}>{status}</Tag>;
      },
    },
    {
      title: 'Hold Expiration',
      dataIndex: 'holdExpiresAt',
      key: 'holdExpiresAt',
      render: (date: any) =>
        date ? (
          <span className="text-[#D97706] text-xs font-mono">
            {new Date(date).toLocaleString()}
          </span>
        ) : (
          <span className="text-[#94A3B8]">—</span>
        ),
    },
    {
      title: 'Order Value',
      key: 'revenue',
      render: (_: any, record: any) => (
        <span className="font-bold text-[#111827]">
          ₹{Number(record.quotation?.total || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      title: 'Created At',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (d: string) => (d ? String(d).slice(0, 10) : '—'),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space size="middle">
          {record.status === 'Tentative' && (
            <Button
              size="small"
              type="primary"
              className="bg-[#10B981] border-none hover:bg-[#059669]"
              icon={<SafetyCertificateOutlined />}
              onClick={() => handleConfirm(record.id)}
            >
              Confirm
            </Button>
          )}
          <Button
            size="small"
            onClick={() => handleOpenLogs(record.id)}
            className="rounded-lg border-[#E2E8F0] text-[#64748B]"
          >
            Logs
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-[#64748B] text-xs m-0">Conflict-free calendars and real-time database venue locks</p>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setConflictMessage(null);
            setIsModalOpen(true);
          }}
          className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl shadow-sm"
        >
          Block Resource / Hold
        </Button>
      </div>

      <Card className="saas-card">
        <Table
          dataSource={bookings}
          columns={columns}
          rowKey="id"
          loading={loading}
          locale={{ emptyText: 'No bookings or resource holds yet.' }}
          pagination={false}
        />
      </Card>

      <Modal
        title="Place Venue Block / Temporary Hold"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreateHold}>
          {conflictMessage && (
            <Alert
              message="Double Booking Conflict"
              description={conflictMessage}
              type="error"
              showIcon
              className="mb-4"
            />
          )}

          <Form.Item
            name="leadId"
            label="Select CRM Lead / Client"
            rules={[{ required: true, message: 'Please select a client lead' }]}
          >
            <Select placeholder="Select a CRM lead">
              {leads.map((l) => (
                <Option key={l.id} value={l.id}>
                  {l.contact?.firstName} {l.contact?.lastName} — {l.eventType}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="resourceId"
              label="Select Venue / Resource"
              rules={[{ required: true }]}
              initialValue="Main Banquet Hall"
            >
              <Select onChange={() => setConflictMessage(null)}>
                <Option value="Main Banquet Hall">Main Banquet Hall</Option>
                <Option value="Lawn A (Poolside)">Lawn A (Poolside)</Option>
                <Option value="Conference Room 1">Conference Room 1</Option>
                <Option value="RoofTop Lounge">RoofTop Lounge</Option>
              </Select>
            </Form.Item>

            <Form.Item
              name="amount"
              label="Package Value (₹)"
              rules={[{ required: true }]}
              initialValue={500000}
            >
              <InputNumber style={{ width: '100%' }} min={1000} />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="dateRange"
              label="Blocked Date"
              rules={[{ required: true, message: 'Please select date' }]}
            >
              <DatePicker style={{ width: '100%' }} onChange={() => setConflictMessage(null)} />
            </Form.Item>

            <Form.Item
              name="holdHours"
              label="Hold Term"
              rules={[{ required: true }]}
              initialValue={48}
            >
              <Select>
                <Option value={24}>24 Hours hold (Strict)</Option>
                <Option value={48}>48 Hours hold (Standard)</Option>
                <Option value={72}>72 Hours hold (Extended)</Option>
              </Select>
            </Form.Item>
          </div>

          <div className="text-xs text-[#64748B] mb-4 flex items-center gap-1">
            <CalendarOutlined /> Double-booking checks run against live PostgreSQL booking holds.
          </div>

          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                Submit Hold
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={logsModal ? `Booking Logs — ${logsModal.bookingRef}` : 'Booking Logs'}
        open={!!logsModal}
        onCancel={() => setLogsModal(null)}
        footer={null}
      >
        {logsModal && (
          <div className="space-y-3 text-sm">
            <div><span className="text-[#64748B]">Status:</span> <Tag color="blue">{logsModal.status}</Tag></div>
            <div>
              <div className="font-semibold text-[#111827] mb-1">Active Venue Holds ({logsModal.bookingHolds?.length || 0})</div>
              {logsModal.bookingHolds?.map((h: any) => (
                <div key={h.id} className="text-xs text-[#64748B] border-b border-[#F1F5F9] py-1">
                  {h.resourceId} — {String(h.heldFrom).slice(0, 10)} (expires {new Date(h.expiresAt).toLocaleString()})
                </div>
              ))}
            </div>
            <div>
              <div className="font-semibold text-[#111827] mb-1">Linked Invoices ({logsModal.invoices?.length || 0})</div>
              {logsModal.invoices?.map((inv: any) => (
                <div key={inv.id} className="text-xs text-[#64748B] border-b border-[#F1F5F9] py-1">
                  {inv.invoiceNumber} — ₹{Number(inv.total).toLocaleString('en-IN')} ({inv.status})
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
