/**
 * MockDataService
 *
 * Provides generic sample data for development and testing.
 *
 * In production, replace each fetch* method with parallel tool calls to
 * the real Google Calendar MCP, Gmail MCP, and Google Drive MCP.
 * The aggregation, cross-reference logic, and UI are unchanged — swapping
 * mock → real is purely a data-layer concern.
 */

import type {
  CalendarEvent,
  EmailThread,
  DriveDoc,
} from '../types.js';

export class MockDataService {

  // ── Calendar ─────────────────────────────────────────────────────────────

  async fetchCalendarEvents(date: string): Promise<CalendarEvent[]> {
    const base = new Date(date);
    const fmt = (h: number, m = 0) => {
      const d = new Date(base);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    };

    return [
      {
        id: 'evt_001',
        title: 'Q2 Planning Review',
        startTime: fmt(9, 0),
        endTime: fmt(10, 0),
        attendeeEmails: ['alex.chen@example.com', 'morgan.lee@example.com'],
        attendeeNames: ['Alex Chen', 'Morgan Lee'],
        location: 'Zoom',
        meetingLink: 'https://zoom.us/j/123456789',
        description: 'Quarterly planning review — goals, blockers, and roadmap alignment.',
        isAllDay: false,
      },
      {
        id: 'evt_002',
        title: 'Vendor Review: Cloud Services',
        startTime: fmt(11, 0),
        endTime: fmt(11, 45),
        attendeeEmails: ['vendor@cloudco.example.com', 'procurement@example.com'],
        attendeeNames: ['CloudCo Team', 'Procurement'],
        location: 'Conference Room B',
        description: 'Evaluate contract terms, SLAs, and data residency commitments.',
        isAllDay: false,
      },
      {
        id: 'evt_003',
        title: 'Lunch Break',
        startTime: fmt(12, 0),
        endTime: fmt(13, 0),
        attendeeEmails: [],
        attendeeNames: [],
        isAllDay: false,
      },
      {
        id: 'evt_004',
        title: 'Engineering Sprint Planning',
        startTime: fmt(14, 0),
        endTime: fmt(15, 30),
        attendeeEmails: ['eng@example.com', 'platform@example.com'],
        attendeeNames: ['Engineering Team', 'Platform Team'],
        meetingLink: 'https://meet.google.com/abc-defg-hij',
        description: 'Sprint kickoff — scope, estimates, and dependency review.',
        isAllDay: false,
      },
      {
        id: 'evt_005',
        title: 'Executive Demo',
        startTime: fmt(16, 0),
        endTime: fmt(16, 30),
        attendeeEmails: ['cto@example.com'],
        attendeeNames: ['Jordan Smith (CTO)'],
        location: 'Executive Boardroom',
        description: 'Demo new platform capabilities to the executive team.',
        isAllDay: false,
      },
    ];
  }

  // ── Gmail ─────────────────────────────────────────────────────────────────

  async fetchEmailThreads(maxEmails: number): Promise<EmailThread[]> {
    const threads: EmailThread[] = [
      {
        id: 'thread_001',
        subject: 'Re: Q2 Roadmap — Review Requested',
        snippet: 'Alex — attached is the updated architecture doc. Can you review before Thursday\'s planning session?',
        from: 'Morgan Lee',
        fromEmail: 'morgan.lee@example.com',
        date: new Date(Date.now() - 2 * 3600000).toISOString(),
        unread: true,
        important: true,
        labels: ['INBOX', 'IMPORTANT'],
        threadUrl: 'https://mail.google.com/mail/u/0/#inbox/thread_001',
      },
      {
        id: 'thread_002',
        subject: 'Security Audit Results — Action Required',
        snippet: 'The audit identified 3 items requiring immediate attention. Full report attached.',
        from: 'Security Team',
        fromEmail: 'security@example.com',
        date: new Date(Date.now() - 5 * 3600000).toISOString(),
        unread: true,
        important: true,
        labels: ['INBOX', 'IMPORTANT'],
        threadUrl: 'https://mail.google.com/mail/u/0/#inbox/thread_002',
      },
      {
        id: 'thread_003',
        subject: 'API Integration — Blocking Issue',
        snippet: 'The ingestion pipeline is failing on the production endpoint. ETA for fix: 48hrs.',
        from: 'Engineering Team',
        fromEmail: 'eng@example.com',
        date: new Date(Date.now() - 18 * 3600000).toISOString(),
        unread: false,
        important: true,
        labels: ['INBOX'],
        threadUrl: 'https://mail.google.com/mail/u/0/#inbox/thread_003',
      },
      {
        id: 'thread_004',
        subject: 'Platform Access Request Backlog',
        snippet: '8 pending access requests from internal teams. Approval needed by EOD.',
        from: 'Platform Team',
        fromEmail: 'platform@example.com',
        date: new Date(Date.now() - 24 * 3600000).toISOString(),
        unread: true,
        important: false,
        labels: ['INBOX'],
        threadUrl: 'https://mail.google.com/mail/u/0/#inbox/thread_004',
      },
      {
        id: 'thread_005',
        subject: 'Vendor Meeting Prep — Contract Review',
        snippet: 'Agenda: (1) usage audit, (2) data residency terms, (3) SLA review.',
        from: 'CloudCo Team',
        fromEmail: 'vendor@cloudco.example.com',
        date: new Date(Date.now() - 36 * 3600000).toISOString(),
        unread: false,
        important: false,
        labels: ['INBOX'],
        threadUrl: 'https://mail.google.com/mail/u/0/#inbox/thread_005',
      },
    ];

    return threads.slice(0, maxEmails);
  }

  // ── Drive ─────────────────────────────────────────────────────────────────

  async fetchRecentDocs(maxDocs: number): Promise<DriveDoc[]> {
    const docs: DriveDoc[] = [
      {
        id: 'doc_001',
        title: 'Q2 Roadmap v2.4',
        mimeType: 'application/vnd.google-apps.document',
        modifiedTime: new Date(Date.now() - 1 * 3600000).toISOString(),
        modifiedBy: 'Alex Chen',
        url: 'https://docs.google.com/document/d/doc_001',
        relevanceReason: 'Shared in Q2 Planning Review',
      },
      {
        id: 'doc_002',
        title: 'Platform Architecture — Phase 2',
        mimeType: 'application/vnd.google-apps.presentation',
        modifiedTime: new Date(Date.now() - 3 * 3600000).toISOString(),
        modifiedBy: 'You',
        url: 'https://docs.google.com/presentation/d/doc_002',
        relevanceReason: 'Needed for executive demo',
      },
      {
        id: 'doc_003',
        title: 'Technical Design — Use Case Model',
        mimeType: 'application/vnd.google-apps.spreadsheet',
        modifiedTime: new Date(Date.now() - 6 * 3600000).toISOString(),
        modifiedBy: 'Morgan Lee',
        url: 'https://docs.google.com/spreadsheets/d/doc_003',
        relevanceReason: 'Referenced in planning review email',
      },
      {
        id: 'doc_004',
        title: 'Security Audit Report Q1',
        mimeType: 'application/vnd.google-apps.spreadsheet',
        modifiedTime: new Date(Date.now() - 12 * 3600000).toISOString(),
        modifiedBy: 'Security Team',
        url: 'https://docs.google.com/spreadsheets/d/doc_004',
        relevanceReason: 'Audit results — action required',
      },
      {
        id: 'doc_005',
        title: 'API Integration Runbook',
        mimeType: 'application/vnd.google-apps.document',
        modifiedTime: new Date(Date.now() - 20 * 3600000).toISOString(),
        modifiedBy: 'Engineering Team',
        url: 'https://docs.google.com/document/d/doc_005',
        relevanceReason: 'Sprint planning reference',
      },
    ];

    return docs.slice(0, maxDocs);
  }

  // ── Cross-Reference Engine ────────────────────────────────────────────────
  // Matches emails and docs to calendar events by attendee email,
  // subject keywords, and recency. In production this logic could
  // also be delegated to the model via a dedicated tool call.

  crossReference(
    events: CalendarEvent[],
    emails: EmailThread[],
    docs: DriveDoc[],
  ): {
    eventEmailMap: Record<string, EmailThread[]>;
    eventDocMap: Record<string, DriveDoc[]>;
  } {
    const eventEmailMap: Record<string, EmailThread[]> = {};
    const eventDocMap: Record<string, DriveDoc[]> = {};

    for (const event of events) {
      eventEmailMap[event.id] = emails.filter(email => {
        const attendeeMatch = event.attendeeEmails.includes(email.fromEmail);
        const keywordMatch = this.keywordOverlap(event.title, email.subject);
        return attendeeMatch || keywordMatch;
      });

      eventDocMap[event.id] = docs.filter(doc => {
        const keywordMatch = this.keywordOverlap(event.title, doc.title);
        const relevanceMatch = doc.relevanceReason
          ? this.keywordOverlap(event.title, doc.relevanceReason)
          : false;
        return keywordMatch || relevanceMatch;
      });
    }

    return { eventEmailMap, eventDocMap };
  }

  private keywordOverlap(a: string, b: string): boolean {
    const stopWords = new Set(['the', 'and', 'for', 'with', 'from', 'this', 'that', 'are', 'was']);
    const tokenize = (s: string) =>
      s.toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter(w => w.length > 3 && !stopWords.has(w));

    const tokensA = new Set(tokenize(a));
    const tokensB = tokenize(b);
    return tokensB.some(t => tokensA.has(t));
  }
}
