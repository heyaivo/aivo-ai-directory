/**
 * Client-side event tracking. Analytics are added in a later stage;
 * until then this is intentionally a no-op so no data is collected.
 */
export type TrackEvent = 'pageview' | 'outbound' | 'gate_shown' | 'follow_click' | 'unlock' | 'share' | 'copy';

export function track(_event: TrackEvent, _data?: Record<string, string | number>): void {}
