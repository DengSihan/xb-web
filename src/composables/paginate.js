import { defineAsyncComponent, ref, shallowRef, watch, onBeforeMount, onBeforeUnmount, computed } from 'vue';
import { useRoute } from 'vue-router';
import axios from '~/plugins/axios.js';
import { useRealtime } from '~/composables/realtime.js';

export const usePaginate = (api, options = {}) => {

	const Paginator = defineAsyncComponent(() =>
		import('~/components/paginator.vue')
	);

	const Filters = defineAsyncComponent(() => 
		import('~/components/filters.vue')
	);

	const AsyncFilter = defineAsyncComponent(() =>
		import('~/components/async-filter.vue')
	);

	const route = useRoute();

	let query = computed(() => route.query),
		data = shallowRef({}),
		loading = ref(false);

	const realtime = useRealtime();
	let fallbackTimer = null;

	const refreshData = (silent = false) => {
		// silent 用于断线兜底：不显示全屏 loading、不滚回顶部，避免每 15 秒打断操作。
		if (!silent) loading.value = true;
		axios
			.get(api, {params: query.value})
			.then(({ data:response }) => {
				data.value = response;
				if (options.realtime) realtime.rememberStores(response.data);
				if (!silent) document.querySelector('#dashboard-content')?.scrollTo({ top:0 });
			})
			.finally(() => {
				if (!silent) loading.value = false
			});
	};

	const updateFallback = value => {
		if (fallbackTimer) clearInterval(fallbackTimer);
		fallbackTimer = null;
		if (options.realtime && !value) {
			// Socket.IO 断开时 API 仍可返回 Redis 快照；重连后立即停止该轮询。
			fallbackTimer = setInterval(() => refreshData(true), 15000);
		}
	};

	const stopWatchConnection = watch(realtime.connected, updateFallback, { immediate: true });
	const stopWatchReconnect = watch(realtime.reconnectRevision, revision => {
		// 实时事件不是历史队列，重连后拉取一次当前页，补上断线期间的最终状态。
		if (options.realtime && revision > 0) refreshData(true);
	});

	const highlight = raw => {
		let { keyword = null } = route.query; 
		return keyword
			? (raw).toString().replace(
					new RegExp(keyword, 'g'),
					`<span class="bg-yellow-300 text-slate-900 rounded shadow-sm font-bold">${keyword}</span>`
				)
			: raw;
	}

	const stopWatchQuery = watch(
		() => {
			return {
				query: query.value,
				routeName: route.name
			}
		},
		(value, old) => {
			if (value.routeName === old.routeName) {
				refreshData();
			}
		}
	);

	onBeforeMount(() => {
		refreshData();
	});

	onBeforeUnmount(() => {
		stopWatchQuery();
		stopWatchConnection();
		stopWatchReconnect();
		if (fallbackTimer) clearInterval(fallbackTimer);
	});

	return {
		Paginator,
		Filters,
		AsyncFilter,
		data,
		loading,
		refreshData,
		highlight,
		statusFor: realtime.statusFor,
	};
};
