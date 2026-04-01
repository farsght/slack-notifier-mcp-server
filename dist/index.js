#!/usr/bin/env node
/**
 * Slack Notifier MCP Server
 *
 * An MCP server that connects to Slack via Socket Mode (WebSocket) and surfaces
 * real-time message notifications through MCP tools. No public URL needed.
 *
 * Environment variables:
 *   SLACK_APP_TOKEN  - Slack app-level token (xapp-...) for Socket Mode
 *   PERSIST_PATH     - Path to persist notifications to disk (optional)
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { NotificationStore } from "./store.js";
import { startSocketModeClient } from "./webhook.js";
// ─── Configuration ───────────────────────────────────────────────────────────
const APP_TOKEN = process.env.SLACK_APP_TOKEN;
const PERSIST_PATH = process.env.PERSIST_PATH;
// ─── Notification store ──────────────────────────────────────────────────────
const store = new NotificationStore(PERSIST_PATH);
// ─── MCP Server ──────────────────────────────────────────────────────────────
const server = new McpServer({
    name: "slack-notifier-mcp-server",
    version: "1.0.0",
});
// ─── Tool: Get notifications ─────────────────────────────────────────────────
const GetNotificationsSchema = z
    .object({
    channel: z
        .string()
        .optional()
        .describe("Filter by channel ID or name"),
    unread_only: z
        .boolean()
        .default(true)
        .describe("Only return unread notifications (default: true)"),
    limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(25)
        .describe("Maximum notifications to return (default: 25)"),
    offset: z
        .number()
        .int()
        .min(0)
        .default(0)
        .describe("Number of notifications to skip for pagination"),
    since: z
        .string()
        .optional()
        .describe("Only return notifications received after this ISO 8601 timestamp"),
})
    .strict();
server.registerTool("slack_get_notifications", {
    title: "Get Slack Notifications",
    description: `Retrieve Slack message notifications received via webhook.

Returns messages captured by the webhook listener, with filtering options for
channel, read status, and time range. Messages are returned newest-first.

Args:
  - channel (string, optional): Filter by Slack channel ID or name
  - unread_only (boolean): Only return unread messages (default: true)
  - limit (number): Max results 1-100 (default: 25)
  - offset (number): Pagination offset (default: 0)
  - since (string, optional): ISO 8601 timestamp to filter messages after

Returns:
  JSON with notifications array, total count, and pagination info.`,
    inputSchema: GetNotificationsSchema,
    annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
    },
}, async (params) => {
    const result = store.query({
        channel: params.channel,
        unreadOnly: params.unread_only,
        limit: params.limit,
        offset: params.offset,
        since: params.since,
    });
    const output = {
        total: result.total,
        count: result.notifications.length,
        offset: params.offset,
        has_more: result.hasMore,
        notifications: result.notifications.map((n) => ({
            id: n.id,
            channel: n.channel,
            channel_name: n.channelName,
            user: n.user,
            user_name: n.userName,
            text: n.text,
            thread_ts: n.threadTs,
            event_type: n.eventType,
            read: n.read,
            received_at: n.receivedAt,
        })),
    };
    return {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
    };
});
// ─── Tool: Mark notifications as read ────────────────────────────────────────
const MarkReadSchema = z
    .object({
    ids: z
        .array(z.string())
        .optional()
        .describe("Specific notification IDs to mark as read"),
    all: z
        .boolean()
        .default(false)
        .describe("Mark ALL notifications as read (default: false)"),
    channel: z
        .string()
        .optional()
        .describe("When used with 'all', only mark messages in this channel as read"),
})
    .strict();
server.registerTool("slack_mark_notifications_read", {
    title: "Mark Slack Notifications Read",
    description: `Mark one or more Slack notifications as read.

You can mark specific notifications by ID, or mark all as read (optionally
filtered to a specific channel).

Args:
  - ids (string[], optional): Specific notification IDs to mark as read
  - all (boolean): Mark all notifications as read (default: false)
  - channel (string, optional): When 'all' is true, limit to this channel

Returns:
  Number of notifications marked as read.`,
    inputSchema: MarkReadSchema,
    annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
    },
}, async (params) => {
    let markedCount = 0;
    if (params.all) {
        markedCount = store.markAllRead(params.channel);
    }
    else if (params.ids && params.ids.length > 0) {
        markedCount = store.markRead(params.ids);
    }
    else {
        return {
            content: [
                {
                    type: "text",
                    text: "Error: Provide either 'ids' to mark specific notifications, or set 'all' to true.",
                },
            ],
        };
    }
    return {
        content: [
            {
                type: "text",
                text: JSON.stringify({ marked_read: markedCount }, null, 2),
            },
        ],
    };
});
// ─── Tool: Get notification stats ────────────────────────────────────────────
server.registerTool("slack_notification_stats", {
    title: "Slack Notification Stats",
    description: `Get a summary of notification counts grouped by channel.

Returns the total and unread message count for each channel, sorted by
most unread first. Useful for a quick overview of where activity is happening.

Returns:
  JSON with per-channel stats and overall unread count.`,
    inputSchema: {},
    annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
    },
}, async () => {
    const stats = store.getStats();
    const totalUnread = store.getUnreadCount();
    const output = {
        total_unread: totalUnread,
        channels: stats,
    };
    return {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
    };
});
// ─── Tool: Clear notifications ───────────────────────────────────────────────
const ClearSchema = z
    .object({
    confirm: z
        .boolean()
        .describe("Must be set to true to confirm clearing all notifications"),
})
    .strict();
server.registerTool("slack_clear_notifications", {
    title: "Clear All Slack Notifications",
    description: `Permanently delete all stored notifications.

This is a destructive action — all notification history will be removed.
You must set 'confirm' to true to proceed.

Args:
  - confirm (boolean): Must be true to confirm the action.`,
    inputSchema: ClearSchema,
    annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
    },
}, async (params) => {
    if (!params.confirm) {
        return {
            content: [
                {
                    type: "text",
                    text: "Error: Set 'confirm' to true to clear all notifications.",
                },
            ],
        };
    }
    store.clear();
    return {
        content: [{ type: "text", text: "All notifications cleared." }],
    };
});
// ─── Start everything ────────────────────────────────────────────────────────
async function main() {
    if (!APP_TOKEN) {
        console.error("ERROR: SLACK_APP_TOKEN environment variable is required.");
        console.error("Generate one at: https://api.slack.com/apps → your app → Basic Information → App-Level Tokens");
        console.error("It must have the 'connections:write' scope.");
        process.exit(1);
    }
    // Start the Socket Mode client for receiving Slack events
    startSocketModeClient(store, APP_TOKEN);
    // Start the MCP server over stdio
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("[mcp] Slack Notifier MCP server running via stdio");
}
main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map