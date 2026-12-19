<template>

	<ul
		class="my-4">

		<li
			class="my-4 md:flex">
			<h2
				class="w-32 leading-10 font-semibold">
				基础信息
			</h2>
			<form
				class="min-w-0 flex-1 rounded bg-slate-50 p-4"
				@submit.prevent="update">

				<xb-input
					class="mb-2"
					name="code"
					:tips="[
						'唯一值，用于门店登录',
						'仅限字母，数字，- 和 _'
					]"
					placeholder="门店编号"
					v-model="form.code"
					v-model:errors="errors.code"
					required/>

				<xb-input
					class="mt-2 mb-4"
					name="name"
					placeholder="门店名称"
					v-model="form.name"
					v-model:errors="errors.name"
					required/>

				<store-tag-editor
					v-if="!isAdmin || store.company?.id"
					v-model="form.tags"
					:company-id="isAdmin ? store.company.id : undefined"
					:errors="errors"
					:disabled="loading"/>
				<p v-else class="text-sm text-red-700" role="alert">无法获取所属公司，请刷新后再编辑标签。</p>

				<xb-input
					class="my-4"
					name="open_at"
					placeholder="开始营业时间"
					type="time"
					v-model="form.open_at"
					v-model:errors="errors.open_at"
					required/>

				<xb-input
					class="my-4"
					name="close_at"
					placeholder="结束营业时间"
					type="time"
					v-model="form.close_at"
					v-model:errors="errors.close_at"
					required/>

				<xb-button
					:loading="loading"
					class="ml-auto block">
					更新信息
				</xb-button>
				
			</form>
		</li>

		<li
			class="my-4 md:flex">
			<h2
				class="w-32 leading-10 font-semibold">
				授权信息
			</h2>
			<form
				class="min-w-0 flex-1 rounded bg-amber-50 p-4"
				@submit.prevent="resetPassword">
				<xb-button
					:loading="resetting"
					class="ml-auto block"
					scheme="alert">
					重置密码
				</xb-button>
			</form>
		</li>

		<li
			class="my-4 md:flex">
			<h2
				class="w-32 leading-10 font-semibold">
				删除账户
			</h2>
			<form
				class="min-w-0 flex-1 rounded bg-red-50 p-4"
				@submit.prevent="destroyStore">

				<xb-input
					class="mb-4"
					name="delete_confirm"
					:placeholder="`输入门店编号: ${store.code} 以确认删除`"
					v-model="destroyForm.code"
					v-model:errors="destroyFormErrors.code"
					required/>

				<xb-button
					:loading="destroying"
					class="ml-auto block"
					scheme="danger">
					删除门店
				</xb-button>
			</form>
		</li>
	</ul>

	
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { isEqual, pick } from 'lodash';
import { useForm } from '~/composables/form.js';
import { getCurrentMode } from '~/plugins/mode.js';
import StoreTagEditor from '~/components/store-tag-editor.vue';
import { notify } from '@kyvg/vue3-notification';
import axios from '~/plugins/axios.js';

const emit = defineEmits(['update:store']);

const { store } = defineProps(['store']);

const isAdmin = getCurrentMode() === 'admin';
const tagNames = store => (store.tags ?? []).map(tag => tag.name);
let savedTags = tagNames(store);

let {
	form,
	errors,
	loading,
	handleFormErrors,
	clearFormErrors,
} = useForm({
	...pick(store, ['code', 'name', 'open_at', 'close_at']),
	tags: savedTags,
});

const update = () => {
	if (loading.value) return;
	clearFormErrors();
	loading.value = true;
	const payload = { ...form.value };
	// 仅在用户更改标签后同步，避免基础信息更新覆盖其他人刚添加的标签。
	if (isEqual(payload.tags, savedTags)) delete payload.tags;
	else payload.original_tags = savedTags;
	axios.put(
			`/stores/${store.id}`,
			payload,
		)
		.then(({ data }) => {
			savedTags = tagNames(data);
			form.value.tags = savedTags;
			emit('update:store', data);
			notify({
			    title: '更新成功',
			    text: `<strong>${data.name}</strong> 基础信息已更新`,
			    type: 'success',
			});
		})
		.catch(error => {
			if (error.response?.status === 409) {
				errors.value.tags = [error.response.data.message];
				return;
			}
			handleFormErrors(error);
		})
		.finally(() => {
			loading.value = false;
		});
}

let resetting = ref(false);

const resetPassword = () => {
	resetting.value = true;
	axios.put(
			`/stores/${store.id}/password`,
		)
		.then(({ data }) => {
			notify({
			    title: '密码重置成功',
			    text: `<strong>${store.name}</strong> 密码已重置为 <strong>123456</strong>`,
			    type: 'success',
			});
		})
		.finally(() => {
			resetting.value = false;
		});
};

let {
	form: destroyForm,
	errors: destroyFormErrors,
	loading: destroying,
	handleFormErrors: handleDestroyFormErrors,
	clearFormErrors: clearDestroyFormErrors,
} = useForm({code: ''});

const router = useRouter();

const destroyStore = () => {
	destroying.value = true;
	axios.delete(
			`/stores/${store.id}`,
			{
				data: destroyForm.value,
			}
		)
		.then(() => {
			router.push({
					name: 'stores'
				})
				.then(() => {
					notify({
					    title: '删除成功',
					    text: `<strong>${store.name}</strong> 已删除`,
					    type: 'success',
					});
				});
		})
		.catch(errors => {
			handleDestroyFormErrors(errors);
		})
		.finally(() => {
			destroying.value = false;
		});
};

</script>

<script>
export default {
	inheritAttrs: false,
}
</script>
