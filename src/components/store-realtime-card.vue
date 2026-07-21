<template>
    <section class="my-4 rounded border border-slate-200 bg-slate-50 p-4">
        <header class="flex items-center justify-between mb-4">
            <h2 class="font-bold text-lg">实时播放状态</h2>
            <span :class="onlineClass(status)">
                <i
                    class="mdi mr-2"
                    :class="status.online ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank'"/>
                {{ onlineLabel(status) }}
            </span>
        </header>

        <p
            v-if="!status.available"
            class="mb-4 rounded bg-amber-100 p-3 text-amber-800">
            实时状态服务暂时不可用，当前展示的信息可能不完整。
        </p>
        <p
            v-else-if="!status.online && status.playback_state"
            class="mb-4 rounded bg-slate-200 p-3 text-slate-600">
            门店当前离线，以下为最后一次上报的播放状态。
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <p><span class="text-slate-500 mr-2">播放状态</span>{{ stateLabel(status) }}</p>
            <p><span class="text-slate-500 mr-2">当前音频</span>{{ status.audio?.name || '暂无' }}</p>
            <p><span class="text-slate-500 mr-2">音频类型</span>{{ status.audio ? categoryLabel(status.audio.category) : '暂无' }}</p>
            <p><span class="text-slate-500 mr-2">音频 ID</span><span class="font-mono">{{ status.audio?.id || '暂无' }}</span></p>
            <p><span class="text-slate-500 mr-2">播放进度</span><span class="font-mono">{{ progressLabel(status) }}</span></p>
            <p><span class="text-slate-500 mr-2">客户端</span>{{ status.client ? `${status.client.name} (${status.client.platform})` : '暂无' }}</p>
            <p><span class="text-slate-500 mr-2">最后上报</span>{{ formatTimestamp(status.reported_at) || '暂无' }}</p>
            <p><span class="text-slate-500 mr-2">最后在线</span>{{ formatTimestamp(status.last_seen_at) || '暂无' }}</p>
        </div>

        <div class="mt-4 h-2 rounded bg-slate-200 overflow-hidden">
            <div
                class="h-full bg-teal-600 transition-[width] duration-1000"
                :style="{ width: `${progressPercent}%` }"/>
        </div>

        <footer class="mt-5 border-t border-slate-200 pt-4">
            <div class="flex flex-wrap items-center gap-3">
                <strong class="mr-2 text-sm">远程控制</strong>
                <button
                    type="button"
                    class="rounded bg-teal-600 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                    :disabled="!canControl || controlling || status.playback_state === 'playing'"
                    @click="sendControl('play')">
                    <i class="mdi mdi-play mr-1"/>
                    {{ controlling === 'play' ? '发送中…' : '播放' }}
                </button>
                <button
                    type="button"
                    class="rounded bg-amber-600 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                    :disabled="!canControl || controlling || status.playback_state !== 'playing'"
                    @click="sendControl('pause')">
                    <i class="mdi mdi-pause mr-1"/>
                    {{ controlling === 'pause' ? '发送中…' : '暂停' }}
                </button>
                <button
                    type="button"
                    class="rounded bg-slate-700 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                    :disabled="!canControl || controlling"
                    @click="sendControl('next')">
                    <i class="mdi mdi-skip-next mr-1"/>
                    {{ controlling === 'next' ? '发送中…' : '下一曲' }}
                </button>
            </div>
            <p
                v-if="controlHint"
                class="mt-3 text-xs text-slate-500">
                {{ controlHint }}
            </p>
        </footer>
    </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import { notify } from '@kyvg/vue3-notification';
import { useRealtime } from '~/composables/realtime.js';
import { useStoreStatus } from '~/composables/store-status.js';
import { useTime } from '~/composables/time.js';

const props = defineProps({
    store: { type: Object, required: true },
});

const { statusFor, connected, controlStore } = useRealtime();
const status = computed(() => statusFor(props.store));
const { onlineLabel, onlineClass, stateLabel, categoryLabel, progressLabel } = useStoreStatus();
const { formatTimestamp } = useTime();

const progressPercent = computed(() => {
    // statusFor 已包含本地每秒推算的位置，这里只换算百分比并做 0–100 边界保护。
    const duration = Number(status.value.duration_seconds);
    const position = Number(status.value.position_seconds);
    return duration > 0 && Number.isFinite(position)
        ? Math.min(100, Math.max(0, position / duration * 100))
        : 0;
});

const controlling = ref(null);
const fixedAudioActive = computed(() => (
    status.value.online
    && status.value.audio?.category === 2
    && ['playing', 'paused', 'autoplay_blocked'].includes(status.value.playback_state)
));

const canControl = computed(() => (
    connected.value
    && status.value.available
    && status.value.online
    && Boolean(status.value.audio)
    && status.value.playback_state !== 'resting'
    && !fixedAudioActive.value
));

const controlHint = computed(() => {
    if (!connected.value) return '实时连接断开时不能发送控制指令。';
    if (!status.value.available) return '实时状态服务不可用，暂时不能远程控制。';
    if (!status.value.online) return '门店离线，控制指令不会排队执行。';
    if (fixedAudioActive.value) return '固定播音正在播放，为避免破坏定时任务，远程控制已禁用。';
    if (status.value.playback_state === 'resting') return '门店当前不在营业时间。';
    if (!status.value.audio) return '门店当前没有可控制的音频。';
    return '指令送达后，页面会通过实时状态自动显示播放器的实际执行结果。';
});

const sendControl = async action => {
    controlling.value = action;
    try {
        await controlStore(props.store.id, action);
        notify({
            title: '远程指令已送达',
            text: '门店播放器已接受指令，正在等待实际播放状态更新。',
            type: 'success',
        });
    } catch (error) {
        notify({
            title: '远程控制失败',
            text: error.message,
            type: 'danger',
        });
    } finally {
        controlling.value = null;
    }
};
</script>
