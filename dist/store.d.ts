/**
 * In-memory notification store with file-based persistence.
 * Stores Slack message events and provides query/filter capabilities.
 */
import { SlackNotification, NotificationStats } from "./types.js";
export declare class NotificationStore {
    private notifications;
    private persistPath;
    constructor(persistPath?: string);
    /** Add a new notification */
    add(notification: SlackNotification): void;
    /** Get notifications with optional filters */
    query(options: {
        channel?: string;
        unreadOnly?: boolean;
        limit?: number;
        offset?: number;
        since?: string;
    }): {
        notifications: SlackNotification[];
        total: number;
        hasMore: boolean;
    };
    /** Mark specific notifications as read */
    markRead(ids: string[]): number;
    /** Mark all notifications as read, optionally filtered by channel */
    markAllRead(channel?: string): number;
    /** Get stats grouped by channel */
    getStats(): NotificationStats[];
    /** Get total unread count */
    getUnreadCount(): number;
    /** Clear all notifications */
    clear(): void;
    private persist;
}
//# sourceMappingURL=store.d.ts.map