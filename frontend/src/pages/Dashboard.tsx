import { useEffect, useState, useCallback } from 'react';
import { Card, Spin, Table, Empty, Button } from 'antd';
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  CheckOutlined,
  MailOutlined,
  EllipsisOutlined,
  RightOutlined,
  CalendarOutlined,
  CrownOutlined,
  StarOutlined,
} from '@ant-design/icons';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useRealtime } from '../lib/socket';

const BADGE_TONES = [
  'bg-[#E0F2FE] text-[#0284C7]',
  'bg-[#FEF3C7] text-[#D97706]',
  'bg-[#FCE7F3] text-[#DB2777]',
  'bg-[#FFE4E6] text-[#E11D48]',
  'bg-[#E2E8F0] text-[#475569]',
];

const AVATAR_TONES = [
  'bg-[#F45B9E]',
  'bg-[#1C8EFF]',
  'bg-[#9333EA]',
  'bg-[#F59E0B]',
  'bg-[#10B981]',
];

const CATEGORY_ICON_TONES = [
  'bg-gradient-to-br from-[#A855F7] to-[#7E22CE]',
  'bg-gradient-to-br from-[#38BDF8] to-[#1C8EFF]',
  'bg-gradient-to-br from-[#818CF8] to-[#4F46E5]',
];

export default function Dashboard() {
  const navigate = useNavigate();
  const [range, setRange] = useState<'yearly' | 'monthly' | 'weekly' | 'daily'>('yearly');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({
    totalRevenue: 0,
    collectedRevenue: 0,
    pendingPayments: 0,
    marginPercentage: 0,
    netProfit: 0,
    totalBookings: 0,
    activeEvents: 0,
    occupancy: 0,
    occupiedRooms: 0,
    totalRooms: 0,
    vendorRating: 0,
    vendorCount: 0,
    chartData: [],
    recentBookings: [],
    latestCustomers: [],
    popularCategories: [],
    operationalPerformance: {
      housekeepingCleanRate: 0,
      guestRsvpCompletion: 0,
      driverFleetUtilisation: 0,
      leadConversionRate: 0,
    },
  });

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get(`/finance/dashboard?range=${range}`);
      if (res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load live dashboard metrics:', err);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useRealtime(['*'], fetchStats);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spin size="large" tip="Loading live database metrics..." />
      </div>
    );
  }

  const collectionPct =
    Number(data.totalRevenue) > 0
      ? Math.min(100, Math.round((Number(data.collectedRevenue) / Number(data.totalRevenue)) * 100))
      : 0;

  const ringRadius = 54;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (collectionPct / 100) * ringCircumference;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT / CENTER MAIN AREA */}
      <div className="xl:col-span-8 space-y-5">
        {/* Timeframe Pill Tabs matching sample */}
        <div className="inline-flex items-center bg-white/60 p-1 rounded-xl border border-[#EEF1F6] gap-1">
          {(['yearly', 'monthly', 'weekly', 'daily'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setRange(tab)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                range === tab
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* 3 KPI Stat Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 1 */}
          <div className="bg-white rounded-2xl border border-[#EEF1F6] p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#D1FAE5] text-[#10B981] flex items-center justify-center shrink-0">
                <ArrowUpOutlined className="text-base" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-extrabold text-[#111827] truncate">
                  ₹{Number(data.totalRevenue || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] font-medium text-[#94A3B8]">Total Revenue</div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#10B981] shrink-0">
              {data.marginPercentage ? `${data.marginPercentage}%` : '0%'}
            </span>
          </div>

          {/* Card 2 */}
          <div className="bg-white rounded-2xl border border-[#EEF1F6] p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#FFE4E6] text-[#F43F5E] flex items-center justify-center shrink-0">
                <ArrowDownOutlined className="text-base" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-extrabold text-[#111827] truncate">
                  ₹{Number(data.pendingPayments || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] font-medium text-[#94A3B8]">Pending Invoices</div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#F43F5E] shrink-0">
              {data.totalBookings} bkg
            </span>
          </div>

          {/* Card 3 */}
          <div className="bg-white rounded-2xl border border-[#EEF1F6] p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#D1FAE5] text-[#10B981] flex items-center justify-center shrink-0">
                <ArrowUpOutlined className="text-base" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-extrabold text-[#111827] truncate">
                  {data.activeEvents}
                </div>
                <div className="text-[11px] font-medium text-[#94A3B8]">Active Events</div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#10B981] shrink-0">
              {data.occupancy}% PMS
            </span>
          </div>
        </div>

        {/* Data Graph Analysis Card */}
        <Card
          className="saas-card"
          styles={{ body: { padding: '20px 22px' } }}
        >
          <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
            <div className="flex items-center gap-5 flex-wrap">
              <h3 className="text-[15px] font-bold text-[#111827] m-0">Data Graph Analysis</h3>
              <div className="flex items-center gap-4 text-xs text-[#64748B]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F45B9E] inline-block" />
                  Revenue
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1C8EFF] inline-block" />
                  Expenses
                </span>
              </div>
            </div>
          </div>

          {data.chartData?.length > 0 ? (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <BarChart data={data.chartData} barSize={10} barGap={4}>
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(28, 142, 255, 0.05)' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#EEF1F6',
                      borderRadius: 12,
                      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                      color: '#111827',
                    }}
                    formatter={(value: any) => `₹${Number(value).toLocaleString('en-IN')}`}
                  />
                  <Bar
                    dataKey="expenses"
                    stackId="a"
                    fill="#1C8EFF"
                    radius={[6, 6, 6, 6]}
                    background={{ fill: '#F1F5F9', radius: 6 }}
                    name="Expenses"
                  />
                  <Bar
                    dataKey="revenue"
                    stackId="a"
                    fill="#F45B9E"
                    radius={[6, 6, 6, 6]}
                    name="Revenue"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[260px] flex items-center justify-center">
              <Empty description="No invoice or expense records yet. Convert a quotation or issue an invoice to populate live bars." />
            </div>
          )}
        </Card>

        {/* Bookings List Table matching "Product List" in sample */}
        <Card className="saas-card" styles={{ body: { padding: '18px 20px' } }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-bold text-[#111827] m-0">Bookings List</h3>
            <Button
              type="text"
              size="small"
              onClick={() => navigate('/bookings')}
              className="text-xs font-semibold text-[#1C8EFF]"
            >
              View All
            </Button>
          </div>
          <Table
            dataSource={data.recentBookings}
            pagination={false}
            locale={{ emptyText: 'No bookings recorded in PostgreSQL yet.' }}
            columns={[
              {
                title: '',
                key: 'check',
                width: 36,
                render: () => (
                  <span className="w-5 h-5 rounded-md bg-[#10B981] text-white inline-flex items-center justify-center text-[10px]">
                    <CheckOutlined />
                  </span>
                ),
              },
              {
                title: 'Booking & Client',
                key: 'client',
                render: (_: any, record: any, index: number) => (
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        BADGE_TONES[index % BADGE_TONES.length]
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <div className="font-semibold text-[#111827] text-xs md:text-sm">
                        {record.client} — {record.ref}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                title: 'Category',
                dataIndex: 'event',
                key: 'event',
                render: (text: string) => <span className="text-xs text-[#64748B] font-medium">{text}</span>,
              },
              {
                title: 'Total',
                dataIndex: 'value',
                key: 'value',
                render: (val: number) => (
                  <span className="font-bold text-[#111827] text-xs md:text-sm">
                    ₹{Number(val || 0).toLocaleString('en-IN')}
                  </span>
                ),
              },
              {
                title: 'Status',
                dataIndex: 'status',
                key: 'status',
                render: (status: string) => (
                  <span
                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                      status === 'Confirmed' || status === 'Completed'
                        ? 'bg-[#A7F3D0]/70 text-[#059669]'
                        : 'bg-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {status}
                  </span>
                ),
              },
              {
                title: 'Options',
                key: 'options',
                render: () => (
                  <Button
                    size="small"
                    onClick={() => navigate('/bookings')}
                    className="rounded-lg border-[#E2E8F0] text-[#64748B] text-xs flex items-center gap-1"
                  >
                    Details <RightOutlined className="text-[9px]" />
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      </div>

      {/* RIGHT SIDEBAR COLUMN (3 Stacked White Cards) */}
      <div className="xl:col-span-4 space-y-5">
        {/* 1. Latest Customers */}
        <Card className="saas-card" styles={{ body: { padding: '18px 20px' } }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15px] font-bold text-[#111827] m-0">Latest Customers</h3>
            <EllipsisOutlined
              onClick={() => navigate('/leads')}
              className="text-[#94A3B8] text-lg cursor-pointer hover:text-[#111827]"
            />
          </div>

          {data.latestCustomers?.length > 0 ? (
            <div className="space-y-3.5">
              {data.latestCustomers.map((cust: any, idx: number) => (
                <div
                  key={cust.id}
                  onClick={() => navigate('/leads')}
                  className="flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F8FAFC] p-1.5 -mx-1.5 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0 ${
                        AVATAR_TONES[idx % AVATAR_TONES.length]
                      }`}
                    >
                      {cust.name
                        .split(' ')
                        .map((p: string) => p[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111827] truncate">{cust.name}</div>
                      <div className="text-[11px] text-[#94A3B8] truncate">{cust.eventType}</div>
                    </div>
                  </div>
                  <MailOutlined className="text-[#94A3B8] text-sm shrink-0" />
                </div>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No customers yet"
              className="my-4"
            />
          )}
        </Card>

        {/* 2. Collection & Margin Ring (matching "Product Earnings") */}
        <Card className="saas-card" styles={{ body: { padding: '18px 20px' } }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-bold text-[#111827] m-0">Revenue Collection</h3>
            <EllipsisOutlined
              onClick={() => navigate('/finance')}
              className="text-[#94A3B8] text-lg cursor-pointer hover:text-[#111827]"
            />
          </div>

          <div className="flex flex-col items-center py-2">
            <div className="relative w-[136px] h-[136px] flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 136 136">
                <circle
                  cx="68"
                  cy="68"
                  r={ringRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="12"
                />
                <circle
                  cx="68"
                  cy="68"
                  r={ringRadius}
                  fill="none"
                  stroke="#F45B9E"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-[#111827]">{collectionPct}%</span>
                <span className="mt-1 px-2 py-0.5 rounded-full bg-[#D1FAE5] text-[#059669] text-[10px] font-bold">
                  {data.marginPercentage || 0}% margin
                </span>
              </div>
            </div>

            <div className="text-xs text-[#94A3B8] mt-3">total collected revenue</div>
            <div className="text-2xl font-extrabold text-[#111827] mt-1">
              ₹{Number(data.collectedRevenue || 0).toLocaleString('en-IN')}
            </div>

            <div className="flex items-center justify-center gap-5 mt-4 text-xs text-[#64748B]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F45B9E] inline-block" />
                Collected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#E2E8F0] inline-block" />
                Pending
              </span>
            </div>
          </div>
        </Card>

        {/* 3. Popular Event Segments (matching "Popular Products") */}
        <Card className="saas-card" styles={{ body: { padding: '18px 20px' } }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15px] font-bold text-[#111827] m-0">Popular Event Segments</h3>
            <EllipsisOutlined
              onClick={() => navigate('/events')}
              className="text-[#94A3B8] text-lg cursor-pointer hover:text-[#111827]"
            />
          </div>

          {data.popularCategories?.length > 0 ? (
            <div className="space-y-3.5">
              {data.popularCategories.map((cat: any, idx: number) => (
                <div key={cat.name} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm ${
                        CATEGORY_ICON_TONES[idx % CATEGORY_ICON_TONES.length]
                      }`}
                    >
                      {idx === 0 ? <CrownOutlined /> : idx === 1 ? <CalendarOutlined /> : <StarOutlined />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111827] truncate">{cat.name}</div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {cat.count} booking(s) · ₹{Number(cat.total || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                  <span className="w-5 h-5 rounded-md bg-[#10B981] text-white inline-flex items-center justify-center text-[10px] shrink-0">
                    <CheckOutlined />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No booked event segments yet"
              className="my-4"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
