import { computed, ref, shallowRef } from 'vue';
import { io } from 'socket.io-client';
import axios from '~/plugins/axios.js';
import { projectRealtimeStatus } from '~/utils/realtime-status.mjs';

// 管理端与实时服务走当前站点同源代理，域名和 TLS 均由各环境 Nginx 决定。
const SOCKET_PATH = '/realtime/socket.io';
const SESSION_REFRESH_MS = 8 * 60 * 1000;
const RETRY_MS = 15 * 1000;
const CONTROL_TIMEOUT_MS = 7 * 1000;
const CONTROL_ACTIONS = new Set(['play', 'pause', 'next']);

// 这些状态是模块级单例：Dashboard、列表和详情可以共享同一个 Socket.IO 连接与状态缓存。
const connected = ref(false);
const started = ref(false);
const reconnectRevision = ref(0);
const statuses = shallowRef({});
const clock = ref(Date.now());

let socket = null;
let sessionTimer = null;
let retryTimer = null;
let clockTimer = null;
let generation = 0;

const statusTimestamp = status => Math.max(
    Date.parse(status?.last_seen_at || '') || 0,
    Date.parse(status?.reported_at || '') || 0,
);

const rememberStatus = (storeId, status) => {
    const key = String(storeId);
    const current = statuses.value[key];
    // API 回包和 Socket.IO 事件可能乱序，只接受较新的快照，避免页面短暂倒退。
    if (current && statusTimestamp(current) > statusTimestamp(status)) return;

    // shallowRef 不追踪对象内部写入，所以用新对象替换以触发所有列表/详情更新。
    statuses.value = {
        ...statuses.value,
        [key]: status,
    };
};

const emptyStatus = () => ({
    // 从未收到状态时按“已知离线”展示；API 的 available=false 会覆盖为“状态未知”。
    available: true,
    online: false,
    playback_state: null,
    audio: null,
    position_seconds: null,
    duration_seconds: null,
    reported_at: null,
    last_seen_at: null,
    client: null,
});

const clearRetry = () => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
};

const scheduleRetry = currentGeneration => {
    clearRetry();
    retryTimer = setTimeout(() => refreshSession(currentGeneration), RETRY_MS);
};

const refreshSession = async currentGeneration => {
    try {
        // 使用现有登录态换取短期 JWT；权限范围由服务端写入，前端不提交订阅门店 ID。
        const { data } = await axios.post('/realtime/session');
        // stop 后忽略仍在途的旧请求，防止退出登录页面又建立连接。
        if (currentGeneration !== generation) return;

        clearRetry();
        if (!socket) {
            socket = io(location.origin, {
                path: SOCKET_PATH,
                autoConnect: false,
                transports: ['websocket', 'polling'],
                auth: { token: data.token },
            });

            socket.on('connect', () => {
                clearRetry();
                connected.value = true;
                // 列表/详情监听该计数，在重连后静默拉一次 API，补齐断线期间错过的事件。
                reconnectRevision.value++;
            });
            socket.on('disconnect', () => {
                connected.value = false;
            });
            socket.on('connect_error', () => {
                connected.value = false;
                scheduleRetry(currentGeneration);
            });
            socket.on('store:status.updated', ({ store_id, status }) => {
                rememberStatus(store_id, status);
            });
        } else {
            // 刷新 JWT 需要重新握手；短暂断开期间页面仍保留最后快照。
            socket.auth = { token: data.token };
            socket.disconnect();
        }

        socket.connect();
    } catch {
        if (currentGeneration === generation) {
            // 若旧 Socket 仍连接，只是刷新 Token 的 HTTP 请求失败，不应误显示“实时连接已断开”。
            if (!socket?.connected) connected.value = false;
            scheduleRetry(currentGeneration);
        }
    }
};

export const useRealtime = () => {
    const start = () => {
        // Dashboard 可能因路由切换重复挂载，started 保证不会叠加连接和定时器。
        if (started.value) return;

        started.value = true;
        generation++;
        const currentGeneration = generation;
        refreshSession(currentGeneration);
        sessionTimer = setInterval(() => refreshSession(currentGeneration), SESSION_REFRESH_MS);
        // 不要求服务端每秒推送进度；本地时钟驱动 playing 状态平滑递增。
        clockTimer = setInterval(() => {
            clock.value = Date.now();
        }, 1000);
    };

    const stop = () => {
        // 退出管理端后清空租户状态，防止同浏览器切换账号时看到上一个租户的缓存。
        generation++;
        started.value = false;
        connected.value = false;
        clearRetry();
        if (sessionTimer) clearInterval(sessionTimer);
        if (clockTimer) clearInterval(clockTimer);
        sessionTimer = null;
        clockTimer = null;
        socket?.disconnect();
        socket = null;
        statuses.value = {};
    };

    const rememberStore = store => {
        // 首次页面渲染以 API 快照为基础，后续 Socket.IO 事件会按时间戳覆盖。
        if (!store?.id || !store.realtime_status) return;
        rememberStatus(store.id, store.realtime_status);
    };

    const rememberStores = stores => stores?.forEach(rememberStore);

    const statusFor = store => {
        const status = {
            ...emptyStatus(),
            ...(statuses.value[String(store?.id)] || store?.realtime_status || {}),
        };

        // 每次读取都基于服务端 reported_at 推算当前位置，但不会修改原始缓存快照。
        return projectRealtimeStatus(status, clock.value);
    };

    const controlStore = async (storeId, action) => {
        if (!socket?.connected) {
            throw new Error('实时连接已断开，无法发送远程指令。');
        }
        if (!Number.isInteger(Number(storeId)) || !CONTROL_ACTIONS.has(action)) {
            throw new Error('不支持的门店控制指令。');
        }

        let result;
        try {
            // 超时时间略长于服务端等待门店 ACK 的 5 秒，确保优先展示服务端的具体失败原因。
            result = await socket.timeout(CONTROL_TIMEOUT_MS).emitWithAck('store:control', {
                store_id: Number(storeId),
                action,
            });
        } catch {
            throw new Error('远程指令发送超时，请确认门店网络后重试。');
        }

        if (!result?.ok) {
            throw new Error(result?.message || '门店未能执行远程指令。');
        }

        return result;
    };

    return {
        connected,
        degraded: computed(() => started.value && !connected.value),
        reconnectRevision,
        start,
        stop,
        rememberStore,
        rememberStores,
        statusFor,
        controlStore,
    };
};
