/**
 * DayPlannerUI
 *
 * Generates the complete MCP App UI payload.
 *
 * MCP Apps work by returning a special content block from a tool call:
 *   { type: "mcp_app", html: "...", updateModelContext: {...} }
 *
 * The `html` field contains a self-contained React app (inline script).
 * Claude renders this inside an iframe-like sandbox in the conversation.
 *
 * The `updateModelContext` field injects structured data back into the
 * model's context window so it can reason about what the user sees and
 * make follow-up tool calls (e.g., to Gmail or Drive MCPs).
 */

import type { DayPlannerData, UIAction } from '../types.js';

export function buildMCPAppPayload(data: DayPlannerData): {
  type: string;
  html: string;
  updateModelContext: Record<string, unknown>;
} {
  const html = buildHTML(data);

  // What we surface back to the model so it can reason about the day
  const updateModelContext = {
    dayPlannerLoaded: true,
    date: data.date,
    meetingCount: data.events.filter(e => !e.isAllDay && e.attendeeEmails.length > 0).length,
    unreadImportantEmails: data.emails.filter(e => e.unread && e.important).length,
    pendingActions: data.emails
      .filter(e => e.unread && e.important)
      .map(e => ({ threadId: e.id, subject: e.subject, from: e.from })),
    upcomingMeetings: data.events
      .filter(e => !e.isAllDay)
      .map(e => ({
        id: e.id,
        title: e.title,
        startTime: e.startTime,
        attendeeCount: e.attendeeEmails.length,
        hasRelatedEmails: (data.eventEmailMap[e.id] ?? []).length > 0,
        hasRelatedDocs: (data.eventDocMap[e.id] ?? []).length > 0,
      })),
  };

  return { type: 'mcp_app', html, updateModelContext };
}

function buildHTML(data: DayPlannerData): string {
  // Embed data as JSON so the React app can hydrate from it
  const dataJson = JSON.stringify(data);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Day Planner</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:          #0d0f14;
    --surface:     #161920;
    --surface2:    #1e2230;
    --border:      #2a2f3d;
    --accent:      #4f8ef7;
    --accent-glow: rgba(79, 142, 247, 0.15);
    --warn:        #f59e0b;
    --danger:      #ef4444;
    --success:     #22c55e;
    --text:        #e2e6f0;
    --text-dim:    #8892a4;
    --text-faint:  #4a5568;
    --radius:      10px;
    --font:        'DM Sans', system-ui, sans-serif;
    --mono:        'DM Mono', monospace;
  }

  html, body { height: 100%; background: var(--bg); color: var(--text); font-family: var(--font); font-size: 14px; line-height: 1.5; }

  #root { display: flex; flex-direction: column; height: 100%; }

  /* ── Header ── */
  .header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 14px 20px; border-bottom: 1px solid var(--border);
    background: var(--surface); flex-shrink: 0;
  }
  .header-left { display: flex; align-items: center; gap: 12px; }
  .header-logo { width: 28px; height: 28px; background: var(--accent); border-radius: 6px;
    display: flex; align-items: center; justify-content: center; font-size: 14px; }
  .header-title { font-size: 15px; font-weight: 600; letter-spacing: -0.3px; }
  .header-date { font-size: 12px; color: var(--text-dim); font-family: var(--mono); }
  .live-badge { display: flex; align-items: center; gap: 5px; font-size: 11px;
    color: var(--success); font-family: var(--mono); }
  .live-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--success);
    animation: pulse 2s infinite; }
  @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }

  /* ── Layout ── */
  .main { display: grid; grid-template-columns: 1fr 340px; gap: 0; flex: 1; overflow: hidden; }
  .col-left { overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .col-right { border-left: 1px solid var(--border); overflow-y: auto; padding: 16px;
    display: flex; flex-direction: column; gap: 12px; }

  /* ── Section Labels ── */
  .section-label {
    font-size: 10px; font-weight: 600; letter-spacing: 1.5px; text-transform: uppercase;
    color: var(--text-faint); margin-bottom: 4px;
  }

  /* ── Event Cards ── */
  .event-card {
    background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
    padding: 12px 14px; cursor: pointer; transition: border-color 0.15s, background 0.15s;
    position: relative; overflow: hidden;
  }
  .event-card:hover { border-color: var(--accent); background: var(--surface2); }
  .event-card.expanded { border-color: var(--accent); background: var(--surface2); }
  .event-card::before {
    content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
    background: var(--accent); opacity: 0; transition: opacity 0.15s;
  }
  .event-card.has-action::before { background: var(--warn); opacity: 1; }
  .event-card.expanded::before { opacity: 1; }

  .event-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
  .event-title { font-weight: 500; font-size: 13px; line-height: 1.3; }
  .event-time { font-size: 11px; color: var(--accent); font-family: var(--mono);
    white-space: nowrap; flex-shrink: 0; }
  .event-meta { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
  .badge {
    display: inline-flex; align-items: center; gap: 3px; padding: 2px 7px;
    border-radius: 20px; font-size: 10px; font-weight: 500; background: var(--surface2);
    color: var(--text-dim); border: 1px solid var(--border);
  }
  .badge.warn { background: rgba(245,158,11,0.1); color: var(--warn); border-color: rgba(245,158,11,0.3); }
  .badge.info { background: var(--accent-glow); color: var(--accent); border-color: rgba(79,142,247,0.3); }

  .event-expand {
    margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border);
    display: flex; flex-direction: column; gap: 8px;
    animation: fadeIn 0.15s ease;
  }
  @keyframes fadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }

  .expand-section-title { font-size: 10px; color: var(--text-faint); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }

  .related-item {
    display: flex; align-items: flex-start; gap: 8px; padding: 6px 8px;
    background: var(--bg); border-radius: 6px; border: 1px solid var(--border);
    text-decoration: none; color: inherit;
  }
  .related-item:hover { border-color: var(--accent); }
  .related-icon { font-size: 13px; flex-shrink: 0; margin-top: 1px; }
  .related-title { font-size: 12px; font-weight: 500; line-height: 1.3; }
  .related-meta { font-size: 10px; color: var(--text-dim); margin-top: 1px; }

  .prep-btn {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    padding: 7px 12px; background: var(--accent); color: #fff; border: none;
    border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;
    font-family: var(--font); transition: opacity 0.15s; letter-spacing: 0.2px;
  }
  .prep-btn:hover { opacity: 0.85; }

  /* ── Timeline ── */
  .now-line {
    display: flex; align-items: center; gap: 8px; padding: 6px 14px;
    background: rgba(79,142,247,0.08); border: 1px solid rgba(79,142,247,0.25);
    border-radius: var(--radius); font-size: 11px; color: var(--accent); font-family: var(--mono);
  }

  /* ── Email Panel ── */
  .email-item {
    display: flex; flex-direction: column; gap: 4px; padding: 10px 12px;
    background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
    transition: border-color 0.15s;
  }
  .email-item.unread { border-left: 3px solid var(--accent); }
  .email-item.important.unread { border-left: 3px solid var(--warn); }
  .email-item:hover { border-color: var(--accent); }
  .email-handled { opacity: 0.4; }

  .email-header { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .email-from { font-size: 11px; font-weight: 600; color: var(--text-dim); }
  .email-time { font-size: 10px; color: var(--text-faint); font-family: var(--mono); }
  .email-subject { font-size: 12px; font-weight: 500; line-height: 1.3; }
  .email-snippet { font-size: 11px; color: var(--text-dim); line-height: 1.4;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .email-actions { display: flex; gap: 6px; margin-top: 4px; }
  .action-btn {
    padding: 3px 8px; border-radius: 4px; font-size: 10px; font-weight: 500;
    cursor: pointer; border: 1px solid var(--border); background: var(--surface2);
    color: var(--text-dim); font-family: var(--font); transition: all 0.15s;
  }
  .action-btn:hover { border-color: var(--accent); color: var(--accent); }
  .action-btn.primary { background: var(--accent-glow); border-color: rgba(79,142,247,0.4); color: var(--accent); }

  /* ── Doc Panel ── */
  .doc-item {
    display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px;
    background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
    text-decoration: none; color: inherit; transition: border-color 0.15s;
  }
  .doc-item:hover { border-color: var(--accent); }
  .doc-icon { font-size: 16px; flex-shrink: 0; }
  .doc-title { font-size: 12px; font-weight: 500; line-height: 1.3; }
  .doc-relevance { font-size: 10px; color: var(--accent); margin-top: 2px; }
  .doc-meta { font-size: 10px; color: var(--text-faint); margin-top: 1px; }

  /* ── Scrollbar ── */
  ::-webkit-scrollbar { width: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
</style>
</head>
<body>
<div id="root"></div>

<script>
// ── Embedded Data ──────────────────────────────────────────────────────────
const DATA = ${dataJson};

// ── Helpers ───────────────────────────────────────────────────────────────
function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
function fmtRelative(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return Math.floor(diff / 60000) + 'm ago';
  if (h < 24) return h + 'h ago';
  return Math.floor(h / 24) + 'd ago';
}
function docIcon(mime) {
  if (mime.includes('document')) return '📄';
  if (mime.includes('spreadsheet')) return '📊';
  if (mime.includes('presentation')) return '📑';
  return '📁';
}

// ── Tiny reactive state ────────────────────────────────────────────────────
let state = {
  expandedEvent: null,
  handledEmails: new Set(),
  data: DATA,
};

function setState(update) {
  state = { ...state, ...update };
  render();
}

// ── MCP App → Model communication ─────────────────────────────────────────
// When a user takes an action, we notify the parent MCP host
// which injects the action into the model's context window.
function sendAction(action) {
  if (window.mcpApp?.updateModelContext) {
    window.mcpApp.updateModelContext({
      userAction: action,
      timestamp: new Date().toISOString(),
    });
  }
  // Also handle locally for immediate feedback
  if (action.type === 'mark_email_handled') {
    const next = new Set(state.handledEmails);
    next.add(action.payload.threadId);
    setState({ handledEmails: next });
  }
  if (action.type === 'expand_event') {
    setState({
      expandedEvent: state.expandedEvent === action.payload.eventId
        ? null : action.payload.eventId
    });
  }
}

// ── Current time indicator ─────────────────────────────────────────────────
function getNowLabel() {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
}

// ── Render ─────────────────────────────────────────────────────────────────
function render() {
  const root = document.getElementById('root');
  const { data, expandedEvent, handledEmails } = state;

  const meetingEvents = data.events.filter(e => !e.isAllDay);
  const importantUnread = data.emails.filter(e => e.important && e.unread && !handledEmails.has(e.id));
  const otherEmails = data.emails.filter(e => !(e.important && e.unread) || handledEmails.has(e.id));

  root.innerHTML = \`
    <div class="header">
      <div class="header-left">
        <div class="header-logo">📅</div>
        <div>
          <div class="header-title">Day Planner</div>
          <div class="header-date">\${data.date}</div>
        </div>
      </div>
      <div class="live-badge">
        <div class="live-dot"></div>
        LIVE · \${getNowLabel()}
      </div>
    </div>

    <div class="main">
      <!-- Left: Schedule -->
      <div class="col-left">
        <div class="section-label">Today's Schedule</div>

        <div class="now-line">
          ▶ Now: \${getNowLabel()}
        </div>

        \${meetingEvents.map(event => {
          const relatedEmails = data.eventEmailMap[event.id] || [];
          const relatedDocs   = data.eventDocMap[event.id]   || [];
          const isExpanded    = expandedEvent === event.id;
          const hasAction     = relatedEmails.some(e => e.unread && e.important);

          return \`<div
            class="event-card\${isExpanded ? ' expanded' : ''}\${hasAction ? ' has-action' : ''}"
            onclick="sendAction({ type: 'expand_event', payload: { eventId: '\${event.id}' } })"
          >
            <div class="event-header">
              <div class="event-title">\${event.title}</div>
              <div class="event-time">\${fmtTime(event.startTime)} – \${fmtTime(event.endTime)}</div>
            </div>

            <div class="event-meta">
              \${event.attendeeEmails.length > 0
                ? \`<span class="badge info">👥 \${event.attendeeNames.slice(0,2).join(', ')}\${event.attendeeNames.length > 2 ? ' +' + (event.attendeeNames.length - 2) : ''}</span>\`
                : ''}
              \${relatedEmails.length > 0
                ? \`<span class="badge \${hasAction ? 'warn' : ''}">✉ \${relatedEmails.length} email\${relatedEmails.length > 1 ? 's' : ''}</span>\`
                : ''}
              \${relatedDocs.length > 0
                ? \`<span class="badge info">📄 \${relatedDocs.length} doc\${relatedDocs.length > 1 ? 's' : ''}</span>\`
                : ''}
              \${event.meetingLink
                ? \`<span class="badge info">🔗 Link</span>\`
                : ''}
              \${event.location && !event.meetingLink
                ? \`<span class="badge">\${event.location}</span>\`
                : ''}
            </div>

            \${isExpanded ? \`
              <div class="event-expand" onclick="event.stopPropagation()">
                \${event.description ? \`<div style="font-size:12px;color:var(--text-dim);line-height:1.5;">\${event.description}</div>\` : ''}

                \${relatedEmails.length > 0 ? \`
                  <div>
                    <div class="expand-section-title">Related Emails</div>
                    \${relatedEmails.map(em => \`
                      <a class="related-item" href="\${em.threadUrl}" target="_blank">
                        <span class="related-icon">✉️</span>
                        <div>
                          <div class="related-title">\${em.subject}</div>
                          <div class="related-meta">\${em.from} · \${fmtRelative(em.date)}</div>
                        </div>
                      </a>
                    \`).join('')}
                  </div>
                \` : ''}

                \${relatedDocs.length > 0 ? \`
                  <div>
                    <div class="expand-section-title">Related Docs</div>
                    \${relatedDocs.map(doc => \`
                      <a class="related-item" href="\${doc.url}" target="_blank">
                        <span class="related-icon">\${docIcon(doc.mimeType)}</span>
                        <div>
                          <div class="related-title">\${doc.title}</div>
                          <div class="related-meta">\${doc.modifiedBy} · \${fmtRelative(doc.modifiedTime)}</div>
                        </div>
                      </a>
                    \`).join('')}
                  </div>
                \` : ''}

                \${event.attendeeEmails.length > 0 ? \`
                  <button class="prep-btn" onclick="sendAction({ type: 'start_meeting_prep', payload: { eventId: '\${event.id}', title: '\${event.title.replace(/'/g,"\\\\'")}' } })">
                    ⚡ Start Meeting Prep
                  </button>
                \` : ''}
              </div>
            \` : ''}
          </div>\`;
        }).join('')}
      </div>

      <!-- Right: Email + Docs -->
      <div class="col-right">
        \${importantUnread.length > 0 ? \`
          <div class="section-label">🔥 Needs Attention (\${importantUnread.length})</div>
          \${importantUnread.map(email => \`
            <div class="email-item unread important">
              <div class="email-header">
                <span class="email-from">\${email.from}</span>
                <span class="email-time">\${fmtRelative(email.date)}</span>
              </div>
              <div class="email-subject">\${email.subject}</div>
              <div class="email-snippet">\${email.snippet}</div>
              <div class="email-actions">
                <button class="action-btn primary" onclick="window.open('\${email.threadUrl}','_blank')">Open</button>
                <button class="action-btn" onclick="sendAction({ type: 'mark_email_handled', payload: { threadId: '\${email.id}' } })">✓ Done</button>
                <button class="action-btn" onclick="sendAction({ type: 'snooze_email', payload: { threadId: '\${email.id}', hours: '2' } })">⏰ Snooze</button>
              </div>
            </div>
          \`).join('')}
        \` : \`<div style="font-size:12px;color:var(--success);padding:8px 0;">✓ Inbox clear</div>\`}

        <div class="section-label" style="margin-top:8px;">Other Emails</div>
        \${otherEmails.map(email => \`
          <div class="email-item\${email.unread && !handledEmails.has(email.id) ? ' unread' : ''}\${handledEmails.has(email.id) ? ' email-handled' : ''}">
            <div class="email-header">
              <span class="email-from">\${email.from}</span>
              <span class="email-time">\${fmtRelative(email.date)}</span>
            </div>
            <div class="email-subject">\${email.subject}</div>
            <div class="email-snippet">\${email.snippet}</div>
          </div>
        \`).join('')}

        <div class="section-label" style="margin-top:8px;">Recent Docs</div>
        \${data.recentDocs.map(doc => \`
          <a class="doc-item" href="\${doc.url}" target="_blank">
            <span class="doc-icon">\${docIcon(doc.mimeType)}</span>
            <div>
              <div class="doc-title">\${doc.title}</div>
              \${doc.relevanceReason ? \`<div class="doc-relevance">↳ \${doc.relevanceReason}</div>\` : ''}
              <div class="doc-meta">\${doc.modifiedBy} · \${fmtRelative(doc.modifiedTime)}</div>
            </div>
          </a>
        \`).join('')}
      </div>
    </div>
  \`;
}

// ── Live clock ─────────────────────────────────────────────────────────────
setInterval(render, 1000);

// ── Boot ──────────────────────────────────────────────────────────────────
render();
</script>
</body>
</html>`;
}
