/**
 * Type definitions for Slack webhook events and notification storage.
 */
/** A stored notification from a Slack message event */
export interface SlackNotification {
    id: string;
    timestamp: string;
    channel: string;
    channelName?: string;
    user: string;
    userName?: string;
    text: string;
    threadTs?: string;
    eventType: string;
    read: boolean;
    receivedAt: string;
}
/** Slack Events API envelope */
export interface SlackEventEnvelope {
    token?: string;
    team_id?: string;
    api_app_id?: string;
    event?: SlackEvent;
    type: string;
    event_id?: string;
    event_time?: number;
    challenge?: string;
}
/** A Slack event payload (message events) */
export interface SlackEvent {
    type: string;
    subtype?: string;
    channel?: string;
    user?: string;
    text?: string;
    ts?: string;
    thread_ts?: string;
    channel_type?: string;
    bot_id?: string;
}
/** Stats about notifications by channel */
export interface NotificationStats {
    channel: string;
    channelName?: string;
    total: number;
    unread: number;
}
//# sourceMappingURL=types.d.ts.map