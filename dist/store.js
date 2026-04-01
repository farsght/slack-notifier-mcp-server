/**
 * In-memory notification store with file-based persistence.
 * Stores Slack message events and provides query/filter capabilities.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const MAX_NOTIFICATIONS = 1000;
export class NotificationStore {
    notifications = [];
    persistPath;
    constructor(persistPath) {
        this.persistPath = persistPath;
        if (persistPath && existsSync(persistPath)) {
            try {
                const data = readFileSync(persistPath, "utf-8");
                this.notifications = JSON.parse(data);
                console.error(`[store] Loaded ${this.notifications.length} notifications from disk`);
            }
            catch {
                console.error("[store] Could not load persisted notifications, starting fresh");
                this.notifications = [];
            }
        }
    }
    /** Add a new notification */
    add(notification) {
        this.notifications.unshift(notification);
        // Trim to max size
        if (this.notifications.length > MAX_NOTIFICATIONS) {
            this.notifications = this.notifications.slice(0, MAX_NOTIFICATIONS);
        }
        this.persist();
    }
    /** Get notifications with optional filters */
    query(options) {
        let filtered = [...this.notifications];
        if (options.channel) {
            filtered = filtered.filter((n) => n.channel === options.channel || n.channelName === options.channel);
        }
        if (options.unreadOnly) {
            filtered = filtered.filter((n) => !n.read);
        }
        if (options.since) {
            const sinceDate = new Date(options.since);
            filtered = filtered.filter((n) => new Date(n.receivedAt) >= sinceDate);
        }
        const total = filtered.length;
        const offset = options.offset ?? 0;
        const limit = options.limit ?? 50;
        const page = filtered.slice(offset, offset + limit);
        return {
            notifications: page,
            total,
            hasMore: total > offset + limit,
        };
    }
    /** Mark specific notifications as read */
    markRead(ids) {
        let count = 0;
        const idSet = new Set(ids);
        for (const n of this.notifications) {
            if (idSet.has(n.id) && !n.read) {
                n.read = true;
                count++;
            }
        }
        if (count > 0)
            this.persist();
        return count;
    }
    /** Mark all notifications as read, optionally filtered by channel */
    markAllRead(channel) {
        let count = 0;
        for (const n of this.notifications) {
            if (!n.read && (!channel || n.channel === channel || n.channelName === channel)) {
                n.read = true;
                count++;
            }
        }
        if (count > 0)
            this.persist();
        return count;
    }
    /** Get stats grouped by channel */
    getStats() {
        const statsMap = new Map();
        for (const n of this.notifications) {
            const key = n.channel;
            const existing = statsMap.get(key);
            if (existing) {
                existing.total++;
                if (!n.read)
                    existing.unread++;
            }
            else {
                statsMap.set(key, {
                    channel: n.channel,
                    channelName: n.channelName,
                    total: 1,
                    unread: n.read ? 0 : 1,
                });
            }
        }
        return Array.from(statsMap.values()).sort((a, b) => b.unread - a.unread);
    }
    /** Get total unread count */
    getUnreadCount() {
        return this.notifications.filter((n) => !n.read).length;
    }
    /** Clear all notifications */
    clear() {
        this.notifications = [];
        this.persist();
    }
    persist() {
        if (this.persistPath) {
            try {
                writeFileSync(this.persistPath, JSON.stringify(this.notifications, null, 2));
            }
            catch (err) {
                console.error("[store] Failed to persist notifications:", err);
            }
        }
    }
}
//# sourceMappingURL=store.js.map