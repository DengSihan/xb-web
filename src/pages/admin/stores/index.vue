<template>
	<nav
		class="my-4 text-sm relative">
		门店管理
		<i
			class="mdi mdi-chevron-right mx-2"></i>
		<router-link
			:to="{
				name: 'stores'
			}">
			门店列表
		</router-link>
	</nav>
	<filters
		searchLabel="ID/编号/名称"
		:optionsables="[
			{
				key: 'online',
				label: '在线状态',
				options: [
					{
						label: '全部',
						value: null
					},
					{
						label: '在线',
						value: '1'
					},
					{
						label: '离线',
						value: '0'
					}
				]
			}
		]">
		<async-filter
			param="company_id"
			label="隶属公司"
			api="/companies/all"/>
	</filters>
	<table
		class="xb-table my-4">
		<thead>
			<tr>
				<th>
					ID
				</th>
                <th>
                    隶属公司
                </th>
				<th>
					编号
				</th>
				<th>
					名称
				</th>
				<th>
					营业时间
				</th>
				<th>
					在线状态
				</th>
				<th>播放状态</th>
				<th>当前音频</th>
				<th>播放进度</th>
				<th>
					操作
				</th>
			</tr>
		</thead>
		<tbody>
			<template
				v-if="data.data?.length">
				<tr
					v-for="store in data.data"
					:key="store.id">
					<td
						class="font-mono"
						v-html="highlight(store.id)"/>
                    <td>
                        {{ store.company.name }}
                    </td>
					<td
						class="font-mono"
						v-html="highlight(store.code)"/>
					<td
						v-html="highlight(store.name)"/>
					<td>
						{{ store.open_at }} - {{ store.close_at }}
					</td>
					<td>
						<span :class="onlineClass(statusFor(store))">
							<i
								class="mdi mr-2"
								:class="statusFor(store).online ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank'"/>
							{{ onlineLabel(statusFor(store)) }}
						</span>
					</td>
					<td>{{ stateLabel(statusFor(store)) }}</td>
					<td>
						<span>{{ statusFor(store).audio?.name || '暂无' }}</span>
						<small v-if="statusFor(store).audio" class="block text-slate-400">{{ categoryLabel(statusFor(store).audio.category) }}</small>
					</td>
					<td class="font-mono whitespace-nowrap">{{ progressLabel(statusFor(store)) }}</td>
					<td>
						<router-link
							class="xb-link"
							:to="{
								name: 'stores/show',
								params: {
									storeId: store.id,
								}
							}">
							详情
						</router-link>
					</td>
				</tr>
			</template>
			<tr
				v-else>
				<td
					colspan="10">
					<h4
						class="py-4 text-slate-400">
						没有结果
					</h4>
				</td>
			</tr>
		</tbody>
	</table>
	<paginator
		class="my-4"
		:paginate="data"/>
</template>

<script setup>
import { useMeta } from 'vue-meta';
import { usePaginate } from '~/composables/paginate.js';
import { useStoreStatus } from '~/composables/store-status.js';

useMeta({
	title: '门店列表',
});

// 管理员收到的事件已经由服务端按 admin_id 隔离；页面不自行订阅公司或门店房间。
const {
	data,
	Paginator,
	Filters,
	AsyncFilter,
	highlight,
    statusFor,
} = usePaginate('/stores', { realtime: true });

const { onlineLabel, onlineClass, stateLabel, categoryLabel, progressLabel } = useStoreStatus();
</script>
