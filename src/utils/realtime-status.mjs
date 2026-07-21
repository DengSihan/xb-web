export const projectRealtimeStatus = (status, now = Date.now()) => {
    // 返回副本，避免每秒递增污染 Socket.IO/API 保存的“最后校准点”。
    const result = { ...status };

    // 只有在线且确实 playing 才推算；暂停、休息、离线时必须停在最后上报位置。
    if (
        result.online
        && result.playback_state === 'playing'
        && result.position_seconds !== null
        && result.position_seconds !== undefined
        && Number.isFinite(Number(result.position_seconds))
        && result.reported_at
    ) {
        const elapsed = Math.max(0, (now - Date.parse(result.reported_at)) / 1000);
        const position = Number(result.position_seconds) + elapsed;
        // 浏览器和音频元数据可能有轻微误差，展示进度永远不超过总时长。
        result.position_seconds = Number.isFinite(Number(result.duration_seconds))
            ? Math.min(position, Number(result.duration_seconds))
            : position;
    }

    return result;
};
