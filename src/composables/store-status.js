// 状态枚举与门店端、Node 服务保持一致；这里仅负责中文展示，不参与状态判定。
const stateLabels = {
    playing: '播放中',
    paused: '已暂停',
    resting: '休息中',
    waiting: '等待音频',
    autoplay_blocked: '等待允许播放',
};

const categoryLabels = {
    1: '背景音乐',
    2: '固定播音',
    3: '促销音频',
};

const formatSeconds = seconds => {
    // null 表示门店尚未获得媒体时长，必须显示占位而不是 00:00。
    if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return '--:--';
    const value = Math.max(0, Math.floor(Number(seconds)));
    const minutes = Math.floor(value / 60).toString().padStart(2, '0');
    const remainder = (value % 60).toString().padStart(2, '0');
    return `${minutes}:${remainder}`;
};

export const useStoreStatus = () => {
    const onlineLabel = status => {
        // available=false/online=null 代表 Redis 不可用，不能误导用户为“离线”。
        if (!status.available || status.online === null) return '状态未知';
        return status.online ? '在线' : '离线';
    };

    const onlineClass = status => {
        if (!status.available || status.online === null) return 'text-amber-700';
        return status.online ? 'text-green-700' : 'text-slate-400';
    };

    const stateLabel = status => {
        const label = stateLabels[status.playback_state] || '暂无状态';
        // 离线仍保留最后快照，但文案必须明确它不是正在发生的播放。
        return !status.online && status.playback_state ? `最后：${label}` : label;
    };

    const categoryLabel = category => categoryLabels[category] || '未知类型';

    const progressLabel = status => (
        `${formatSeconds(status.position_seconds)} / ${formatSeconds(status.duration_seconds)}`
    );

    return {
        onlineLabel,
        onlineClass,
        stateLabel,
        categoryLabel,
        formatSeconds,
        progressLabel,
    };
};
