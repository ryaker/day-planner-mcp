// ─── Domain Types ──────────────────────────────────────────────────────────

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string;       // ISO 8601
  endTime: string;         // ISO 8601
  attendeeEmails: string[];
  attendeeNames: string[];
  location?: string;
  description?: string;
  meetingLink?: string;
  isAllDay: boolean;
}

export interface EmailThread {
  id: string;
  subject: string;
  snippet: string;
  from: string;
  fromEmail: string;
  date: string;            // ISO 8601
  unread: boolean;
  important: boolean;
  labels: string[];
  threadUrl: string;
}

export interface DriveDoc {
  id: string;
  title: string;
  mimeType: string;
  modifiedTime: string;    // ISO 8601
  modifiedBy: string;
  url: string;
  iconUrl?: string;
  relevanceReason?: string; // Why this doc was surfaced
}

export interface DayPlannerData {
  generatedAt: string;     // ISO 8601
  date: string;            // YYYY-MM-DD
  events: CalendarEvent[];
  emails: EmailThread[];
  recentDocs: DriveDoc[];
  // Cross-references populated by aggregator
  eventEmailMap: Record<string, EmailThread[]>;   // eventId -> related emails
  eventDocMap: Record<string, DriveDoc[]>;        // eventId -> related docs
}

// ─── MCP App UI Message Types ──────────────────────────────────────────────

export type UIActionType =
  | 'mark_email_handled'
  | 'start_meeting_prep'
  | 'snooze_email'
  | 'open_doc'
  | 'expand_event';

export interface UIAction {
  type: UIActionType;
  payload: Record<string, string>;
}

// ─── Tool Input/Output ─────────────────────────────────────────────────────

export interface LoadDayPlannerInput {
  date?: string;           // YYYY-MM-DD, defaults to today
  daysAhead?: number;      // Include events N days ahead (default 0 = today only)
  maxEmails?: number;      // Max emails to fetch (default 20)
  maxDocs?: number;        // Max recent docs to fetch (default 10)
}

export interface ActionInput {
  action: UIAction;
  currentData: DayPlannerData;
}
