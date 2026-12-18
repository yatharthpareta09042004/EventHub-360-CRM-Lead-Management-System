import React, { useState, useEffect, useCallback } from 'react';
import { Button, Avatar, Dropdown, Badge, Drawer, notification, Input } from 'antd';
import {
  AppstoreOutlined,
  BarChartOutlined,
  FileTextOutlined,
  CalendarOutlined,
  HomeOutlined,
  DollarOutlined,
  RobotOutlined,
  SettingOutlined,
  BellOutlined,
  MailOutlined,
  SearchOutlined,
  PlusSquareOutlined,
  UploadOutlined,
  UserOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth';
import api from '../lib/api';
import { disconnectRealtimeSocket, getRealtimeSocket, useRealtime, useSocketStatus } from '../lib/socket';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  sentAt: string;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileVisible, setMobileVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsList, setNotificationsList] = useState<NotificationItem[]>([]);
  const [counts, setCounts] = useState({
    leads: 0,
    quotations: 0,
    bookings: 0,
    events: 0,
    pendingInvoices: 0,
  });
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const isSocketConnected = useSocketStatus();

  const fetchNotificationsAndCounts = useCallback(async () => {
    try {
      const [notifRes, dashRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/finance/dashboard'),
      ]);
      if (Array.isArray(notifRes.data)) {
        setNotificationsList(notifRes.data);
      }
      if (dashRes.data?.sidebarCounts) {
        setCounts(dashRes.data.sidebarCounts);
      }
    } catch {
      // Handled by api interceptor if 401
    }
  }, []);

  useEffect(() => {
    api.get('/auth/me').catch(() => {});
    fetchNotificationsAndCounts();
  }, [fetchNotificationsAndCounts]);

  useRealtime(['*'], fetchNotificationsAndCounts);

  useEffect(() => {
    if (!user?.tenantId) return;
    const socket = getRealtimeSocket(user.tenantId);
    if (!socket) return;

    const handleNewNotification = (payload: { title?: string; message?: string }) => {
      fetchNotificationsAndCounts();
      if (payload?.title) {
        notification.info({
          message: payload.title,
          description: payload.message,
          placement: 'bottomRight',
          duration: 3,
        });
      }
    };

    socket.on('notification:new', handleNewNotification);
    return () => {
      socket.off('notification:new', handleNewNotification);
    };
  }, [user?.tenantId, fetchNotificationsAndCounts]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    disconnectRealtimeSocket();
    logout();
    navigate('/login');
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotificationsList((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleMarkOneRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotificationsList((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const handleQuickSearch = (val: string) => {
    const q = val.trim().toLowerCase();
    if (!q) return;
    const routeMap: Array<[string[], string]> = [
      [['lead', 'crm', 'customer', 'client'], '/leads'],
      [['quot', 'proposal', 'gst'], '/quotations'],
      [['book', 'hold', 'venue'], '/bookings'],
      [['event', 'task', 'gantt'], '/events'],
      [['hotel', 'room', 'pms', 'housekeeping'], '/hotel'],
      [['vendor', 'po', 'supplier'], '/vendors'],
      [['fleet', 'car', 'bus', 'trip', 'transport'], '/fleet'],
      [['fin', 'invoice', 'pay', 'pnl', 'revenue', 'expense'], '/finance'],
      [['ai', 'bot', 'copilot'], '/ai'],
      [['set', 'role', 'rbac', 'profile'], '/settings'],
      [['home', 'dash', 'overview'], '/'],
    ];
    for (const [keywords, path] of routeMap) {
      if (keywords.some((k) => q.includes(k))) {
        navigate(path);
        return;
      }
    }
  };

  const pageTitleMap: Record<string, string> = {
    '/': 'Administration Overview',
    '/leads': 'CRM Leads & Pipeline',
    '/quotations': 'Quotations & Proposals',
    '/bookings': 'Holds & Bookings',
    '/events': 'Events & Task Gantt',
    '/hotel': 'Hotel PMS & Rooms',
    '/vendors': 'Vendors & Purchase Orders',
    '/fleet': 'Transport & Fleet',
    '/finance': 'Finance & P&L Ledger',
    '/ai': 'AI Copilot Assistant',
    '/settings': 'Profile & Settings',
  };

  const unreadCount = notificationsList.filter((n) => !n.isRead).length;

  const profileMenu = {
    items: [
      {
        key: 'profile',
        label: (
          <div className="px-2 py-1">
            <div className="font-bold text-[#111827]">{user?.firstName} {user?.lastName}</div>
            <div className="text-xs text-[#64748B]">{user?.email}</div>
            <div className="text-xs text-[#1C8EFF] mt-1 font-semibold">{user?.roles?.join(', ')}</div>
          </div>
        ),
      },
      { type: 'divider' as const },
      {
        key: 'settings',
        label: 'Settings',
        onClick: () => navigate('/settings'),
      },
      {
        key: 'logout',
        danger: true,
        label: 'Sign Out',
        onClick: handleLogout,
      },
    ],
  };

  const notificationMenu = {
    items: [
      ...(notificationsList.length === 0
        ? [
            {
              key: 'empty',
              label: (
                <div className="py-3 px-2 text-xs text-[#64748B] text-center">
                  No notifications yet
                </div>
              ),
            },
          ]
        : notificationsList.slice(0, 8).map((n) => ({
            key: n.id,
            onClick: () => handleMarkOneRead(n.id),
            label: (
              <div className="py-1 max-w-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold text-sm ${n.isRead ? 'text-[#64748B]' : 'text-[#111827]'}`}>
                    {n.title}
                  </span>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#F45B9E] inline-block" />}
                </div>
                <div className="text-xs text-[#64748B]">{n.message}</div>
              </div>
            ),
          }))),
      ...(notificationsList.length > 0
        ? [
            { type: 'divider' as const },
            {
              key: 'clear',
              onClick: handleMarkAllRead,
              label: <div className="text-center text-xs font-semibold text-[#1C8EFF]">Mark all read</div>,
            },
          ]
        : []),
    ],
  };

  const goTo = (path: string) => {
    navigate(path);
    setMobileVisible(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white px-3 py-5 justify-between select-none">
      <div>
        {/* Brand Logo like sample ("dub.") */}
        <div
          onClick={() => goTo('/')}
          className="flex items-center gap-2.5 px-4 mb-6 cursor-pointer"
        >
          <div className="flex items-center">
            <span className="w-3.5 h-6 rounded-l-full bg-[#F45B9E] inline-block" />
            <span className="w-3.5 h-6 rounded-r-full bg-[#1C8EFF] inline-block -ml-0.5" />
          </div>
          <span className="font-extrabold text-[21px] tracking-tight text-[#111827]">
            eventhub<span className="text-[#1C8EFF]">.</span>
          </span>
        </div>

        {/* Main Navigation */}
        <div className="space-y-1">
          <div
            onClick={() => goTo('/')}
            className={`dub-nav-item ${location.pathname === '/' ? 'active' : ''}`}
          >
            <AppstoreOutlined className="text-base" />
            <span>Overview</span>
          </div>

          <div
            onClick={() => goTo('/leads')}
            className={`dub-nav-item justify-between ${location.pathname === '/leads' ? 'active' : ''}`}
          >
            <div className="flex items-center gap-3">
              <BarChartOutlined className="text-base" />
              <span>CRM Leads</span>
            </div>
            {counts.leads > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#E2E8F0] text-[#475569]">
                {counts.leads}
              </span>
            )}
          </div>

          <div
            onClick={() => goTo('/quotations')}
            className={`dub-nav-item justify-between ${location.pathname === '/quotations' ? 'active' : ''}`}
          >
            <div className="flex items-center gap-3">
              <FileTextOutlined className="text-base" />
              <span>Quotations</span>
            </div>
            {counts.quotations > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#F1F5F9] text-[#475569]">
                {counts.quotations}
              </span>
            )}
          </div>

          {/* Nested Tree Section matching "Portfolio" in sample */}
          <div className="pt-1">
            <div className="flex items-center gap-3 px-[18px] py-2 text-[13.5px] font-medium text-[#111827]">
              <AppstoreOutlined className="text-base text-[#64748B]" />
              <span>Operations</span>
            </div>
            <div className="ml-7 pl-4 border-l border-[#E2E8F0] space-y-1 mt-0.5">
              <div
                onClick={() => goTo('/bookings')}
                className={`dub-nav-item !px-2.5 !py-1.5 justify-between text-[13px] ${location.pathname === '/bookings' ? 'active' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <CalendarOutlined className="text-xs" />
                  <span>Bookings</span>
                </div>
                {counts.bookings > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#F1F5F9] text-[#475569]">
                    {counts.bookings}
                  </span>
                )}
              </div>

              <div
                onClick={() => goTo('/events')}
                className={`dub-nav-item !px-2.5 !py-1.5 justify-between text-[13px] ${location.pathname === '/events' ? 'active' : ''}`}
              >
                <span>Events</span>
                {counts.events > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#F45B9E] text-white">
                    {counts.events}
                  </span>
                )}
              </div>

              <div
                onClick={() => goTo('/finance')}
                className={`dub-nav-item !px-2.5 !py-1.5 justify-between text-[13px] ${location.pathname === '/finance' ? 'active' : ''}`}
              >
                <span>Finance & P&amp;L</span>
                {counts.pendingInvoices > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#1E293B] text-white">
                    {counts.pendingInvoices}
                  </span>
                )}
              </div>

              <div
                onClick={() => goTo('/hotel')}
                className={`dub-nav-item !px-2.5 !py-1.5 text-[13px] ${location.pathname === '/hotel' ? 'active' : ''}`}
              >
                <span>Hotel PMS</span>
              </div>

              <div
                onClick={() => goTo('/vendors')}
                className={`dub-nav-item !px-2.5 !py-1.5 text-[13px] ${location.pathname === '/vendors' ? 'active' : ''}`}
              >
                <span>Vendors &amp; POs</span>
              </div>

              <div
                onClick={() => goTo('/fleet')}
                className={`dub-nav-item !px-2.5 !py-1.5 text-[13px] ${location.pathname === '/fleet' ? 'active' : ''}`}
              >
                <span>Fleet &amp; Trips</span>
              </div>
            </div>
          </div>

          <div
            onClick={() => goTo('/ai')}
            className={`dub-nav-item ${location.pathname === '/ai' ? 'active' : ''}`}
          >
            <RobotOutlined className="text-base" />
            <span>AI Assistant</span>
          </div>
        </div>

        {/* Primary Blue CTA Button like "Submit Request" */}
        <div className="px-2 mt-6">
          <Button
            type="primary"
            block
            icon={<PlusSquareOutlined />}
            onClick={() => goTo('/leads')}
            className="h-10 rounded-xl bg-[#1C8EFF] hover:bg-[#0D7AE6] border-none font-semibold text-[13px] shadow-md shadow-blue-500/20 flex items-center justify-center"
          >
            New Lead Request
          </Button>
        </div>

        {/* Dashed Upload / Quick Proposal Card like sample */}
        <div className="px-2 mt-4">
          <div
            onClick={() => goTo('/quotations')}
            className="cursor-pointer rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] transition-colors p-4 text-center"
          >
            <div className="w-9 h-9 rounded-full bg-[#1E293B] text-white flex items-center justify-center mx-auto mb-2.5 shadow-sm">
              <UploadOutlined className="text-sm" />
            </div>
            <div className="text-xs font-semibold text-[#111827]">Draft new proposal</div>
            <div className="text-[11px] text-[#94A3B8] mt-0.5">Open quotation builder</div>
          </div>
        </div>
      </div>

      {/* Bottom Settings & Profile */}
      <div className="pt-4 border-t border-[#F1F5F9] space-y-1">
        <div
          onClick={() => goTo('/settings')}
          className={`dub-nav-item ${location.pathname === '/settings' ? 'active' : ''}`}
        >
          <UserOutlined className="text-base" />
          <span>Profile</span>
        </div>
        <div
          onClick={() => goTo('/settings')}
          className="dub-nav-item"
        >
          <SettingOutlined className="text-base" />
          <span>Settings</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen p-2 sm:p-4 lg:p-6 flex justify-center">
      {/* Main SaaS App Window matching sample layout */}
      <div className="w-full max-w-[1440px] bg-[#F7F9FC] rounded-[26px] shadow-[0_24px_60px_rgba(15,23,42,0.08)] border border-white/80 overflow-hidden flex min-h-[calc(100vh-3rem)]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-[240px] shrink-0 bg-white border-r border-[#EEF1F6]">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Drawer */}
        <Drawer
          placement="left"
          closable={false}
          onClose={() => setMobileVisible(false)}
          open={mobileVisible}
          width={250}
          styles={{ body: { padding: 0, background: '#FFFFFF' } }}
        >
          {renderSidebarContent()}
        </Drawer>

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F7F9FC]">
          {/* Top Bar */}
          <header className="px-5 md:px-7 py-4 flex items-center justify-between gap-4 border-b border-[#EEF1F6]/70 bg-[#F7F9FC]">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                type="text"
                icon={<MenuOutlined />}
                onClick={() => setMobileVisible(true)}
                className="lg:hidden text-[#111827]"
              />
              <h1 className="text-lg md:text-xl font-bold text-[#111827] m-0 truncate">
                {pageTitleMap[location.pathname] || 'EventHub 360'}
              </h1>
            </div>

            {/* Search bar like sample */}
            <div className="hidden md:flex flex-1 max-w-xs">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onPressEnter={() => handleQuickSearch(searchQuery)}
                placeholder="search..."
                suffix={<SearchOutlined className="text-[#94A3B8]" />}
                className="rounded-xl bg-white border-[#EEF1F6] shadow-sm h-9 text-sm"
              />
            </div>

            {/* Right Action Icons */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#EEF1F6] text-[11px] font-semibold">
                <span className={`w-2 h-2 rounded-full ${isSocketConnected ? 'bg-[#10B981]' : 'bg-[#F59E0B]'}`} />
                <span className={isSocketConnected ? 'text-[#10B981]' : 'text-[#D97706]'}>
                  {isSocketConnected ? 'Live' : 'Syncing'}
                </span>
              </div>

              <Button
                shape="circle"
                type="text"
                icon={<MailOutlined />}
                onClick={() => navigate('/ai')}
                className="text-[#64748B] hover:text-[#1C8EFF] hover:bg-white"
              />

              <Dropdown menu={notificationMenu} placement="bottomRight" trigger={['click']}>
                <Badge count={unreadCount} size="small" color="#F45B9E">
                  <Button
                    shape="circle"
                    type="text"
                    icon={<BellOutlined />}
                    className="text-[#64748B] hover:text-[#1C8EFF] hover:bg-white"
                  />
                </Badge>
              </Dropdown>

              <Dropdown menu={profileMenu} placement="bottomRight" trigger={['click']}>
                <div className="flex items-center gap-2 cursor-pointer pl-1">
                  <Avatar
                    size={34}
                    style={{ backgroundColor: '#F59E0B', fontWeight: 700 }}
                  >
                    {user?.firstName?.[0]?.toUpperCase() || 'A'}
                  </Avatar>
                </div>
              </Dropdown>
            </div>
          </header>

          {/* Page Body */}
          <main className="p-5 md:p-7 flex-1 overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
