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
    </section>
</template>

<script setup>
import { computed } from 'vue';
import { useRealtime } from '~/composables/realtime.js';
import { useStoreStatus } from '~/composables/store-status.js';
import { useTime } from '~/composables/time.js';

const props = defineProps({
    store: { type: Object, required: true },
});

const { statusFor } = useRealtime();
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
</script>
