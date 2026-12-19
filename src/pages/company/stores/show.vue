<template>

	<nav
		class="my-4 text-sm">
		门店管理
		<i
			class="mdi mdi-chevron-right mx-2"></i>
		<router-link
			:to="{
				name: 'stores',
			}">
			门店列表
		</router-link>
		<i
			class="mdi mdi-chevron-right mx-2"></i>
		<router-link
			:to="{
				name: 'stores/show',
				params: {
					storeId,
				}
			}">
			门店详情
		</router-link>
	</nav>

	<h1
		class="text-2xl font-bold mt-4 mb-2 flex flex-wrap items-center">
		<span class="break-all">{{ store.name }}</span>

		<small
			class="ml-2 text-base"
			:class="onlineClass(statusFor(store))">
			<i
				class="mdi mr-2"
				:class="statusFor(store).online ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank'"/>
			{{ onlineLabel(statusFor(store)) }}
		</small>
	</h1>

	<store-tags v-if="store.id" :tags="store.tags"/>

	<store-realtime-card
		v-if="store.id"
		:store="store"/>

	<tabs
		class="my-4 text-sm sm:text-base"
		:links="[
			{
				label: `<i class='mdi mdi-store mr-2'></i>门店概览`,
				route: {
					name: 'stores/show',
					params: {
						storeId,
					}
				}
			},
			{
				label: `<i class='mdi mdi-playlist-music mr-2'></i>播放列表`,
				route: {
					name: 'stores/show/playlists',
					params: {
						storeId,
					}
				},
			},
			{
				label: `<i class='mdi mdi-store-edit mr-2'></i>修改门店信息`,
				route: {
					name: 'stores/show/edit',
					params: {
						storeId,
					}
				}
			},
		]"/>

	<router-view
		v-if="store.id"
		v-model:store="store"/>

</template>

<script setup>
import { defineAsyncComponent, ref, onBeforeMount, onBeforeUnmount, computed, watch } from 'vue';
import { useMeta } from 'vue-meta';
import axios from '~/plugins/axios.js';
import { useRealtime } from '~/composables/realtime.js';
import { useStoreStatus } from '~/composables/store-status.js';
import StoreTags from '~/components/store-tags.vue';

const Tabs = defineAsyncComponent(() => import('~/components/tabs.vue'));''
const StoreRealtimeCard = defineAsyncComponent(() => import('~/components/store-realtime-card.vue'));

let store = ref({}),
	{ storeId } = defineProps({
		storeId: {
			required: true,
		}
	});

useMeta(computed(() => {
	return {
		title: store.value.name
			? `${store.value.name} - 门店详情`
			: '门店详情',
	};
}));

const realtime = useRealtime();
const { statusFor } = realtime;
const { onlineLabel, onlineClass } = useStoreStatus();

const refreshStore = async () => {
	let { data } = await axios.get(`/stores/${storeId}`);
	store.value = data;
	// 详情 API 的快照先进入共享缓存，再由后续实时事件按时间戳覆盖。
	realtime.rememberStore(data);
};

let fallbackTimer = null;
const updateFallback = connected => {
	if (fallbackTimer) clearInterval(fallbackTimer);
	// 详情页与列表保持同一降级策略；轮询只在 Socket.IO 断开时存在。
	fallbackTimer = connected ? null : setInterval(refreshStore, 15000);
};

const stopWatchConnection = watch(realtime.connected, updateFallback, { immediate: true });
const stopWatchReconnect = watch(realtime.reconnectRevision, revision => {
	if (revision > 0) refreshStore();
});

onBeforeMount(refreshStore);
onBeforeUnmount(() => {
	stopWatchConnection();
	stopWatchReconnect();
	if (fallbackTimer) clearInterval(fallbackTimer);
});
</script>

<script>
export default {
	inheritAttrs: false,
}
</script>
