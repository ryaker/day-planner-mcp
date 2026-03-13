import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';
import { MockDataService } from '../services/mockData.js';
import type { DayPlannerData, UIAction } from '../types.js';

const svc = new MockDataService();

// The ui:// URI must match the one registered in registerAppResource (src/index.ts)
const RESOURCE_URI = 'ui://day-planner/app.html';

// ── Schema Definitions ─────────────────────────────────────────────────────

const LoadDayPlannerSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
    .describe('Date to plan for in YYYY-MM-DD format. Defaults to today.'),
  maxEmails: z.number().int().min(1).max(50).default(10)
    .describe('Max email threads to surface (default 10)'),
  maxDocs: z.number().int().min(1).max(20).default(5)
    .describe('Max recent Drive docs to surface (default 5)'),
});

const HandleActionSchema = z.object({
  actionType: z.enum(['mark_email_handled', 'start_meeting_prep', 'snooze_email', 'open_doc'])
    .describe('The type of action the user triggered in the UI'),
  payload: z.record(z.string())
    .describe('Action-specific payload (e.g. threadId, eventId, hours)'),
  currentDataJson: z.string()
    .describe('JSON-serialized DayPlannerData from the last load_day_planner call'),
});

// ── Tool Registration ──────────────────────────────────────────────────────

export function registerDayPlannerTools(server: McpServer): void {

  /**
   * load_day_planner
   *
   * The _meta.ui.resourceUri field tells the host to fetch and render the
   * MCP App HTML. The tool result (DayPlannerData JSON) is pushed to the
   * app via app.ontoolresult.
   */
  registerAppTool(
    server,
    'load_day_planner',
    {
      title: 'Load Day Planner',
      description: `Opens an interactive day planning dashboard showing your calendar, emails, and docs.

The dashboard shows:
- Today's calendar events (expandable to reveal related emails and docs)
- Inbox emails prioritized by importance
- Recent Drive documents surfaced by meeting context
- Interactive buttons: expand events, mark emails handled, start meeting prep

Use this to give the user a holistic view of their day.`,
      inputSchema: LoadDayPlannerSchema.shape,
      _meta: { ui: { resourceUri: RESOURCE_URI } },
    },
    async ({ date, maxEmails, maxDocs }) => {
      date = date ?? new Date().toISOString().split('T')[0];

      const [events, emails, recentDocs] = await Promise.all([
        svc.fetchCalendarEvents(date),
        svc.fetchEmailThreads(maxEmails),
        svc.fetchRecentDocs(maxDocs),
      ]);

      const { eventEmailMap, eventDocMap } = svc.crossReference(events, emails, recentDocs);

      const data: DayPlannerData = {
        generatedAt: new Date().toISOString(),
        date,
        events,
        emails,
        recentDocs,
        eventEmailMap,
        eventDocMap,
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data) }],
      };
    },
  );

  /**
   * handle_day_planner_action
   *
   * Called by the UI via app.callServerTool() when the user clicks an action button.
   */
  server.registerTool(
    'handle_day_planner_action',
    {
      title: 'Handle Day Planner Action',
      description: `Processes an interactive action triggered by the user in the Day Planner UI.

Action types:
  - mark_email_handled: User marked an email thread as done
  - start_meeting_prep: User wants prep help for a meeting
  - snooze_email: Snooze an email for N hours
  - open_doc: User opened a Drive document`,
      inputSchema: HandleActionSchema.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
      },
    },
    async ({ actionType, payload, currentDataJson }) => {
      const data = JSON.parse(currentDataJson) as DayPlannerData;
      let guidance = '';

      switch (actionType) {
        case 'mark_email_handled': {
          const thread = data.emails.find(e => e.id === payload.threadId);
          guidance = thread
            ? `User marked "${thread.subject}" as handled. You can call Gmail MCP to mark thread ${payload.threadId} as read.`
            : 'Thread not found.';
          break;
        }
        case 'start_meeting_prep': {
          const event = data.events.find(e => e.id === payload.eventId);
          if (event) {
            const relatedEmails = data.eventEmailMap[event.id] ?? [];
            const relatedDocs   = data.eventDocMap[event.id]   ?? [];
            guidance = `Meeting prep for "${event.title}" at ${new Date(event.startTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.

Attendees: ${event.attendeeNames.join(', ')}
Related emails: ${relatedEmails.map(e => e.subject).join('; ') || 'none'}
Related docs: ${relatedDocs.map(d => d.title).join('; ') || 'none'}

Recommended: fetch full thread content from Gmail MCP and doc summaries from Drive MCP, then synthesize a meeting brief.`;
          } else {
            guidance = 'Event not found.';
          }
          break;
        }
        case 'snooze_email': {
          const thread = data.emails.find(e => e.id === payload.threadId);
          guidance = thread
            ? `User snoozed "${thread.subject}" for ${payload.hours} hours.`
            : 'Thread not found.';
          break;
        }
        case 'open_doc': {
          guidance = `User opened "${payload.title}". Fetch doc content from Drive MCP if user asks about it.`;
          break;
        }
        default:
          guidance = `Unknown action: ${actionType}`;
      }

      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ actionType, payload, guidance }) }],
      };
    },
  );
}
