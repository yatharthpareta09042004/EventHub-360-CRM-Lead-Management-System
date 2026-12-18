import { useState, useEffect, useCallback } from 'react';
import { Card, Tabs, Table, Tag, Progress, Button, Space, Modal, Form, Input, Select, InputNumber, Checkbox, message, Badge, Row, Col, Empty } from 'antd';
import { PlusOutlined, PercentageOutlined, TeamOutlined } from '@ant-design/icons';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Events() {
  const [events, setEvents] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [guests, setGuests] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [seatingGuest, setSeatingGuest] = useState<any>(null);
  const [taskForm] = Form.useForm();
  const [budgetForm] = Form.useForm();
  const [guestForm] = Form.useForm();
  const [seatingForm] = Form.useForm();

  const fetchEvents = useCallback(async () => {
    try {
      const [evRes, staffRes] = await Promise.all([api.get('/events'), api.get('/events/staff')]);
      const list = Array.isArray(evRes.data) ? evRes.data : [];
      setEvents(list);
      setStaff(Array.isArray(staffRes.data) ? staffRes.data : []);
      setActiveTab((prev) => (prev && list.some((e) => e.id === prev) ? prev : list[0]?.id || ''));
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchGuests = useCallback(async (eventId: string) => {
    if (!eventId) {
      setGuests([]);
      return;
    }
    try {
      const res = await api.get(`/guests?eventId=${eventId}`);
      setGuests(Array.isArray(res.data) ? res.data : []);
    } catch {
      setGuests([]);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    if (activeTab) {
      fetchGuests(activeTab);
    }
  }, [activeTab, fetchGuests]);

  useRealtime(['events'], () => {
    fetchEvents();
    if (activeTab) fetchGuests(activeTab);
  });

  const currentEvent = events.find((e) => e.id === activeTab) || events[0];

  const handleCreateTask = async (values: any) => {
    if (!currentEvent) return;
    try {
      await api.post(`/events/${currentEvent.id}/tasks`, {
        title: values.title,
        priority: values.priority || 'Medium',
        assigneeId: values.assigneeId || null,
      });
      setIsTaskModalOpen(false);
      taskForm.resetFields();
      message.success('Operational task saved to database.');
      fetchEvents();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to create task');
    }
  };

  const handleToggleTaskStatus = async (taskId: string, checked: boolean) => {
    if (!currentEvent) return;
    try {
      await api.patch(`/events/${currentEvent.id}/tasks/${taskId}`, {
        status: checked ? 'Completed' : 'Pending',
      });
      message.success('Task status updated.');
      fetchEvents();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update task');
    }
  };

  const handleCreateBudget = async (values: any) => {
    if (!currentEvent) return;
    try {
      await api.post(`/events/${currentEvent.id}/budgets`, values);
      setIsBudgetModalOpen(false);
      budgetForm.resetFields();
      message.success('Budget line item added.');
      fetchEvents();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to add budget item');
    }
  };

  const handleAddGuest = async (values: any) => {
    if (!currentEvent) return;
    try {
      await api.post('/guests', {
        ...values,
        eventId: currentEvent.id,
      });
      setIsGuestModalOpen(false);
      guestForm.resetFields();
      message.success('Guest added to event roster.');
      fetchGuests(currentEvent.id);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to add guest');
    }
  };

  const handleUpdateRsvp = async (guestId: string, status: string) => {
    if (!currentEvent) return;
    try {
      await api.patch(`/guests/${guestId}/rsvp`, {
        eventId: currentEvent.id,
        status,
      });
      message.success(`RSVP updated to ${status}.`);
      fetchGuests(currentEvent.id);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update RSVP');
    }
  };

  const handleSaveSeating = async (values: any) => {
    if (!currentEvent || !seatingGuest) return;
    try {
      await api.post(`/guests/${seatingGuest.id}/seating`, {
        eventId: currentEvent.id,
        tableName: values.tableName,
        seatNumber: values.seatNumber,
      });
      setSeatingGuest(null);
      seatingForm.resetFields();
      message.success('Seating assignment saved.');
      fetchGuests(currentEvent.id);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to assign seating');
    }
  };

  if (!loading && events.length === 0) {
    return (
      <Card className="saas-card py-12">
        <Empty description="No active event projects yet. Confirm a booking or convert a quotation to start an event." />
      </Card>
    );
  }

  const tasks = currentEvent?.eventTasks || [];
  const completedCount = tasks.filter((t: any) => t.status === 'Completed').length;
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const budgets = currentEvent?.budgets || [];
  const totalActualCost = budgets.reduce((sum: number, b: any) => sum + Number(b.actual || 0), 0);
  const bookingRevenue = Number(currentEvent?.booking?.quotation?.total || 0);
  const grossMargin = bookingRevenue - totalActualCost;

  const budgetColumns = [
    { title: 'Category Description', dataIndex: 'category', key: 'category' },
    {
      title: 'Estimated Cost',
      dataIndex: 'estimated',
      key: 'estimated',
      render: (val: number) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
    },
    {
      title: 'Actual Invoiced',
      dataIndex: 'actual',
      key: 'actual',
      render: (val: number) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
    },
    {
      title: 'Variance',
      key: 'variance',
      render: (_: any, r: any) => {
        const v = Number(r.estimated || 0) - Number(r.actual || 0);
        return (
          <span className={v >= 0 ? 'text-[#10B981] font-semibold' : 'text-[#F43F5E] font-semibold'}>
            {v >= 0 ? `+₹${v.toLocaleString('en-IN')}` : `-₹${Math.abs(v).toLocaleString('en-IN')}`}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <Tabs
        type="card"
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key)}
        items={events.map((e) => {
          const tList = e.eventTasks || [];
          const done = tList.filter((t: any) => t.status === 'Completed').length;
          const pct = tList.length > 0 ? Math.round((done / tList.length) * 100) : 0;
          return {
            key: e.id,
            label: (
              <span className="text-sm font-medium text-[#111827]">
                {e.title.length > 28 ? e.title.substring(0, 28) + '...' : e.title}{' '}
                <Badge status={pct === 100 ? 'success' : 'processing'} />
              </span>
            ),
          };
        })}
      />

      {currentEvent && (
        <div className="space-y-6">
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={14}>
              <Card
                title={
                  <div className="flex justify-between items-center w-full py-1">
                    <div>
                      <h3 className="text-[#111827] text-base font-bold m-0">{currentEvent.title}</h3>
                      <p className="text-[#64748B] text-xs mt-0.5 font-normal m-0">
                        Execution date: {String(currentEvent.startDt).slice(0, 10)}
                      </p>
                    </div>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      size="small"
                      onClick={() => setIsTaskModalOpen(true)}
                      className="bg-[#1C8EFF] border-none rounded-lg"
                    >
                      Add Task
                    </Button>
                  </div>
                }
                className="saas-card"
              >
                <div className="mb-6 flex items-center gap-4 bg-[#F8FAFC] p-4 rounded-xl border border-[#EEF1F6]">
                  <Progress type="circle" percent={completionPct} size={64} strokeColor="#F45B9E" trailColor="#E2E8F0" />
                  <div>
                    <h4 className="text-[#111827] font-semibold m-0">Project Completion Rate</h4>
                    <p className="text-[#64748B] text-xs mt-0.5 m-0">
                      {completedCount} of {tasks.length} milestone task(s) completed
                    </p>
                  </div>
                </div>

                <Table
                  dataSource={tasks}
                  rowKey="id"
                  pagination={false}
                  locale={{ emptyText: 'No tasks added yet for this event.' }}
                  columns={[
                    {
                      title: 'Resolve',
                      key: 'resolve',
                      width: 60,
                      render: (_, record) => (
                        <Checkbox
                          checked={record.status === 'Completed'}
                          onChange={(e) => handleToggleTaskStatus(record.id, e.target.checked)}
                        />
                      ),
                    },
                    {
                      title: 'Task Milestone Description',
                      dataIndex: 'title',
                      key: 'title',
                      render: (text, record) => (
                        <span className={record.status === 'Completed' ? 'line-through text-[#94A3B8]' : 'text-[#111827] font-medium'}>
                          {text}
                        </span>
                      ),
                    },
                    {
                      title: 'Priority',
                      dataIndex: 'priority',
                      key: 'priority',
                      width: 90,
                      render: (priority) => (
                        <Tag color={priority === 'High' ? 'red' : priority === 'Medium' ? 'orange' : 'blue'}>
                          {priority}
                        </Tag>
                      ),
                    },
                    {
                      title: 'Assignee',
                      key: 'assignee',
                      render: (_: any, record: any) => (
                        <span className="text-xs text-[#64748B]">
                          {record.assignee
                            ? `${record.assignee.firstName} ${record.assignee.lastName}`
                            : 'Unassigned'}
                        </span>
                      ),
                    },
                  ]}
                />
              </Card>
            </Col>

            <Col xs={24} lg={10}>
              <Card
                title={
                  <div className="flex justify-between items-center">
                    <span>Budget vs Invoiced Costs</span>
                    <Button size="small" icon={<PlusOutlined />} onClick={() => setIsBudgetModalOpen(true)}>
                      Add Cost Line
                    </Button>
                  </div>
                }
                className="saas-card"
              >
                <Table
                  dataSource={budgets}
                  columns={budgetColumns}
                  rowKey="id"
                  pagination={false}
                  locale={{ emptyText: 'No budget cost lines logged yet.' }}
                />

                <div className="mt-6 p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider">Gross Profit Margin</div>
                    <div className="text-xl font-bold mt-1">₹{grossMargin.toLocaleString('en-IN')}</div>
                  </div>
                  <PercentageOutlined className="text-2xl opacity-70" />
                </div>
              </Card>
            </Col>
          </Row>

          {/* Guests, RSVPs & Seating */}
          <Card
            title={
              <div className="flex justify-between items-center">
                <span><TeamOutlined className="text-[#1C8EFF] mr-2" />Guest List, RSVPs &amp; Seating ({guests.length})</span>
                <Button
                  type="primary"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => setIsGuestModalOpen(true)}
                  className="bg-[#1C8EFF] border-none rounded-lg"
                >
                  Add Guest
                </Button>
              </div>
            }
            className="saas-card"
          >
            <Table
              dataSource={guests}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: 'No guests added to this event yet.' }}
              columns={[
                {
                  title: 'Guest Name',
                  key: 'name',
                  render: (_: any, g: any) => <span className="font-semibold text-[#111827]">{g.firstName} {g.lastName}</span>,
                },
                { title: 'Category', dataIndex: 'category', key: 'category', render: (c) => <Tag color="blue">{c}</Tag> },
                { title: 'Email', dataIndex: 'email', key: 'email', render: (e) => e || '—' },
                {
                  title: 'RSVP Status',
                  key: 'rsvp',
                  render: (_: any, g: any) => (
                    <Select
                      size="small"
                      value={g.rsvp?.status || 'Pending'}
                      style={{ width: 120 }}
                      onChange={(val) => handleUpdateRsvp(g.id, val)}
                    >
                      <Option value="Pending">Pending</Option>
                      <Option value="Attending">Attending</Option>
                      <Option value="Tentative">Tentative</Option>
                      <Option value="Declined">Declined</Option>
                    </Select>
                  ),
                },
                {
                  title: 'Seating',
                  key: 'seating',
                  render: (_: any, g: any) => (
                    <Space>
                      {g.seating ? (
                        <Tag color="green">
                          {g.seating.tableName}{g.seating.seatNumber ? ` #${g.seating.seatNumber}` : ''}
                        </Tag>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">Unassigned</span>
                      )}
                      <Button
                        size="small"
                        onClick={() => {
                          setSeatingGuest(g);
                          seatingForm.setFieldsValue({
                            tableName: g.seating?.tableName || 'Table 1',
                            seatNumber: g.seating?.seatNumber || 1,
                          });
                        }}
                      >
                        Assign
                      </Button>
                    </Space>
                  ),
                },
              ]}
            />
          </Card>
        </div>
      )}

      <Modal title="Add Project Task" open={isTaskModalOpen} onCancel={() => setIsTaskModalOpen(false)} footer={null} destroyOnClose>
        <Form form={taskForm} layout="vertical" onFinish={handleCreateTask}>
          <Form.Item name="title" label="Task Description" rules={[{ required: true, message: 'Please input task description' }]}>
            <Input placeholder="E.g., Finalize flower delivery schedule" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="priority" label="Priority Level" initialValue="Medium">
              <Select>
                <Option value="High">High Priority</Option>
                <Option value="Medium">Medium Priority</Option>
                <Option value="Low">Low Priority</Option>
              </Select>
            </Form.Item>
            <Form.Item name="assigneeId" label="Assign Crew/Staff">
              <Select allowClear placeholder="Select staff member">
                {staff.map((u) => (
                  <Option key={u.id} value={u.id}>{u.firstName} {u.lastName}</Option>
                ))}
              </Select>
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsTaskModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Dispatch Task</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Add Event Budget Cost Line" open={isBudgetModalOpen} onCancel={() => setIsBudgetModalOpen(false)} footer={null} destroyOnClose>
        <Form form={budgetForm} layout="vertical" onFinish={handleCreateBudget}>
          <Form.Item name="category" label="Category Description" rules={[{ required: true }]}>
            <Input placeholder="E.g., Catering, Decor & Flowers, AV Production" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="estimated" label="Estimated Cost (₹)" rules={[{ required: true }]} initialValue={100000}>
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
            <Form.Item name="actual" label="Actual Invoiced (₹)" rules={[{ required: true }]} initialValue={0}>
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsBudgetModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Save Budget Line</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Add Guest to Event" open={isGuestModalOpen} onCancel={() => setIsGuestModalOpen(false)} footer={null} destroyOnClose>
        <Form form={guestForm} layout="vertical" onFinish={handleAddGuest}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="firstName" label="First Name" rules={[{ required: true }]}>
              <Input placeholder="Aarav" />
            </Form.Item>
            <Form.Item name="lastName" label="Last Name" rules={[{ required: true }]}>
              <Input placeholder="Verma" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="email" label="Email" rules={[{ type: 'email' }]}>
              <Input placeholder="aarav@example.com" />
            </Form.Item>
            <Form.Item name="phone" label="Phone">
              <Input placeholder="+91 98765 00000" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="category" label="Guest Category" initialValue="VIP">
              <Select>
                <Option value="VIP">VIP</Option>
                <Option value="Family">Family</Option>
                <Option value="Corporate">Corporate</Option>
                <Option value="Staff">Staff</Option>
                <Option value="Standard">Standard</Option>
              </Select>
            </Form.Item>
            <Form.Item name="rsvpStatus" label="Initial RSVP" initialValue="Pending">
              <Select>
                <Option value="Pending">Pending</Option>
                <Option value="Attending">Attending</Option>
                <Option value="Tentative">Tentative</Option>
                <Option value="Declined">Declined</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item name="dietaryNotes" label="Dietary Notes">
            <Input placeholder="Vegetarian, Jain, Gluten-free..." />
          </Form.Item>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsGuestModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Add Guest</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={seatingGuest ? `Assign Seat — ${seatingGuest.firstName} ${seatingGuest.lastName}` : 'Assign Seat'}
        open={!!seatingGuest}
        onCancel={() => setSeatingGuest(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={seatingForm} layout="vertical" onFinish={handleSaveSeating}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="tableName" label="Table Name" rules={[{ required: true }]}>
              <Input placeholder="VIP Table 1" />
            </Form.Item>
            <Form.Item name="seatNumber" label="Seat Number">
              <InputNumber style={{ width: '100%' }} min={1} />
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setSeatingGuest(null)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Save Seat</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
