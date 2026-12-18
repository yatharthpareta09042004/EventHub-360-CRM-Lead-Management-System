import { useState, useEffect, useCallback } from 'react';
import { Card, Form, Input, Button, Select, Divider, message, Tag, Table, Spin, Modal, Space, Switch } from 'antd';
import { SettingOutlined, SafetyCertificateOutlined, TeamOutlined, PlusOutlined, LockOutlined } from '@ant-design/icons';
import { useAuthStore } from '../store/auth';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const { Option } = Select;

export default function Settings() {
  const { user } = useAuthStore();
  const [form] = Form.useForm();
  const [userForm] = Form.useForm();
  const [pwForm] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rolesData, setRolesData] = useState<any[]>([]);
  const [teamUsers, setTeamUsers] = useState<any[]>([]);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  const isAdmin = user?.roles?.some((r) => r === 'Super Admin' || r === 'Admin');

  const fetchSettings = useCallback(async () => {
    try {
      const [res, usersRes] = await Promise.all([
        api.get('/settings'),
        api.get('/users').catch(() => ({ data: [] })),
      ]);
      if (res.data) {
        setRolesData(res.data.roles || []);
        form.setFieldsValue({
          companyName: res.data.company?.name || res.data.tenant?.name || '',
          subdomain: res.data.tenant?.subdomain || '',
          plan: res.data.tenant?.plan || 'Enterprise',
          gstin: res.data.company?.gstin || '',
          pan: res.data.company?.pan || '',
          baseCurrency: res.data.company?.baseCurrency || 'INR',
        });
      }
      setTeamUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [form]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  useRealtime(['settings'], fetchSettings);

  const handleSaveSettings = async (values: any) => {
    setSaving(true);
    try {
      const res = await api.patch('/settings', values);
      setRolesData(res.data.roles || []);
      message.success('System configuration saved to PostgreSQL.');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (values: any) => {
    try {
      await api.post('/users', values);
      message.success('Staff member added to your tenant.');
      setIsUserModalOpen(false);
      userForm.resetFields();
      fetchSettings();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to add user');
    }
  };

  const handleRoleChange = async (userId: string, roleName: string) => {
    try {
      await api.patch(`/users/${userId}/role`, { roleName });
      message.success('Role updated.');
      fetchSettings();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleStatusToggle = async (userId: string, isActive: boolean) => {
    try {
      await api.patch(`/users/${userId}/status`, { isActive });
      message.success(`Account ${isActive ? 'activated' : 'deactivated'}.`);
      fetchSettings();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const handleChangePassword = async (values: any) => {
    try {
      await api.post('/auth/change-password', values);
      message.success('Password changed successfully.');
      pwForm.resetFields();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to change password');
    }
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-[#64748B] text-xs m-0">Live tenant organization configuration, team users, and PostgreSQL RBAC roles</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title={<span><SettingOutlined className="text-[#1C8EFF] mr-2" />Tenant &amp; Company Configuration</span>} className="saas-card">
          <Form form={form} layout="vertical" onFinish={handleSaveSettings}>
            <Form.Item name="companyName" label="Company Brand Name" rules={[{ required: true }]}>
              <Input placeholder="E.g., EventHub Enterprise" disabled={!isAdmin} />
            </Form.Item>

            <div className="grid grid-cols-2 gap-4">
              <Form.Item name="subdomain" label="Tenant Subdomain" rules={[{ required: true }]}>
                <Input suffix=".eventhub360.com" disabled={!isAdmin} />
              </Form.Item>

              <Form.Item name="plan" label="Subscription Plan">
                <Select disabled={!isAdmin}>
                  <Option value="Starter">Starter</Option>
                  <Option value="Professional">Professional</Option>
                  <Option value="Enterprise">Enterprise</Option>
                  <Option value="White-Label">White-Label</Option>
                </Select>
              </Form.Item>
            </div>

            <Divider orientation="left" className="text-[#64748B] text-xs">Tax &amp; Currency</Divider>

            <div className="grid grid-cols-3 gap-4">
              <Form.Item name="gstin" label="GSTIN">
                <Input placeholder="27AABCU9603R1ZM" maxLength={15} disabled={!isAdmin} />
              </Form.Item>

              <Form.Item name="pan" label="PAN">
                <Input placeholder="AABCU9603R" maxLength={10} disabled={!isAdmin} />
              </Form.Item>

              <Form.Item name="baseCurrency" label="Base Currency">
                <Select disabled={!isAdmin}>
                  <Option value="INR">INR</Option>
                  <Option value="USD">USD</Option>
                  <Option value="EUR">EUR</Option>
                </Select>
              </Form.Item>
            </div>

            {isAdmin && (
              <Form.Item className="mb-0 text-right">
                <Button type="primary" htmlType="submit" loading={saving} className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl">
                  Save Configurations
                </Button>
              </Form.Item>
            )}
          </Form>
        </Card>

        <Card title={<span><SafetyCertificateOutlined className="text-[#1C8EFF] mr-2" />Role-Based Access Control (RBAC)</span>} className="saas-card">
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-[#111827] m-0">Active Permissions Matrix</h4>
            <p className="text-[#64748B] text-xs m-0 mt-0.5">Live database role assignments for this tenant</p>
          </div>

          <Table
            dataSource={rolesData}
            pagination={false}
            size="small"
            locale={{ emptyText: 'No roles configured' }}
            columns={[
              { title: 'Standard Role Name', dataIndex: 'role', key: 'role', render: (text) => <span className="font-semibold text-[#111827]">{text}</span> },
              { title: 'Authority Scope', dataIndex: 'scope', key: 'scope' },
              { title: 'Assigned Users', dataIndex: 'count', key: 'count', render: (val) => <Tag color="blue">{val} Active</Tag> },
            ]}
          />

          <div className="mt-6 p-4 rounded-xl bg-[#F8FAFC] border border-[#EEF1F6] space-y-2">
            <div className="text-xs text-[#64748B] font-semibold uppercase">Your Active Session</div>
            <div className="text-sm text-[#475569]">User ID: <span className="font-mono text-[#1C8EFF] font-semibold">{user?.id}</span></div>
            <div className="text-sm text-[#475569]">Email: <span className="text-[#111827] font-medium">{user?.email}</span></div>
            <div className="text-sm text-[#475569]">Roles: <span className="text-[#1C8EFF] font-medium">{user?.roles?.join(', ')}</span></div>
          </div>
        </Card>
      </div>

      {/* Team & Staff Users Management */}
      <Card
        title={
          <div className="flex justify-between items-center">
            <span><TeamOutlined className="text-[#1C8EFF] mr-2" />Team &amp; Staff Users ({teamUsers.length})</span>
            {isAdmin && (
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => setIsUserModalOpen(true)}
                className="bg-[#1C8EFF] border-none rounded-lg"
              >
                Invite Staff
              </Button>
            )}
          </div>
        }
        className="saas-card"
      >
        <Table
          dataSource={teamUsers}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: 'No team users visible for your role.' }}
          columns={[
            { title: 'Name', key: 'name', render: (_: any, r: any) => <span className="font-semibold text-[#111827]">{r.firstName} {r.lastName}</span> },
            { title: 'Email', dataIndex: 'email', key: 'email' },
            {
              title: 'Role',
              key: 'role',
              render: (_: any, r: any) =>
                isAdmin ? (
                  <Select
                    size="small"
                    value={r.roles?.[0] || 'Staff'}
                    style={{ width: 160 }}
                    onChange={(val) => handleRoleChange(r.id, val)}
                  >
                    {rolesData.map((role) => (
                      <Option key={role.role} value={role.role}>{role.role}</Option>
                    ))}
                  </Select>
                ) : (
                  <Tag color="blue">{r.roles?.join(', ')}</Tag>
                ),
            },
            {
              title: 'Active',
              key: 'isActive',
              render: (_: any, r: any) =>
                isAdmin ? (
                  <Switch checked={r.isActive} onChange={(checked) => handleStatusToggle(r.id, checked)} />
                ) : (
                  <Tag color={r.isActive ? 'green' : 'red'}>{r.isActive ? 'Active' : 'Disabled'}</Tag>
                ),
            },
          ]}
        />
      </Card>

      {/* Change Password */}
      <Card title={<span><LockOutlined className="text-[#1C8EFF] mr-2" />Change Account Password</span>} className="saas-card max-w-xl">
        <Form form={pwForm} layout="vertical" onFinish={handleChangePassword}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Form.Item name="currentPassword" label="Current Password" rules={[{ required: true }]}>
              <Input.Password />
            </Form.Item>
            <Form.Item name="newPassword" label="New Password (min 6 chars)" rules={[{ required: true, min: 6 }]}>
              <Input.Password />
            </Form.Item>
          </div>
          <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none rounded-xl">
            Update Password
          </Button>
        </Form>
      </Card>

      <Modal title="Add Staff User" open={isUserModalOpen} onCancel={() => setIsUserModalOpen(false)} footer={null} destroyOnClose>
        <Form form={userForm} layout="vertical" onFinish={handleCreateUser}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="firstName" label="First Name" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="lastName" label="Last Name" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
          </div>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="password" label="Temporary Password" rules={[{ required: true, min: 6 }]}>
              <Input.Password />
            </Form.Item>
            <Form.Item name="roleName" label="Assigned Role" initialValue="Staff" rules={[{ required: true }]}>
              <Select>
                {rolesData.map((role) => (
                  <Option key={role.role} value={role.role}>{role.role}</Option>
                ))}
              </Select>
            </Form.Item>
          </div>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setIsUserModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">Create Staff Account</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
