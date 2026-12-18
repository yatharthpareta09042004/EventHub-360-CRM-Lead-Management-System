import { useState, useEffect, useCallback } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, InputNumber, Tabs, message } from 'antd';
import { PlusOutlined, ShopOutlined, FileDoneOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Vendors() {
  const [vendors, setVendors] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [vendorModal, setVendorModal] = useState(false);
  const [poModal, setPoModal] = useState(false);
  const [vendorForm] = Form.useForm();
  const [poForm] = Form.useForm();

  const fetchAll = useCallback(async () => {
    try {
      const [vRes, poRes, evRes] = await Promise.all([
        api.get('/vendors'),
        api.get('/vendors/purchase-orders'),
        api.get('/events'),
      ]);
      setVendors(Array.isArray(vRes.data) ? vRes.data : []);
      setPurchaseOrders(Array.isArray(poRes.data) ? poRes.data : []);
      setEvents(Array.isArray(evRes.data) ? evRes.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load vendors');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useRealtime(['vendors', 'events'], fetchAll);

  const handleCreateVendor = async (values: any) => {
    try {
      await api.post('/vendors', values);
      message.success('Vendor added to directory.');
      setVendorModal(false);
      vendorForm.resetFields();
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to add vendor');
    }
  };

  const handleToggleBlacklist = async (record: any) => {
    try {
      await api.patch(`/vendors/${record.id}`, { isBlacklisted: !record.isBlacklisted });
      message.success(`Vendor ${!record.isBlacklisted ? 'blacklisted' : 're-activated'}.`);
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update vendor');
    }
  };

  const handleCreatePo = async (values: any) => {
    try {
      await api.post('/vendors/purchase-orders', values);
      message.success('Purchase Order issued.');
      setPoModal(false);
      poForm.resetFields();
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to create purchase order');
    }
  };

  const handlePoStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/vendors/purchase-orders/${id}/status`, { status });
      message.success(`Purchase Order marked as ${status}.`);
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update PO status');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-[#64748B] text-xs m-0">Manage supplier partners, ratings, and event purchase orders</p>
        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setVendorModal(true)}
            className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl"
          >
            Add Vendor
          </Button>
          <Button
            icon={<FileDoneOutlined />}
            onClick={() => setPoModal(true)}
            disabled={vendors.length === 0 || events.length === 0}
            className="rounded-xl"
          >
            Issue PO
          </Button>
        </Space>
      </div>

      <Card className="saas-card">
        <Tabs
          items={[
            {
              key: 'vendors',
              label: <span><ShopOutlined /> Vendor Directory ({vendors.length})</span>,
              children: (
                <Table
                  dataSource={vendors}
                  rowKey="id"
                  loading={loading}
                  locale={{ emptyText: 'No vendors registered yet.' }}
                  pagination={false}
                  columns={[
                    { title: 'Vendor Name', dataIndex: 'name', key: 'name', render: (t) => <span className="font-semibold text-[#111827]">{t}</span> },
                    { title: 'Category', dataIndex: 'category', key: 'category', render: (c) => <Tag color="blue">{c}</Tag> },
                    { title: 'GSTIN', dataIndex: 'gstin', key: 'gstin', render: (g) => g || '—' },
                    { title: 'Rating', dataIndex: 'rating', key: 'rating', render: (r) => <Tag color="gold">★ {Number(r || 0).toFixed(1)}</Tag> },
                    { title: 'POs', key: 'pos', render: (_: any, r: any) => r._count?.purchaseOrders || 0 },
                    {
                      title: 'Status',
                      dataIndex: 'isBlacklisted',
                      key: 'isBlacklisted',
                      render: (b) => <Tag color={b ? 'red' : 'green'}>{b ? 'Blacklisted' : 'Active'}</Tag>,
                    },
                    {
                      title: 'Action',
                      key: 'action',
                      render: (_: any, r: any) => (
                        <Button size="small" onClick={() => handleToggleBlacklist(r)}>
                          {r.isBlacklisted ? 'Activate' : 'Blacklist'}
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'pos',
              label: <span><FileDoneOutlined /> Purchase Orders ({purchaseOrders.length})</span>,
              children: (
                <Table
                  dataSource={purchaseOrders}
                  rowKey="id"
                  loading={loading}
                  locale={{ emptyText: 'No purchase orders issued yet.' }}
                  pagination={false}
                  columns={[
                    { title: 'PO Number', dataIndex: 'poNumber', key: 'poNumber', render: (t) => <span className="font-semibold text-[#1C8EFF]">{t}</span> },
                    { title: 'Vendor', key: 'vendor', render: (_: any, r: any) => r.vendor?.name || '—' },
                    { title: 'Event', key: 'event', render: (_: any, r: any) => r.event?.title || '—' },
                    { title: 'Amount', dataIndex: 'totalAmount', key: 'totalAmount', render: (v) => `₹${Number(v || 0).toLocaleString('en-IN')}` },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      key: 'status',
                      render: (status, r: any) => (
                        <Select value={status} onChange={(val) => handlePoStatus(r.id, val)} size="small" style={{ width: 140 }}>
                          <Option value="Draft">Draft</Option>
                          <Option value="PendingApproval">PendingApproval</Option>
                          <Option value="Issued">Issued</Option>
                          <Option value="Completed">Completed</Option>
                          <Option value="Cancelled">Cancelled</Option>
                        </Select>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal title="Register Vendor" open={vendorModal} onCancel={() => setVendorModal(false)} footer={null} destroyOnClose>
        <Form form={vendorForm} layout="vertical" onFinish={handleCreateVendor}>
          <Form.Item name="name" label="Vendor Name" rules={[{ required: true }]}>
            <Input placeholder="E.g., Royal Florals & Decor" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="category" label="Category" initialValue="Decorator" rules={[{ required: true }]}>
              <Select>
                <Option value="Decorator">Decorator</Option>
                <Option value="Caterer">Caterer</Option>
                <Option value="Florist">Florist</Option>
                <Option value="DJ">DJ &amp; Sound</Option>
                <Option value="Photography">Photography</Option>
                <Option value="Makeup">Makeup</Option>
              </Select>
            </Form.Item>
            <Form.Item name="rating" label="Rating (1-5)" initialValue={4.8}>
              <InputNumber style={{ width: '100%' }} min={1} max={5} step={0.1} />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="gstin" label="GSTIN">
              <Input maxLength={15} placeholder="Optional" />
            </Form.Item>
            <Form.Item name="pan" label="PAN">
              <Input maxLength={10} placeholder="Optional" />
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setVendorModal(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Save Vendor</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Issue Purchase Order" open={poModal} onCancel={() => setPoModal(false)} footer={null} destroyOnClose>
        <Form form={poForm} layout="vertical" onFinish={handleCreatePo}>
          <Form.Item name="vendorId" label="Vendor" rules={[{ required: true }]}>
            <Select placeholder="Select vendor">
              {vendors.filter((v) => !v.isBlacklisted).map((v) => (
                <Option key={v.id} value={v.id}>{v.name} ({v.category})</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="eventId" label="Event Project" rules={[{ required: true }]}>
            <Select placeholder="Select event">
              {events.map((e) => (
                <Option key={e.id} value={e.id}>{e.title}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="totalAmount" label="PO Amount (₹)" rules={[{ required: true }]} initialValue={100000}>
            <InputNumber style={{ width: '100%' }} min={100} />
          </Form.Item>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setPoModal(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Issue PO</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
