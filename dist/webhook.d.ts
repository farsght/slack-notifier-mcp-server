/**
 * Slack Socket Mode client for receiving events without a public URL.
 * Connects to Slack via WebSocket and listens for message events.
 */
import { NotificationStore } from "./store.js";
/**
 * Start the Socket Mode client to receive Slack events in real time.
 */
export declare function startSocketModeClient(store: NotificationStore, appToken: string): void;
//# sourceMappingURL=webhook.d.ts.map