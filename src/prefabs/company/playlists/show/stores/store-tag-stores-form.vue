<template>
    <form class="mt-4 text-sm" @submit.prevent="submit">
        <p class="mb-3 leading-6 text-slate-600">
            门店只要有任一所选标签就会加入。重复门店只添加一次，已有门店会保留。
        </p>
        <p v-if="loading" class="py-4 text-slate-600" role="status">正在加载门店标签…</p>
        <p v-else-if="failed" class="py-4 text-red-700" role="alert">
            无法加载门店标签。
            <button type="button" class="text-blue-700 underline" @click="load">重试</button>
        </p>
        <p v-else-if="!tags.length" class="py-4 text-slate-600" role="status">
            暂无门店标签，请先在门店信息中添加标签。
        </p>
        <fieldset v-else class="min-w-0" :disabled="submitting">
            <input
                v-model="search"
                type="search"
                class="w-full rounded border-2 px-3 py-2 text-base focus:border-blue-600"
                :placeholder="isAdmin ? '搜索标签或公司' : '搜索标签'"
                aria-label="搜索门店标签"
                @keydown.enter.prevent/>
            <div class="my-2 flex items-center justify-between text-slate-600">
                <span aria-live="polite">已选 {{ selected.length }} 个标签，最多 {{ MAX_IMPORT_TAGS }} 个</span>
                <button type="button" class="p-1 text-blue-700 disabled:text-slate-400"
                    :disabled="!selected.length" @click="selected = []">清空</button>
            </div>
            <div class="max-h-[36vh] divide-y overflow-y-auto rounded border">
                <label v-for="tag in filtered" :key="tag.id"
                    class="flex cursor-pointer items-center gap-3 p-3 hover:bg-slate-50"
                    :class="{ 'bg-blue-50': selected.includes(tag.id) }">
                    <input v-model="selected" type="checkbox" :value="tag.id"
                        class="h-4 w-4 shrink-0 accent-blue-600"
                        :disabled="selected.length >= MAX_IMPORT_TAGS && !selected.includes(tag.id)"/>
                    <span class="min-w-0 flex-1 break-all">
                        <span class="font-medium text-slate-900">{{ tag.name }}</span>
                        <span v-if="isAdmin" class="block text-xs text-slate-500">
                            {{ tag.company_name || `公司 ID ${tag.company_id}` }}
                        </span>
                    </span>
                    <span class="text-slate-600">{{ tag.stores_count }} 家</span>
                </label>
                <p v-if="!filtered.length" class="p-4 text-center text-slate-600">没有匹配的标签</p>
            </div>
        </fieldset>
        <p v-if="error" role="alert" class="mt-3 text-red-700">{{ error }}</p>
        <footer class="mt-4 flex flex-wrap justify-between gap-2">
            <xb-button type="button" scheme="info" class="w-20" :disabled="submitting"
                @click="emit('close-dialog')">取消</xb-button>
            <xb-button type="submit" scheme="success" :loading="submitting"
                :disabled="!payload || loading || failed">
                {{ submitting ? '导入中…' : '导入门店' }}
            </xb-button>
        </footer>
    </form>
</template>

<script setup>
import { computed, ref } from 'vue';
import axios from '~/plugins/axios.js';
import { getCurrentMode } from '~/plugins/mode.js';
import { useStoreTags } from '~/composables/store-tags.js';
import { MAX_IMPORT_TAGS, tagErrors, tagImportPayload } from '~/utils/store-tags.mjs';

const props = defineProps({ playlist: { type: Object, required: true } });
const emit = defineEmits(['stored', 'close-dialog', 'submitting']);
const isAdmin = getCurrentMode() === 'admin';
const { tags, search, filtered, loading, failed, load } = useStoreTags({ playlist_id: props.playlist.id });
const selected = ref([]);
const submitting = ref(false);
const error = ref('');
const payload = computed(() => tagImportPayload(selected.value));

const submit = async () => {
    if (submitting.value || loading.value || failed.value || !payload.value) return;
    error.value = '';
    submitting.value = true;
    emit('submitting', true);
    try {
        const { data } = await axios.post(`/playlists/${props.playlist.id}/stores`, payload.value);
        if (!Number.isInteger(data?.matched) || !Number.isInteger(data?.added)) {
            error.value = '未收到导入统计，请刷新门店列表核对。';
            return;
        }
        emit('stored', data);
    } catch (err) {
        const data = err.response?.data;
        error.value = tagErrors(data?.errors, 'tag_ids').join(' ') || data?.message || '导入未完成，请重试。';
    } finally {
        submitting.value = false;
        emit('submitting', false);
    }
};
</script>
