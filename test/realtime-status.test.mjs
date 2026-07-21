import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRealtimeStatus } from '../src/utils/realtime-status.mjs';

const reportedAt = '2026-07-21T12:00:00.000Z';
const fiveSecondsLater = Date.parse(reportedAt) + 5000;

test('advances playing progress and caps it at duration', () => {
    const projected = projectRealtimeStatus({
        online: true,
        playback_state: 'playing',
        position_seconds: 58,
        duration_seconds: 60,
        reported_at: reportedAt,
    }, fiveSecondsLater);
    assert.equal(projected.position_seconds, 60);
});

test('does not advance paused or offline progress', () => {
    for (const status of [
        { online: true, playback_state: 'paused' },
        { online: false, playback_state: 'playing' },
    ]) {
        const projected = projectRealtimeStatus({
            ...status,
            position_seconds: 10,
            duration_seconds: 60,
            reported_at: reportedAt,
        }, fiveSecondsLater);
        assert.equal(projected.position_seconds, 10);
    }
});
