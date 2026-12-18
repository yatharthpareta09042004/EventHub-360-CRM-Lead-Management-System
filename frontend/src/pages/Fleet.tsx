import { useState, useEffect, useCallback } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, InputNumber, DatePicker, Tabs, message } from 'antd';
import { PlusOutlined, CarOutlined, CompassOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Fleet() {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [vehicleModal, setVehicleModal] = useState(false);
  const [tripModal, setTripModal] = useState(false);
  const [vehicleForm] = Form.useForm();
  const [tripForm] = Form.useForm();

  const fetchAll = useCallback(async () => {
    try {
      const [vRes, tRes, eRes, sRes] = await Promise.all([
        api.get('/fleet/vehicles'),
        api.get('/fleet/trips'),
        api.get('/events'),
        api.get('/events/staff'),
      ]);
      setVehicles(Array.isArray(vRes.data) ? vRes.data : []);
      setTrips(Array.isArray(tRes.data) ? tRes.data : []);
      setEvents(Array.isArray(eRes.data) ? eRes.data : []);
      setStaff(Array.isArray(sRes.data) ? sRes.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load fleet data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useRealtime(['fleet', 'events'], fetchAll);

  const handleCreateVehicle = async (values: any) => {
    try {
      await api.post('/fleet/vehicles', values);
      message.success('Vehicle added to fleet.');
      setVehicleModal(false);
      vehicleForm.resetFields();
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to register vehicle');
    }
  };

  const handleCreateTrip = async (values: any) => {
    try {
      await api.post('/fleet/trips', {
        ...values,
        startTime: values.startTime.toISOString(),
        endTime: values.endTime.toISOString(),
      });
      message.success('Transport trip scheduled.');
      setTripModal(false);
      tripForm.resetFields();
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to schedule trip');
    }
  };

  const handleTripStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/fleet/trips/${id}/status`, { status });
      message.success(`Trip marked ${status}.`);
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update trip');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-[#64748B] text-xs m-0">Manage vehicles and guest/VIP transport trips</p>
        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setVehicleModal(true)}
            className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl"
          >
            Add Vehicle
          </Button>
          <Button
            icon={<CompassOutlined />}
            onClick={() => setTripModal(true)}
            disabled={vehicles.length === 0 || events.length === 0}
            className="rounded-xl"
          >
            Schedule Trip
          </Button>
        </Space>
      </div>

      <Card className="saas-card">
        <Tabs
          items={[
            {
              key: 'trips',
              label: <span><CompassOutlined /> Scheduled Trips ({trips.length})</span>,
              children: (
                <Table
                  dataSource={trips}
                  rowKey="id"
                  loading={loading}
                  locale={{ emptyText: 'No transport trips scheduled yet.' }}
                  pagination={false}
                  columns={[
                    { title: 'Event', key: 'event', render: (_: any, r: any) => r.event?.title || '—' },
                    { title: 'Vehicle', key: 'vehicle', render: (_: any, r: any) => `${r.vehicle?.type} (${r.vehicle?.regNo})` },
                    { title: 'Route', key: 'route', render: (_: any, r: any) => `${r.routeFrom} → ${r.routeTo}` },
                    { title: 'Start', dataIndex: 'startTime', key: 'startTime', render: (d) => new Date(d).toLocaleString() },
                    { title: 'Driver', key: 'driver', render: (_: any, r: any) => r.driver ? `${r.driver.firstName} ${r.driver.lastName}` : 'Unassigned' },
                    { title: 'Cost', dataIndex: 'cost', key: 'cost', render: (v) => `₹${Number(v || 0).toLocaleString('en-IN')}` },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      key: 'status',
                      render: (status, r: any) => (
                        <Select value={status} onChange={(val) => handleTripStatus(r.id, val)} size="small" style={{ width: 125 }}>
                          <Option value="Scheduled">Scheduled</Option>
                          <Option value="Live">Live</Option>
                          <Option value="Completed">Completed</Option>
                          <Option value="Cancelled">Cancelled</Option>
                        </Select>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'vehicles',
              label: <span><CarOutlined /> Vehicles ({vehicles.length})</span>,
              children: (
                <Table
                  dataSource={vehicles}
                  rowKey="id"
                  loading={loading}
                  locale={{ emptyText: 'No vehicles registered yet.' }}
                  pagination={false}
                  columns={[
                    { title: 'Reg No', dataIndex: 'regNo', key: 'regNo', render: (t) => <span className="font-semibold text-[#1C8EFF]">{t}</span> },
                    { title: 'Type', dataIndex: 'type', key: 'type', render: (t) => <Tag color="blue">{t}</Tag> },
                    { title: 'Capacity', dataIndex: 'capacity', key: 'capacity', render: (c) => `${c} seats` },
                    { title: 'Ownership', dataIndex: 'ownerType', key: 'ownerType', render: (o) => <Tag color={o === 'Owned' ? 'green' : 'magenta'}>{o}</Tag> },
                    { title: 'Trips', key: 'trips', render: (_: any, r: any) => r._count?.trips || 0 },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal title="Add Fleet Vehicle" open={vehicleModal} onCancel={() => setVehicleModal(false)} footer={null} destroyOnClose>
        <Form form={vehicleForm} layout="vertical" onFinish={handleCreateVehicle}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="regNo" label="Registration No." rules={[{ required: true }]}>
              <Input placeholder="MH-01-AB-1234" />
            </Form.Item>
            <Form.Item name="type" label="Vehicle Type" initialValue="SUV" rules={[{ required: true }]}>
              <Select>
                <Option value="Sedan">Sedan</Option>
                <Option value="SUV">SUV</Option>
                <Option value="Tempo">Tempo</Option>
                <Option value="Bus">Bus</Option>
              </Select>
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="capacity" label="Seating Capacity" initialValue={6} rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={1} />
            </Form.Item>
            <Form.Item name="ownerType" label="Ownership" initialValue="Owned" rules={[{ required: true }]}>
              <Select>
                <Option value="Owned">Owned</Option>
                <Option value="Vendor">Vendor</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setVehicleModal(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Save Vehicle</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Schedule Transport Trip" open={tripModal} onCancel={() => setTripModal(false)} footer={null} destroyOnClose>
        <Form form={tripForm} layout="vertical" onFinish={handleCreateTrip}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="eventId" label="Event" rules={[{ required: true }]}>
              <Select placeholder="Select event">
                {events.map((e) => <Option key={e.id} value={e.id}>{e.title}</Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="vehicleId" label="Vehicle" rules={[{ required: true }]}>
              <Select placeholder="Select vehicle">
                {vehicles.map((v) => <Option key={v.id} value={v.id}>{v.type} — {v.regNo}</Option>)}
              </Select>
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="routeFrom" label="Pickup Location" rules={[{ required: true }]}>
              <Input placeholder="Airport Terminal 2" />
            </Form.Item>
            <Form.Item name="routeTo" label="Drop Location" rules={[{ required: true }]}>
              <Input placeholder="Grand Resort Lobby" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="startTime" label="Start Time" rules={[{ required: true }]}>
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="endTime" label="End Time" rules={[{ required: true }]}>
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="driverId" label="Assign Driver (Optional)">
              <Select allowClear placeholder="Select staff">
                {staff.map((u) => <Option key={u.id} value={u.id}>{u.firstName} {u.lastName}</Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="cost" label="Trip Cost (₹)" initialValue={0}>
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setTripModal(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Schedule Trip</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
