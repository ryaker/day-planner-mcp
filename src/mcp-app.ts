/**
 * Day Planner MCP App — UI entry point
 *
 * Communicates with the host (Claude Desktop / Claude.ai) via the App class,
 * which uses postMessage under the hood. Data flows:
 *   1. Host calls load_day_planner tool → server returns JSON
 *   2. Host renders this HTML in a sandboxed iframe
 *   3. app.ontoolresult fires with the tool result
 *   4. We parse the JSON and render the day planner UI
 *   5. User interactions call handle_day_planner_action via app.callServerTool()
 */

import { App } from '@modelcontextprotocol/ext-apps';
import type { DayPlannerData, EmailThread, DriveDoc, CalendarEvent } from './types.js';

// ── App setup ──────────────────────────────────────────────────────────────

const app = new App({ name: 'Day Planner', version: '1.0.0' });
app.connect();

// ── Reactive state ─────────────────────────────────────────────────────────

let currentData: DayPlannerData | null = null;
let state = {
  expandedEvent: null as string | null,
  handledEmails: new Set<string>(),
};

function setState(update: Partial<typeof state>) {
  state = { ...state, ...update };
  if (currentData) render(currentData);
}

// ── Receive initial tool result from host ──────────────────────────────────

app.ontoolresult = (result: any) => {
  const textContent = result.content?.find((c: any) => c.type === 'text');
  if (!textContent?.text) return;
  try {
    currentData = JSON.parse(textContent.text) as DayPlannerData;
    render(currentData);
    // Start live clock
    setInterval(() => {
      const el = document.getElementById('live-clock');
      if (el) el.textContent = getNowLabel();
    }, 1000);
  } catch {
    document.getElementById('root')!.innerHTML =
      `<div class="loading" style="color:var(--danger)">Failed to load day planner data</div>`;
  }
};

// ── Actions ────────────────────────────────────────────────────────────────

async function sendAction(actionType: string, payload: Record<string, string>) {
  // Handle locally first for instant feedback
  if (actionType === 'expand_event') {
    setState({
      expandedEvent: state.expandedEvent === payload.eventId ? null : payload.eventId,
    });
    return;
  }
  if (actionType === 'mark_email_handled') {
    const next = new Set(state.handledEmails);
    next.add(payload.threadId);
    setState({ handledEmails: next });
  }

  // Then notify the model via tool call
  if (!currentData) return;
  try {
    await app.callServerTool({
      name: 'handle_day_planner_action',
      arguments: {
        actionType,
        payload,
        currentDataJson: JSON.stringify(currentData),
      },
    });
  } catch {
    // Non-fatal — local state already updated
  }
}

// Expose sendAction globally so inline onclick handlers can call it
(window as any).sendAction = sendAction;

// ── Helpers ────────────────────────────────────────────────────────────────

function getNowLabel() {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function fmtRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return Math.floor(diff / 60000) + 'm ago';
  if (h < 24) return h + 'h ago';
  return Math.floor(h / 24) + 'd ago';
}

function docIcon(mime: string) {
  if (mime.includes('document')) return '📄';
  if (mime.includes('spreadsheet')) return '📊';
  if (mime.includes('presentation')) return '📑';
  return '📁';
}

function esc(s: string) {
  return s.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ── Render ─────────────────────────────────────────────────────────────────

function render(data: DayPlannerData) {
  const root = document.getElementById('root')!;
  const { expandedEvent, handledEmails } = state;

  const meetingEvents = data.events.filter(e => !e.isAllDay);
  const importantUnread = data.emails.filter(e => e.important && e.unread && !handledEmails.has(e.id));
  const otherEmails = data.emails.filter(e => !(e.important && e.unread) || handledEmails.has(e.id));

  root.innerHTML = `
    <div class="header">
      <div class="header-left">
        <div class="header-logo">📅</div>
        <div>
          <div class="header-title">Day Planner</div>
          <div class="header-date">${data.date}</div>
        </div>
      </div>
      <div class="live-badge">
        <div class="live-dot"></div>
        LIVE · <span id="live-clock">${getNowLabel()}</span>
      </div>
    </div>

    <div class="main">
      <div class="col-left">
        <div class="section-label">Today's Schedule</div>
        <div class="now-line">▶ Now: ${getNowLabel()}</div>
        ${meetingEvents.map(event => renderEvent(event, data, expandedEvent)).join('')}
      </div>

      <div class="col-right">
        ${importantUnread.length > 0 ? `
          <div class="section-label">🔥 Needs Attention (${importantUnread.length})</div>
          ${importantUnread.map(email => renderEmail(email, true, handledEmails)).join('')}
        ` : `<div style="font-size:12px;color:var(--success);padding:8px 0;">✓ Inbox clear</div>`}

        <div class="section-label" style="margin-top:8px;">Other Emails</div>
        ${otherEmails.map(email => renderEmail(email, false, handledEmails)).join('')}

        <div class="section-label" style="margin-top:8px;">Recent Docs</div>
        ${data.recentDocs.map(doc => renderDoc(doc)).join('')}
      </div>
    </div>
  `;
}

function renderEvent(event: CalendarEvent, data: DayPlannerData, expandedEvent: string | null) {
  const relatedEmails = data.eventEmailMap[event.id] ?? [];
  const relatedDocs   = data.eventDocMap[event.id]   ?? [];
  const isExpanded    = expandedEvent === event.id;
  const hasAction     = relatedEmails.some(e => e.unread && e.important);

  return `<div
    class="event-card${isExpanded ? ' expanded' : ''}${hasAction ? ' has-action' : ''}"
    onclick="sendAction('expand_event', { eventId: '${esc(event.id)}' })"
  >
    <div class="event-header">
      <div class="event-title">${event.title}</div>
      <div class="event-time">${fmtTime(event.startTime)} – ${fmtTime(event.endTime)}</div>
    </div>
    <div class="event-meta">
      ${event.attendeeEmails.length > 0
        ? `<span class="badge info">👥 ${event.attendeeNames.slice(0,2).join(', ')}${event.attendeeNames.length > 2 ? ' +' + (event.attendeeNames.length - 2) : ''}</span>`
        : ''}
      ${relatedEmails.length > 0
        ? `<span class="badge ${hasAction ? 'warn' : ''}">✉ ${relatedEmails.length} email${relatedEmails.length > 1 ? 's' : ''}</span>`
        : ''}
      ${relatedDocs.length > 0
        ? `<span class="badge info">📄 ${relatedDocs.length} doc${relatedDocs.length > 1 ? 's' : ''}</span>`
        : ''}
      ${event.meetingLink ? `<span class="badge info">🔗 Link</span>` : ''}
      ${event.location && !event.meetingLink ? `<span class="badge">${event.location}</span>` : ''}
    </div>
    ${isExpanded ? `
      <div class="event-expand" onclick="event.stopPropagation()">
        ${event.description ? `<div style="font-size:12px;color:var(--text-dim);line-height:1.5;">${event.description}</div>` : ''}
        ${relatedEmails.length > 0 ? `
          <div>
            <div class="expand-section-title">Related Emails</div>
            ${relatedEmails.map(em => `
              <a class="related-item" href="${em.threadUrl}" target="_blank">
                <span class="related-icon">✉️</span>
                <div>
                  <div class="related-title">${em.subject}</div>
                  <div class="related-meta">${em.from} · ${fmtRelative(em.date)}</div>
                </div>
              </a>
            `).join('')}
          </div>
        ` : ''}
        ${relatedDocs.length > 0 ? `
          <div>
            <div class="expand-section-title">Related Docs</div>
            ${relatedDocs.map(doc => `
              <a class="related-item" href="${doc.url}" target="_blank">
                <span class="related-icon">${docIcon(doc.mimeType)}</span>
                <div>
                  <div class="related-title">${doc.title}</div>
                  <div class="related-meta">${doc.modifiedBy} · ${fmtRelative(doc.modifiedTime)}</div>
                </div>
              </a>
            `).join('')}
          </div>
        ` : ''}
        ${event.attendeeEmails.length > 0 ? `
          <button class="prep-btn"
            onclick="sendAction('start_meeting_prep', { eventId: '${esc(event.id)}', title: '${esc(event.title)}' })">
            ⚡ Start Meeting Prep
          </button>
        ` : ''}
      </div>
    ` : ''}
  </div>`;
}

function renderEmail(email: EmailThread, isImportant: boolean, handledEmails: Set<string>) {
  const isHandled = handledEmails.has(email.id);
  return `
    <div class="email-item${email.unread && !isHandled ? ' unread' : ''}${isImportant && email.unread ? ' important' : ''}${isHandled ? ' email-handled' : ''}">
      <div class="email-header">
        <span class="email-from">${email.from}</span>
        <span class="email-time">${fmtRelative(email.date)}</span>
      </div>
      <div class="email-subject">${email.subject}</div>
      <div class="email-snippet">${email.snippet}</div>
      ${isImportant && !isHandled ? `
        <div class="email-actions">
          <button class="action-btn primary" onclick="window.open('${email.threadUrl}','_blank')">Open</button>
          <button class="action-btn" onclick="sendAction('mark_email_handled', { threadId: '${esc(email.id)}' })">✓ Done</button>
          <button class="action-btn" onclick="sendAction('snooze_email', { threadId: '${esc(email.id)}', hours: '2' })">⏰ Snooze</button>
        </div>
      ` : ''}
    </div>
  `;
}

function renderDoc(doc: DriveDoc) {
  return `
    <a class="doc-item" href="${doc.url}" target="_blank">
      <span class="doc-icon">${docIcon(doc.mimeType)}</span>
      <div>
        <div class="doc-title">${doc.title}</div>
        ${doc.relevanceReason ? `<div class="doc-relevance">↳ ${doc.relevanceReason}</div>` : ''}
        <div class="doc-meta">${doc.modifiedBy} · ${fmtRelative(doc.modifiedTime)}</div>
      </div>
    </a>
  `;
}
