import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class AiService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveCompanyId(user: any): Promise<bigint | null> {
    if (user?.companyId) {
      return BigInt(user.companyId);
    }
    if (user?.tenantId) {
      const c = await this.prisma.company.findFirst({
        where: { tenantId: BigInt(user.tenantId) },
      });
      return c ? c.id : null;
    }
    return null;
  }

  async generateProposal(dto: any, user: any) {
    const { title, eventType, budget = 500000, headcount = 100, preferences } = dto;
    const numericBudget = Number(budget || 500000);
    const cid = await this.resolveCompanyId(user);

    const matchingVendors = cid
      ? await this.prisma.vendor.findMany({
          where: { companyId: cid, isBlacklisted: false, deletedAt: null },
          orderBy: { rating: 'desc' },
          take: 5,
        })
      : [];

    const proposedItems = [
      { item: 'Banquet Hall & Venue Decoration', cost: Math.floor(numericBudget * 0.3) },
      { item: 'Full Course Buffet & Beverage Catering', cost: Math.floor(numericBudget * 0.25) },
      { item: 'Sound, Stage, LED Screen & Lighting Production', cost: Math.floor(numericBudget * 0.15) },
      { item: 'Photography & Cinematic Videography', cost: Math.floor(numericBudget * 0.12) },
      { item: 'Hospitality Desk & Guest Transport Coordination', cost: Math.floor(numericBudget * 0.08) },
    ];

    const totalProposed = proposedItems.reduce((acc, curr) => acc + curr.cost, 0);
    proposedItems.push({ item: 'Contingency / Management Buffer', cost: numericBudget - totalProposed });

    return {
      success: true,
      suggestedTitle: `Proposal: ${eventType || 'Event'} — ${title || 'Untitled Event'}`,
      estimatedBudget: numericBudget,
      headcount: Number(headcount || 100),
      vendorPreferences: preferences || 'Standard',
      matchedVendors: matchingVendors.map((v) => ({
        id: v.id.toString(),
        name: v.name,
        category: v.category,
        rating: Number(v.rating),
      })),
      timeline: [
        { phase: 'Phase 1: Initial Planning & Booking Lock', duration: '2 Weeks', action: 'Draft contracts and hold venues.' },
        { phase: 'Phase 2: Vendor Allocations', duration: '3 Weeks', action: 'Issue POs for decorators and caterers.' },
        { phase: 'Phase 3: Guest & Room Coordination', duration: '2 Weeks', action: 'Finalize RSVP counts and hotel blocks.' },
        { phase: 'Phase 4: Run-of-Show and Rehearsals', duration: '3 Days', action: 'AV check and seating assignment.' },
      ],
      suggestedItems: proposedItems,
    };
  }

  async recommendVendors(category: string, _budgetLimit: number, user: any) {
    const cid = await this.resolveCompanyId(user);
    if (!cid) return [];

    const where: any = {
      companyId: cid,
      isBlacklisted: false,
      deletedAt: null,
    };
    if (category && category !== 'all') {
      where.category = { equals: category, mode: 'insensitive' };
    }

    const vendors = await this.prisma.vendor.findMany({
      where,
      orderBy: { rating: 'desc' },
    });

    return vendors.map((v) => ({
      id: v.id.toString(),
      name: v.name,
      category: v.category,
      rating: Number(v.rating),
    }));
  }

  private async tryExternalLlm(systemPrompt: string, userMessage: string): Promise<string | null> {
    const openAiKey = process.env.OPENAI_API_KEY;
    if (openAiKey && openAiKey.startsWith('sk-') && !openAiKey.includes('mock')) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userMessage },
            ],
            temperature: 0.2,
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const json: any = await res.json();
          const content = json?.choices?.[0]?.message?.content;
          if (content) return content;
        }
      } catch {
        // Fall through to Ollama or DB analytics
      }
    }

    const ollamaUrl = process.env.OLLAMA_URL;
    if (ollamaUrl) {
      try {
        const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: process.env.OLLAMA_MODEL || 'llama3.2',
            stream: false,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userMessage },
            ],
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const json: any = await res.json();
          if (json?.message?.content) return json.message.content;
        }
      } catch {
        // Fall through to DB analytics
      }
    }

    return null;
  }

  async chat(message: string, user: any) {
    const tid = BigInt(user.tenantId);
    const cid = await this.resolveCompanyId(user);
    const msgLower = (message || '').toLowerCase();

    const [rooms, invoices, payments, bookings, leads, events, vendors, expenses] = await Promise.all([
      cid
        ? this.prisma.hotelRoom.findMany({
            where: { property: { companyId: cid }, deletedAt: null },
          })
        : Promise.resolve([]),
      this.prisma.invoice.findMany({
        where: { booking: { tenantId: tid, deletedAt: null }, deletedAt: null },
      }),
      this.prisma.payment.findMany({
        where: { invoice: { booking: { tenantId: tid, deletedAt: null }, deletedAt: null } },
      }),
      this.prisma.booking.findMany({
        where: { tenantId: tid, deletedAt: null },
      }),
      cid
        ? this.prisma.lead.findMany({
            where: { companyId: cid, deletedAt: null },
            include: { stage: true },
          })
        : Promise.resolve([]),
      this.prisma.event.findMany({
        where: { booking: { tenantId: tid, deletedAt: null }, deletedAt: null },
      }),
      cid
        ? this.prisma.vendor.findMany({
            where: { companyId: cid, deletedAt: null },
          })
        : Promise.resolve([]),
      cid
        ? this.prisma.expense.findMany({
            where: { companyId: cid },
          })
        : Promise.resolve([]),
    ]);

    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.status === 'Occupied').length;
    const cleanRooms = rooms.filter((r) => r.status === 'Clean').length;
    const dirtyRooms = rooms.filter((r) => r.status === 'Dirty').length;
    const oooRooms = rooms.filter((r) => r.status === 'OOO').length;
    const occupancyPct = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total), 0);
    const totalPending = invoices.reduce((s, i) => s + Number(i.balance), 0);
    const totalCollected = payments.reduce((s, p) => s + Number(p.amount), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

    const stageCounts = leads.reduce<Record<string, number>>((acc, l) => {
      const name = l.stage?.name || 'Unknown';
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {});

    const liveContext = JSON.stringify({
      leadsCount: leads.length,
      leadStages: stageCounts,
      bookingsCount: bookings.length,
      eventsCount: events.length,
      vendorsCount: vendors.length,
      hotelRooms: { total: totalRooms, occupied: occupiedRooms, clean: cleanRooms, dirty: dirtyRooms, ooo: oooRooms, occupancyPct },
      financeINR: { totalInvoiced, totalCollected, totalPending, totalExpenses },
    });

    const llmReply = await this.tryExternalLlm(
      `You are EventHub 360 AI Copilot. Answer concisely using ONLY these real PostgreSQL metrics (never invent figures): ${liveContext}`,
      message,
    );
    if (llmReply) {
      return { reply: llmReply, source: 'llm' };
    }

    if (msgLower.includes('occupancy') || msgLower.includes('room') || msgLower.includes('hotel')) {
      if (totalRooms === 0) {
        return {
          reply: 'No hotel rooms are currently registered in the PMS database. Add rooms under Hotel PMS to track live occupancy and housekeeping status.',
          source: 'database',
        };
      }
      return {
        reply: `Live PMS status: ${occupancyPct}% occupancy (${occupiedRooms} occupied out of ${totalRooms} rooms). Breakdown: ${cleanRooms} Clean, ${occupiedRooms} Occupied, ${dirtyRooms} Dirty, ${oooRooms} Out of Order.`,
        source: 'database',
      };
    }

    if (
      msgLower.includes('revenue') ||
      msgLower.includes('financial') ||
      msgLower.includes('profit') ||
      msgLower.includes('invoice') ||
      msgLower.includes('payment') ||
      msgLower.includes('expense')
    ) {
      return {
        reply: `Live Finance status across ${bookings.length} booking(s) and ${invoices.length} invoice(s): Total invoiced ₹${totalInvoiced.toLocaleString('en-IN')}, collected ₹${totalCollected.toLocaleString('en-IN')}, outstanding balance ₹${totalPending.toLocaleString('en-IN')}, and logged expenses ₹${totalExpenses.toLocaleString('en-IN')}.`,
        source: 'database',
      };
    }

    if (msgLower.includes('lead') || msgLower.includes('pipeline') || msgLower.includes('crm')) {
      const summary = Object.entries(stageCounts)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      return {
        reply:
          leads.length === 0
            ? 'There are currently 0 CRM leads in the database.'
            : `Live CRM pipeline has ${leads.length} lead(s): ${summary}.`,
        source: 'database',
      };
    }

    if (msgLower.includes('event') || msgLower.includes('booking') || msgLower.includes('vendor')) {
      return {
        reply: `Live Operations summary: ${bookings.length} booking(s), ${events.length} event project(s), and ${vendors.length} registered vendor(s) in PostgreSQL.`,
        source: 'database',
      };
    }

    return {
      reply: `Live EventHub 360 snapshot: ${leads.length} lead(s), ${bookings.length} booking(s), ${events.length} event(s), ${totalRooms} PMS room(s) (${occupancyPct}% occupied), and ₹${totalInvoiced.toLocaleString('en-IN')} invoiced. Ask about "revenue", "occupancy", "leads", or "events" for detailed live metrics.`,
      source: 'database',
    };
  }
}
