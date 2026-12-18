import { useState } from 'react';
import { Card, Form, Input, Button, message } from 'antd';
import { UserOutlined, MailOutlined, LockOutlined, ShopOutlined, GlobalOutlined, PhoneOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/auth';

export default function Register() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const loginStore = useAuthStore((state) => state.login);

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/register', values);
      const { accessToken, refreshToken, user } = response.data;
      loginStore(accessToken, user, refreshToken);
      message.success('Company Tenant Registered Successfully!');
      navigate('/');
    } catch (error: any) {
      message.error(error.response?.data?.message || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg saas-card p-6 shadow-xl">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center mb-3">
            <span className="w-5 h-9 rounded-l-full bg-[#F45B9E] inline-block" />
            <span className="w-5 h-9 rounded-r-full bg-[#1C8EFF] inline-block -ml-1" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#111827]">Register Enterprise Tenant</h1>
          <p className="text-[#64748B] text-sm mt-1">Create an isolated workspace for your organization</p>
        </div>

        <Form name="register_form" layout="vertical" onFinish={onFinish} requiredMark={false}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="firstName" rules={[{ required: true, message: 'First name is required' }]}>
              <Input prefix={<UserOutlined className="text-[#94A3B8]" />} placeholder="First name" size="large" />
            </Form.Item>

            <Form.Item name="lastName" rules={[{ required: true, message: 'Last name is required' }]}>
              <Input prefix={<UserOutlined className="text-[#94A3B8]" />} placeholder="Last name" size="large" />
            </Form.Item>
          </div>

          <Form.Item
            name="email"
            rules={[
              { required: true, message: 'Please input email address' },
              { type: 'email', message: 'Enter a valid email' },
            ]}
          >
            <Input prefix={<MailOutlined className="text-[#94A3B8]" />} placeholder="Email address" size="large" />
          </Form.Item>

          <Form.Item name="phone" rules={[{ required: true, message: 'Please input phone number' }]}>
            <Input prefix={<PhoneOutlined className="text-[#94A3B8]" />} placeholder="Phone number" size="large" />
          </Form.Item>

          <Form.Item name="password" rules={[{ required: true, message: 'Please select a strong password' }]}>
            <Input.Password prefix={<LockOutlined className="text-[#94A3B8]" />} placeholder="Password" size="large" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="companyName" rules={[{ required: true, message: 'Company name is required' }]}>
              <Input prefix={<ShopOutlined className="text-[#94A3B8]" />} placeholder="Company Name" size="large" />
            </Form.Item>

            <Form.Item name="subdomain" rules={[{ required: true, message: 'Subdomain is required' }]}>
              <Input
                prefix={<GlobalOutlined className="text-[#94A3B8]" />}
                suffix={<span className="text-[#94A3B8] text-xs">.eventhub360.com</span>}
                placeholder="subdomain"
                size="large"
              />
            </Form.Item>
          </div>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loading}
              className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none font-semibold mt-2 h-11 rounded-xl"
            >
              Register Account
            </Button>
          </Form.Item>
        </Form>

        <div className="text-center text-sm text-[#64748B] mt-4">
          Already have a tenant space?{' '}
          <Link to="/login" className="text-[#1C8EFF] font-semibold hover:underline">
            Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}
