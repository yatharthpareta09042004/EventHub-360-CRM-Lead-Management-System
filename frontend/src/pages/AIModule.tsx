import { useState } from 'react';
import { Card, Tabs, Input, Button, List, Avatar, Form, Select, InputNumber, message, Spin, Tag } from 'antd';
import { RobotOutlined, UserOutlined, SendOutlined, ThunderboltOutlined, CodeOutlined } from '@ant-design/icons';
import api from '../lib/api';

const { Option } = Select;

export default function AIModule() {
  const [activeTab, setActiveTab] = useState('1');

  const [messages, setMessages] = useState<any[]>([
    {
      sender: 'ai',
      text: 'Hello! I am your EventHub 360 Assistant connected directly to your live PostgreSQL database. Ask me about "revenue", "occupancy", "leads", or "events".',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [proposalLoading, setProposalLoading] = useState(false);
  const [generatedProposal, setGeneratedProposal] = useState<any>(null);
  const [form] = Form.useForm();

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setMessages((prev) => [...prev, { sender: 'user', text: userMsg }]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await api.post('/ai/chat', { message: userMsg });
      setMessages((prev) => [...prev, { sender: 'ai', text: res.data.reply }]);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to query live assistant');
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateProposal = async (values: any) => {
    setProposalLoading(true);
    setGeneratedProposal(null);

    try {
      const res = await api.post('/ai/proposal', values);
      setGeneratedProposal(res.data);
      message.success('Proposal sheet generated from live database parameters.');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to generate proposal');
    } finally {
      setProposalLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-[#64748B] text-xs m-0">Live database insights, proposal builder, and vendor matching</p>

      <Card className="saas-card p-2">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: '1',
              label: <span><RobotOutlined /> Live Data Assistant</span>,
              children: (
                <div className="flex flex-col h-[500px] mt-2">
                  <div className="flex-1 overflow-y-auto mb-4 p-4 rounded-2xl bg-[#F8FAFC] border border-[#EEF1F6] space-y-4">
                    <List
                      dataSource={messages}
                      renderItem={(item) => (
                        <List.Item className={`border-none ${item.sender === 'user' ? 'justify-end' : 'justify-start'} flex`}>
                          <div className={`flex items-start gap-3 max-w-[75%] ${item.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                            <Avatar
                              style={{ backgroundColor: item.sender === 'user' ? '#F45B9E' : '#1C8EFF' }}
                              icon={item.sender === 'user' ? <UserOutlined /> : <RobotOutlined />}
                            />
                            <div
                              className={`p-3.5 rounded-2xl text-sm shadow-sm ${
                                item.sender === 'user'
                                  ? 'bg-[#1C8EFF] text-white rounded-tr-none'
                                  : 'bg-white text-[#111827] border border-[#EEF1F6] rounded-tl-none'
                              }`}
                            >
                              {item.text}
                            </div>
                          </div>
                        </List.Item>
                      )}
                    />
                    {chatLoading && (
                      <div className="text-left text-xs text-[#1C8EFF] pl-14 flex items-center gap-2">
                        <Spin size="small" /> Querying live PostgreSQL metrics...
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onPressEnter={handleSendMessage}
                      placeholder="Ask: 'what is our total revenue?' or 'what is our hotel occupancy?'"
                      size="large"
                      className="rounded-xl"
                    />
                    <Button
                      type="primary"
                      icon={<SendOutlined />}
                      size="large"
                      onClick={handleSendMessage}
                      className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none rounded-xl"
                    />
                  </div>
                </div>
              ),
            },
            {
              key: '2',
              label: <span><ThunderboltOutlined /> Proposal Builder</span>,
              children: (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-2">
                  <Form form={form} layout="vertical" onFinish={handleGenerateProposal} className="space-y-4">
                    <Form.Item
                      name="title"
                      label="Event Description"
                      rules={[{ required: true, message: 'Please input event name' }]}
                    >
                      <Input placeholder="E.g., Annual Gala or Destination Wedding" />
                    </Form.Item>

                    <div className="grid grid-cols-2 gap-4">
                      <Form.Item name="eventType" label="Event Category" initialValue="Wedding">
                        <Select>
                          <Option value="Wedding">Wedding</Option>
                          <Option value="Corporate Gala">Corporate Gala</Option>
                          <Option value="Banquet Birthday">Banquet Birthday</Option>
                        </Select>
                      </Form.Item>

                      <Form.Item name="budget" label="Total Target Budget (₹)" initialValue={1000000}>
                        <InputNumber style={{ width: '100%' }} min={10000} />
                      </Form.Item>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <Form.Item name="headcount" label="Expected Headcount" initialValue={200}>
                        <InputNumber style={{ width: '100%' }} min={1} />
                      </Form.Item>

                      <Form.Item name="preferences" label="Vendor Tier" initialValue="premium">
                        <Select>
                          <Option value="standard">Value Tier (Cost Friendly)</Option>
                          <Option value="premium">Premium Tier (Top Rating)</Option>
                          <Option value="luxury">Luxury Tier (Exclusive)</Option>
                        </Select>
                      </Form.Item>
                    </div>

                    <Button
                      type="primary"
                      htmlType="submit"
                      block
                      size="large"
                      icon={<ThunderboltOutlined />}
                      loading={proposalLoading}
                      className="bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none font-semibold rounded-xl"
                    >
                      Draft proposal sheet
                    </Button>
                  </Form>

                  <div className="bg-[#F8FAFC] border border-[#EEF1F6] rounded-2xl p-6 min-h-[300px] flex flex-col justify-center">
                    {proposalLoading ? (
                      <div className="text-center space-y-2">
                        <Spin size="large" />
                        <div className="text-xs text-[#1C8EFF] font-mono">Computing pricing allocations...</div>
                      </div>
                    ) : generatedProposal ? (
                      <div className="space-y-4">
                        <div className="border-b border-[#E2E8F0] pb-3">
                          <Tag color="blue" className="mb-2">Proposal Output</Tag>
                          <h3 className="text-lg font-bold text-[#111827] m-0">{generatedProposal.suggestedTitle}</h3>
                          <p className="text-xs text-[#64748B] mt-1 m-0">
                            Budget limit: ₹{Number(generatedProposal.estimatedBudget || 0).toLocaleString('en-IN')} | Headcount: {generatedProposal.headcount}
                          </p>
                        </div>

                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1C8EFF] mb-2">Cost Allocations</h4>
                          <div className="space-y-2">
                            {generatedProposal.suggestedItems.map((item: any, idx: number) => (
                              <div key={idx} className="flex justify-between items-center text-sm border-b border-[#E2E8F0] pb-1">
                                <span className="text-[#475569]">{item.item}</span>
                                <span className="font-semibold text-[#111827]">₹{Number(item.cost).toLocaleString('en-IN')}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {generatedProposal.matchedVendors?.length > 0 && (
                          <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1C8EFF] mb-2">Matched Database Vendors</h4>
                            <div className="flex flex-wrap gap-2">
                              {generatedProposal.matchedVendors.map((v: any) => (
                                <Tag key={v.id} color="magenta">{v.name} ({v.category} · ★ {v.rating})</Tag>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1C8EFF] mb-2">Implementation Timeline</h4>
                          <div className="text-xs space-y-1">
                            {generatedProposal.timeline?.map((t: any, idx: number) => (
                              <div key={idx} className="flex items-start gap-2">
                                <span className="text-[#111827] font-semibold whitespace-nowrap">{t.phase} ({t.duration}):</span>
                                <span className="text-[#64748B]">{t.action}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-[#94A3B8] text-sm py-8">
                        <CodeOutlined className="text-3xl mb-2 text-[#1C8EFF]" />
                        <div>Configure parameters and click &apos;Draft proposal sheet&apos; to build a real budget allocation.</div>
                      </div>
                    )}
                  </div>
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
