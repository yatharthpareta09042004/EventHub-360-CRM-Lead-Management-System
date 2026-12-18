import { useState, useEffect, useCallback } from 'react';
import { Table, Card, Button, Modal, Form, Input, Select, Tag, InputNumber, DatePicker, message, Space } from 'antd';
import { PlusOutlined, UserOutlined, PhoneOutlined, MailOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Leads() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchLeads = useCallback(async () => {
    try {
      const res = await api.get('/leads');
      setLeads(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load leads from database');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useRealtime(['leads'], fetchLeads);

  const handleCreateLead = async (values: any) => {
    try {
      const data = {
        ...values,
        eventDate: values.eventDate ? values.eventDate.format('YYYY-MM-DD') : undefined,
      };

      await api.post('/leads', data);
      message.success('Lead created and saved to PostgreSQL');
      setIsModalOpen(false);
      form.resetFields();
      fetchLeads();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to create lead');
    }
  };

  const handleStageChange = async (id: string, newStage: string) => {
    try {
      await api.patch(`/leads/${id}/stage`, { stage: newStage });
      message.success('Lead pipeline stage updated');
      fetchLeads();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update lead stage');
    }
  };

  const columns = [
    {
      title: 'Contact Name',
      key: 'name',
      render: (_: any, record: any) => (
        <span className="font-semibold text-[#111827]">
          {`${record.contact?.firstName || ''} ${record.contact?.lastName || ''}`.trim()}
        </span>
      ),
    },
    {
      title: 'Email',
      dataIndex: ['contact', 'email'],
      key: 'email',
      render: (val: string) => <span className="text-[#64748B]">{val || '—'}</span>,
    },
    {
      title: 'Phone',
      dataIndex: ['contact', 'phone'],
      key: 'phone',
    },
    {
      title: 'Event Category',
      dataIndex: 'eventType',
      key: 'eventType',
      render: (text: string) => <Tag color="blue">{text}</Tag>,
    },
    {
      title: 'Lead Source',
      dataIndex: 'source',
      key: 'source',
      render: (source: string) => <Tag color="magenta">{source}</Tag>,
    },
    {
      title: 'Target Date',
      dataIndex: 'eventDate',
      key: 'eventDate',
      render: (d: string) => (d ? String(d).slice(0, 10) : '—'),
    },
    {
      title: 'Budget',
      dataIndex: 'budget',
      key: 'budget',
      render: (value: any) => (
        <span className="font-bold text-[#111827]">₹{Number(value || 0).toLocaleString('en-IN')}</span>
      ),
    },
    {
      title: 'Pipeline Stage',
      key: 'stage',
      render: (_: any, record: any) => (
        <Select
          value={record.stage?.name}
          onChange={(value) => handleStageChange(record.id, value)}
          style={{ width: 135 }}
          variant="borderless"
        >
          <Option value="New"><Tag color="blue">New</Tag></Option>
          <Option value="Contacted"><Tag color="purple">Contacted</Tag></Option>
          <Option value="Qualified"><Tag color="orange">Qualified</Tag></Option>
          <Option value="Proposal"><Tag color="cyan">Proposal</Tag></Option>
          <Option value="Negotiation"><Tag color="gold">Negotiation</Tag></Option>
          <Option value="Won"><Tag color="green">Won</Tag></Option>
          <Option value="Lost"><Tag color="red">Lost</Tag></Option>
        </Select>
      ),
    },
    {
      title: 'Sales Owner',
      key: 'owner',
      render: (_: any, record: any) => (
        <span className="text-[#64748B] text-xs">
          {`${record.owner?.firstName || ''} ${record.owner?.lastName || ''}`.trim() || '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <p className="text-[#64748B] text-xs m-0">Real-time prospects synced with PostgreSQL</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setIsModalOpen(true)}
          className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl shadow-sm"
        >
          Create Lead
        </Button>
      </div>

      <Card className="saas-card">
        <Table
          dataSource={leads}
          columns={columns}
          rowKey="id"
          loading={loading}
          locale={{ emptyText: 'No leads yet. Click "Create Lead" to add your first prospect.' }}
          pagination={{ pageSize: 8 }}
        />
      </Card>

      <Modal
        title="Add New CRM Sales Lead"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreateLead}>
          <Form.Item
            name="contactName"
            label="Client Full Name"
            rules={[{ required: true, message: 'Please input contact name' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="E.g., Rajesh Patel" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="email"
              label="Email Address"
              rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}
            >
              <Input prefix={<MailOutlined />} placeholder="rajesh@example.com" />
            </Form.Item>

            <Form.Item
              name="phone"
              label="Contact Phone"
              rules={[{ required: true, message: 'Phone is required' }]}
            >
              <Input prefix={<PhoneOutlined />} placeholder="+91 99887 76655" />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="eventType" label="Event Category" rules={[{ required: true }]} initialValue="Wedding">
              <Select>
                <Option value="Wedding">Wedding</Option>
                <Option value="Corporate Gala">Corporate Gala</Option>
                <Option value="Destination Tour">Destination Tour</Option>
                <Option value="Banquet Birthday">Banquet Birthday</Option>
              </Select>
            </Form.Item>

            <Form.Item name="source" label="Lead Source" rules={[{ required: true }]} initialValue="Website">
              <Select>
                <Option value="Website">Website Form</Option>
                <Option value="WhatsApp">WhatsApp Gateway</Option>
                <Option value="Ads">Paid Advertisements</Option>
                <Option value="Referral">Client Referral</Option>
                <Option value="Walk-In">Walk-In Enquiry</Option>
              </Select>
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="budget" label="Indicative Budget (₹)" rules={[{ required: true }]} initialValue={500000}>
              <InputNumber style={{ width: '100%' }} min={1000} />
            </Form.Item>

            <Form.Item name="eventDate" label="Target Date">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>

          <Form.Item name="notes" label="Additional Details / Preferences">
            <Input.TextArea placeholder="Mention headcount, venue specs, or guest room requirements..." rows={3} />
          </Form.Item>

          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                Assign &amp; Save
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
