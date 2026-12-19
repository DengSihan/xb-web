<template>

	<header
		class="my-4 flex flex-wrap items-center gap-2 text-sm">
		<p v-if="result" class="text-green-800" role="status">
			按标签匹配 {{ result.matched }} 家门店，新增 {{ result.added }} 家，已在列表中 {{ result.matched - result.added }} 家。
		</p>
		<button
			class="ml-auto rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
			type="button"
			@click="openDialog">
			添加门店
		</button>
	</header>
	
	<custom-dialog
		v-model="show"
		prevent
		hide-closer>
		
		<template
			#title>
			添加门店
		</template>

		<tabs
			class="text-sm"
			:disabled="submitting"
			:tabs="[
				{
					label: '单个门店',
					value: 'store-single-store-form',
				},
				{
					label: '按标签导入',
					value: 'store-tag-stores-form',
				},
				{
					label: '所有门店',
					value: 'store-all-stores-form',
				},
			]"
			v-model="formType"/>

		<component
			:is="formType"
			:playlist="playlist"
			@stored="handleStored"
			@submitting="submitting = $event"
			@close-dialog="show = false"/>

	</custom-dialog>

</template>

<script setup>

import { defineAsyncComponent, ref } from 'vue';


const CustomDialog = defineAsyncComponent(
	() => import('~/components/custom-dialog.vue')
);

const Tabs = defineAsyncComponent(
	() => import('~/components/button-tabs.vue')
);

const props = defineProps({
	playlist: {
		required: true,
		type: Object,
	}
});

let show = ref(false);
const submitting = ref(false);
const result = ref(null);

let formType = ref('store-single-store-form');

const emits = defineEmits([
	'stored'
]);

const openDialog = () => {
	formType.value = 'store-single-store-form';
	result.value = null;
	show.value = true;
};

const handleStored = counts => {
	submitting.value = false;
	result.value = counts;
	show.value = false;
	emits('stored');
}

</script>

<script>

import storeSingleStoreForm from './store-single-store-form.vue';
import storeAllStoresForm from './store-all-stores-form.vue';
import storeTagStoresForm from './store-tag-stores-form.vue';

export default {

	inheritAttrs: false,

	components: {
		storeSingleStoreForm,
		storeTagStoresForm,
		storeAllStoresForm,
	}
}
</script>
