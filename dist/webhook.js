/**
 * Slack Socket Mode client for receiving events without a public URL.
 * Connects to Slack via WebSocket and listens for message events.
 */
import { SocketModeClient } from "@slack/socket-mode";
/** Generate a unique ID for each notification */
function generateId() {
    return `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
/**
 * Start the Socket Mode client to receive Slack events in real time.
 */
export function startSocketModeClient(store, appToken) {
    const client = new SocketModeClient({ appToken });
    // Handle message events
    client.on("message", async ({ event, ack }) => {
        // Acknowledge the event immediately
        await ack();
        // Only process actual user messages (not bot messages, not subtypes like message_changed)
        if (event.type === "message" &&
            !event.subtype &&
            !event.bot_id &&
            event.text &&
            event.channel) {
            const notification = {
                id: generateId(),
                timestamp: event.ts ?? new Date().toISOString(),
                channel: event.channel,
                user: event.user ?? "unknown",
                text: event.text,
                threadTs: event.thread_ts,
                eventType: event.channel_type ?? "unknown",
                read: false,
                receivedAt: new Date().toISOString(),
            };
            store.add(notification);
            console.error(`[socket-mode] New message in ${event.channel} from ${event.user}: ${event.text.slice(0, 80)}`);
        }
    });
    // Connection lifecycle logging
    client.on("connected", () => {
        console.error("[socket-mode] Connected to Slack via Socket Mode");
    });
    client.on("connecting", () => {
        console.error("[socket-mode] Connecting to Slack...");
    });
    client.on("reconnecting", () => {
        console.error("[socket-mode] Reconnecting to Slack...");
    });
    client.on("disconnected", () => {
        console.error("[socket-mode] Disconnected from Slack");
    });
    // Start the WebSocket connection
    client.start().then(() => {
        console.error("[socket-mode] Socket Mode client started successfully");
    }).catch((err) => {
        console.error("[socket-mode] Failed to start Socket Mode client:", err);
        process.exit(1);
    });
}
//# sourceMappingURL=webhook.js.map