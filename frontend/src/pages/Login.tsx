import { useState } from 'react';
import { Card, Form, Input, Button, message, Modal, Space } from 'antd';
import { MailOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/auth';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetStep, setResetStep] = useState(false);
  const [forgotForm] = Form.useForm();
  const navigate = useNavigate();
  const loginStore = useAuthStore((state) => state.login);

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/login', values);
      const { accessToken, refreshToken, user } = response.data;
      loginStore(accessToken, user, refreshToken);
      message.success('Welcome back, ' + user.firstName);
      navigate('/');
    } catch (error: any) {
      message.error(error.response?.data?.message || 'Login failed. Verify your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (values: any) => {
    try {
      if (!resetStep) {
        const res = await api.post('/auth/forgot-password', { email: values.email });
        message.success(res.data?.message || 'Reset instructions issued.');
        if (res.data?.resetToken) {
          forgotForm.setFieldsValue({ token: res.data.resetToken });
        }
        setResetStep(true);
      } else {
        await api.post('/auth/reset-password', {
          token: values.token,
          newPassword: values.newPassword,
        });
        message.success('Password reset successfully. Please sign in.');
        setForgotOpen(false);
        setResetStep(false);
        forgotForm.resetFields();
      }
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Password reset failed.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md saas-card p-6 shadow-xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-3">
            <span className="w-5 h-9 rounded-l-full bg-[#F45B9E] inline-block" />
            <span className="w-5 h-9 rounded-r-full bg-[#1C8EFF] inline-block -ml-1" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#111827]">
            eventhub<span className="text-[#1C8EFF]">.</span>
          </h1>
          <p className="text-[#64748B] text-sm mt-1">Sign in to your EventHub 360 workspace</p>
        </div>

        <Form name="login_form" layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item
            name="email"
            rules={[
              { required: true, message: 'Please enter your email address' },
              { type: 'email', message: 'Enter a valid email' },
            ]}
          >
            <Input
              prefix={<MailOutlined className="text-[#94A3B8]" />}
              placeholder="Email address"
              size="large"
              className="rounded-xl"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Please enter your password' }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-[#94A3B8]" />}
              placeholder="Password"
              size="large"
              className="rounded-xl"
            />
          </Form.Item>

          <div className="flex justify-end items-center text-xs mb-6">
            <button
              type="button"
              onClick={() => {
                setResetStep(false);
                setForgotOpen(true);
              }}
              className="text-[#1C8EFF] font-medium hover:underline bg-transparent border-none cursor-pointer p-0"
            >
              Forgot password?
            </button>
          </div>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loading}
              className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none font-semibold h-11 rounded-xl shadow-md shadow-blue-500/20"
            >
              Sign In
            </Button>
          </Form.Item>
        </Form>

        <div className="text-center text-sm text-[#64748B] mt-6">
          Don't have a company account?{' '}
          <Link to="/register" className="text-[#1C8EFF] font-semibold hover:underline">
            Register Tenant
          </Link>
        </div>
      </Card>

      <Modal
        title={resetStep ? 'Enter Reset Token & New Password' : 'Reset Your Password'}
        open={forgotOpen}
        onCancel={() => {
          setForgotOpen(false);
          setResetStep(false);
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={forgotForm} layout="vertical" onFinish={handleForgotSubmit}>
          {!resetStep ? (
            <Form.Item
              name="email"
              label="Registered Email Address"
              rules={[{ required: true, type: 'email' }]}
            >
              <Input placeholder="name@company.com" />
            </Form.Item>
          ) : (
            <>
              <Form.Item name="token" label="Reset Token" rules={[{ required: true }]}>
                <Input placeholder="Paste reset token" />
              </Form.Item>
              <Form.Item
                name="newPassword"
                label="New Password (min 6 chars)"
                rules={[{ required: true, min: 6 }]}
              >
                <Input.Password placeholder="Enter new password" />
              </Form.Item>
            </>
          )}
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={() => setForgotOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" className="bg-[#1C8EFF] border-none">
                {resetStep ? 'Reset Password' : 'Request Reset'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
