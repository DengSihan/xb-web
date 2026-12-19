<template>
    <custom-dialog :model-value="true" prevent hide-closer aria-labelledby="tag-stores-title"
        @keydown.esc="close">
        <template #title><span id="tag-stores-title">管理门店</span></template>
        <p class="mb-3 break-all font-semibold text-blue-800">{{ tag.name }}</p>
        <p v-if="loading" class="py-4 text-slate-600" role="status">正在加载门店…</p>
        <p v-else-if="loadError" class="py-4 text-red-700" role="alert">
            {{ loadError }}
            <button v-if="!conflict" type="button" class="ml-2 text-blue-700 underline" @click="load">重试</button>
        </p>
        <p v-else-if="!stores.length" class="py-4 text-slate-600">该公司暂无门店。</p>
        <fieldset v-else class="min-w-0 text-sm" :disabled="saving || conflict">
            <input v-model="search" ref="searchInput" type="search"
                placeholder="搜索门店编号或名称" aria-label="搜索门店编号或名称"
                class="w-full rounded border-2 px-3 py-2 text-base focus:border-blue-600"/>
            <div class="mt-2 flex flex-wrap items-center justify-between gap-x-2">
                <span role="status">已选 <strong>{{ selected.size }}</strong> / {{ stores.length }} 家门店</span>
                <label class="flex cursor-pointer items-center gap-2 py-2">
                    <input v-model="onlySelected" type="checkbox" class="h-4 w-4 accent-blue-600"/>仅看已选
                </label>
            </div>
            <div class="mb-1 flex flex-wrap justify-between gap-x-2">
                <button type="button" class="py-2 text-blue-700 disabled:text-slate-400"
                    :disabled="!visible.some(store => !selected.has(store.id))"
                    @click="selected = selectFilteredStores(selected, visible, true)">全选筛选结果</button>
                <button type="button" class="py-2 text-blue-700 disabled:text-slate-400"
                    :disabled="!visible.some(store => selected.has(store.id))"
                    @click="selected = selectFilteredStores(selected, visible, false)">取消选择筛选结果</button>
            </div>
            <div class="max-h-[35vh] divide-y overflow-y-auto rounded border">
                <label v-for="store in visible" :key="store.id"
                    class="flex cursor-pointer items-center gap-3 p-3 hover:bg-slate-50"
                    :class="{ 'bg-blue-50': selected.has(store.id) }">
                    <input v-model="selected" type="checkbox" :value="store.id"
                        class="h-4 w-4 shrink-0 accent-blue-600"/>
                    <span class="min-w-0 break-all">
                        <span class="block font-medium">{{ store.name }}</span>
                        <span class="block font-mono text-xs text-slate-600">{{ store.code }}</span>
                    </span>
                </label>
                <p v-if="!visible.length" class="p-4 text-center text-slate-600">
                    {{ onlySelected && !selected.size ? '尚未选择门店，取消“仅看已选”可查看全部门店。' : '没有匹配的门店' }}
                </p>
            </div>
            <p class="mt-3 text-slate-600">
                当前显示 {{ visible.length }} 家，保存后新增 {{ changes.added }} 家，移除 {{ changes.removed }} 家。
                只更改标签关联，已有播放列表保持不变。
            </p>
        </fieldset>
        <p v-if="saveError" class="mt-3 break-all text-sm text-red-700" role="alert">{{ saveError }}</p>
        <footer class="mt-4 flex flex-wrap justify-between gap-2">
            <xb-button type="button" scheme="info" class="w-20" :disabled="saving" @click="close">取消</xb-button>
            <xb-button v-if="conflict" type="button" @click="emit('reload')">重新加载</xb-button>
            <xb-button v-else type="button" scheme="success" class="min-w-[5rem]"
                :disabled="!canSave" :loading="saving" @click="save">保存</xb-button>
        </footer>
    </custom-dialog>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import CustomDialog from '~/components/custom-dialog.vue';
import axios from '~/plugins/axios.js';
import { filterTagStores, membershipChanges, requestMessage, selectFilteredStores } from '~/utils/company-store-tags.mjs';

const props = defineProps({
    tag: { type: Object, required: true },
    endpoint: { type: String, required: true },
});
const emit = defineEmits(['close', 'saved', 'reload', 'loaded']);
const url = `${props.endpoint}/${props.tag.id}/stores`;
const stores = ref([]);
const original = ref([]);
const selected = ref(new Set());
const version = ref('');
const search = ref('');
const searchInput = ref(null);
const onlySelected = ref(false);
const loading = ref(false);
const loadError = ref('');
const saving = ref(false);
const saveError = ref('');
const conflict = ref(false);

const visible = computed(() => filterTagStores(stores.value, search.value, onlySelected.value, selected.value));
const changes = computed(() => membershipChanges(original.value, selected.value));
const canSave = computed(() => !loading.value && !loadError.value && !saving.value && !conflict.value
    && (changes.value.added > 0 || changes.value.removed > 0));

const close = () => {
    if (!saving.value) emit('close');
};

const load = async () => {
    if (loading.value) return;
    loading.value = true;
    loadError.value = '';
    try {
        const { data } = await axios.get(url, { inlineErrors: true });
        if (!Array.isArray(data?.stores) || !Array.isArray(data?.store_ids) || !data?.version) throw new Error();
        stores.value = data.stores;
        original.value = data.store_ids;
        selected.value = new Set(data.store_ids);
        version.value = data.version;
        emit('loaded', {
            id: props.tag.id,
            name: data.name ?? props.tag.name,
            stores_count: data.store_ids.length,
        });
    } catch (error) {
        conflict.value = [404, 409].includes(error.response?.status);
        loadError.value = conflict.value
            ? '标签已变化，请重新加载。'
            : requestMessage(error, '无法加载门店，请重试。');
    } finally {
        loading.value = false;
    }
    await nextTick();
    searchInput.value?.focus();
};
onMounted(load);

const save = async () => {
    if (!canSave.value) return;
    saving.value = true;
    saveError.value = '';
    try {
        const { data } = await axios.put(url, { store_ids: [...selected.value], version: version.value }, { inlineErrors: true });
        emit('saved', data);
    } catch (error) {
        conflict.value = [404, 409].includes(error.response?.status);
        saveError.value = conflict.value
            ? '标签或门店已发生变化，本次未保存。重新加载会放弃当前选择，请核对后再保存。'
            : requestMessage(error, '保存失败，请重试。');
    } finally {
        saving.value = false;
    }
};
</script>
