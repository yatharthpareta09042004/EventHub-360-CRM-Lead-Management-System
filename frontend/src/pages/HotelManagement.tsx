import { useState, useEffect, useCallback } from 'react';
import { Card, Col, Row, Tag, Button, Space, message, Table, Segmented, Modal, Form, Input, InputNumber, Select, DatePicker, Empty } from 'antd';
import { HomeOutlined, CheckCircleOutlined, AlertOutlined, PlusOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function HotelManagement() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [isResModalOpen, setIsResModalOpen] = useState(false);
  const [roomForm] = Form.useForm();
  const [resForm] = Form.useForm();

  const fetchAll = useCallback(async () => {
    try {
      const [roomsRes, resRes, evRes] = await Promise.all([
        api.get('/hotel/rooms'),
        api.get('/hotel/reservations'),
        api.get('/events'),
      ]);
      setRooms(Array.isArray(roomsRes.data) ? roomsRes.data : []);
      setReservations(Array.isArray(resRes.data) ? resRes.data : []);
      setEvents(Array.isArray(evRes.data) ? evRes.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load PMS data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useRealtime(['hotel', 'events'], fetchAll);

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      await api.patch(`/hotel/rooms/${id}/status`, { status: newStatus });
      message.success(`Room status marked as ${newStatus}.`);
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update room status');
    }
  };

  const handleCreateRoom = async (values: any) => {
    try {
      await api.post('/hotel/rooms', values);
      message.success(`Room ${values.roomNumber} added to PMS.`);
      setIsRoomModalOpen(false);
      roomForm.resetFields();
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to add room');
    }
  };

  const handleCreateReservation = async (values: any) => {
    try {
      await api.post('/hotel/reservations', {
        roomId: values.roomId,
        eventId: values.eventId || null,
        guestName: values.guestName,
        guestEmail: values.guestEmail,
        guestPhone: values.guestPhone,
        checkIn: values.checkIn.format('YYYY-MM-DD'),
        checkOut: values.checkOut.format('YYYY-MM-DD'),
        status: values.status || 'Confirmed',
      });
      message.success('Room reservation created.');
      setIsResModalOpen(false);
      resForm.resetFields();
      fetchAll();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to create reservation');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Clean': return 'green';
      case 'Dirty': return 'magenta';
      case 'Occupied': return 'blue';
      case 'OOO': return 'gold';
      default: return 'default';
    }
  };

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'Clean': return 'border-l-4 border-[#10B981]';
      case 'Dirty': return 'border-l-4 border-[#F45B9E]';
      case 'Occupied': return 'border-l-4 border-[#1C8EFF]';
      case 'OOO': return 'border-l-4 border-[#F59E0B]';
      default: return '';
    }
  };

  const filteredRooms = rooms.filter((r) => filter === 'All' || r.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <p className="text-[#64748B] text-xs m-0">Real-time hotel rooms, reservations, and live housekeeping</p>
        <Space wrap>
          <Segmented
            value={filter}
            onChange={(value) => setFilter(value.toString())}
            options={[
              { label: 'All Rooms', value: 'All' },
              { label: 'Clean', value: 'Clean' },
              { label: 'Occupied', value: 'Occupied' },
              { label: 'Dirty', value: 'Dirty' },
              { label: 'Out of Order', value: 'OOO' },
            ]}
          />
          <Button icon={<PlusOutlined />} onClick={() => setIsRoomModalOpen(true)} type="primary" className="bg-[#1C8EFF] border-none rounded-xl">
            Add Room
          </Button>
          <Button icon={<PlusOutlined />} onClick={() => setIsResModalOpen(true)} disabled={rooms.length === 0} className="rounded-xl">
            New Reservation
          </Button>
        </Space>
      </div>

      {!loading && rooms.length === 0 ? (
        <Card className="saas-card py-8">
          <Empty description="No rooms configured in PMS yet. Click 'Add Room' to register your first room." />
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {filteredRooms.map((room) => (
            <Col xs={24} sm={12} md={8} lg={6} key={room.id}>
              <Card
                className={`glass-card ${getStatusClass(room.status)}`}
                styles={{ body: { padding: 16 } }}
              >
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <HomeOutlined className="text-[#64748B] text-lg" />
                    <div>
                      <h4 className="text-base font-bold text-[#111827] m-0">Room {room.roomNumber}</h4>
                      <p className="text-[#64748B] text-xs m-0">{room.roomType?.name || 'Standard'}</p>
                    </div>
                  </div>
                  <Tag color={getStatusColor(room.status)} className="m-0 font-semibold">{room.status}</Tag>
                </div>

                <div className="mt-4 flex justify-between items-center text-xs text-[#64748B] border-t border-[#F1F5F9] pt-3">
                  <span>
                    Daily rate:{' '}
                    <span className="text-[#111827] font-semibold">
                      ₹{Number(room.roomType?.baseRate || 0).toLocaleString('en-IN')}
                    </span>
                  </span>
                </div>

                <div className="mt-4 flex gap-1 justify-end flex-wrap">
                  {room.status !== 'Clean' && (
                    <Button
                      size="small"
                      type="primary"
                      className="bg-[#10B981] border-none hover:bg-[#059669] text-xs"
                      icon={<CheckCircleOutlined />}
                      onClick={() => handleStatusChange(room.id, 'Clean')}
                    >
                      Clean
                    </Button>
                  )}
                  {room.status !== 'Occupied' && (
                    <Button
                      size="small"
                      type="default"
                      className="text-xs"
                      onClick={() => handleStatusChange(room.id, 'Occupied')}
                    >
                      Check-In
                    </Button>
                  )}
                  {room.status !== 'Dirty' && (
                    <Button
                      size="small"
                      danger
                      type="primary"
                      className="text-xs"
                      icon={<AlertOutlined />}
                      onClick={() => handleStatusChange(room.id, 'Dirty')}
                    >
                      Dirty
                    </Button>
                  )}
                  <Button
                    size="small"
                    type="text"
                    style={{ color: '#1C8EFF' }}
                    onClick={() => handleStatusChange(room.id, 'OOO')}
                    disabled={room.status === 'OOO'}
                  >
                    OOO
                  </Button>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Card title="Room Reservations & Event Blocks" className="saas-card mt-6">
        <Table
          dataSource={reservations}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: 'No reservations created yet.' }}
          columns={[
            {
              title: 'Guest',
              key: 'guest',
              render: (_: any, r: any) =>
                r.guest ? <span className="font-semibold text-[#111827]">{r.guest.firstName} {r.guest.lastName}</span> : '—',
            },
            {
              title: 'Event Project',
              key: 'event',
              render: (_: any, r: any) => r.event?.title || 'Walk-In / Direct',
            },
            {
              title: 'Room',
              key: 'room',
              render: (_: any, r: any) => (r.room ? `Room ${r.room.roomNumber}` : 'Unassigned'),
            },
            {
              title: 'Check In',
              dataIndex: 'checkIn',
              key: 'checkIn',
              render: (d: string) => String(d).slice(0, 10),
            },
            {
              title: 'Check Out',
              dataIndex: 'checkOut',
              key: 'checkOut',
              render: (d: string) => String(d).slice(0, 10),
            },
            {
              title: 'Rate',
              dataIndex: 'actualRate',
              key: 'actualRate',
              render: (val: number) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
            },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              render: (status: string) => (
                <Tag color={status === 'CheckedIn' ? 'blue' : status === 'Confirmed' ? 'green' : 'orange'}>
                  {status}
                </Tag>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="Add Hotel Room"
        open={isRoomModalOpen}
        onCancel={() => setIsRoomModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={roomForm} layout="vertical" onFinish={handleCreateRoom}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="roomNumber" label="Room Number" rules={[{ required: true }]}>
              <Input placeholder="E.g., 101" />
            </Form.Item>
            <Form.Item name="roomType" label="Room Category" initialValue="Deluxe Suite" rules={[{ required: true }]}>
              <Select>
                <Option value="Deluxe Suite">Deluxe Suite</Option>
                <Option value="Executive Suite">Executive Suite</Option>
                <Option value="Presidential Suite">Presidential Suite</Option>
                <Option value="Standard Room">Standard Room</Option>
              </Select>
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="baseRate" label="Nightly Rate (₹)" initialValue={5000} rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={500} />
            </Form.Item>
            <Form.Item name="status" label="Initial Status" initialValue="Clean">
              <Select>
                <Option value="Clean">Clean</Option>
                <Option value="Dirty">Dirty</Option>
                <Option value="OOO">Out of Order</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsRoomModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                Save Room
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Create Room Reservation"
        open={isResModalOpen}
        onCancel={() => setIsResModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={resForm} layout="vertical" onFinish={handleCreateReservation}>
          <Form.Item name="guestName" label="Guest Full Name" rules={[{ required: true }]}>
            <Input placeholder="E.g., Ramesh Kumar" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="guestEmail" label="Guest Email">
              <Input placeholder="ramesh@example.com" />
            </Form.Item>
            <Form.Item name="guestPhone" label="Guest Phone">
              <Input placeholder="+91 98765 43210" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="roomId" label="Select Room" rules={[{ required: true }]}>
              <Select placeholder="Choose room">
                {rooms.map((rm) => (
                  <Option key={rm.id} value={rm.id}>
                    Room {rm.roomNumber} ({rm.roomType?.name} - ₹{Number(rm.roomType?.baseRate || 0).toLocaleString('en-IN')})
                  </Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="eventId" label="Link Event (Optional)">
              <Select allowClear placeholder="None">
                {events.map((ev) => (
                  <Option key={ev.id} value={ev.id}>
                    {ev.title}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Form.Item name="checkIn" label="Check-In" rules={[{ required: true }]}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="checkOut" label="Check-Out" rules={[{ required: true }]}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="status" label="Status" initialValue="Confirmed">
              <Select>
                <Option value="Held">Held</Option>
                <Option value="Confirmed">Confirmed</Option>
                <Option value="CheckedIn">CheckedIn</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsResModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                Reserve Room
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
