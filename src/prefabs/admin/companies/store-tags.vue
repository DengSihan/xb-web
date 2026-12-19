<template>
    <section aria-label="门店标签" class="min-w-0 flex-1 rounded bg-slate-50 p-4 text-sm">
        <div class="flex flex-wrap items-center gap-2">
            <input v-model="search" type="search" aria-label="搜索标签" placeholder="搜索标签"
                class="min-w-0 flex-1 rounded border-2 px-3 py-2 text-base focus:border-blue-600"/>
            <button type="button" class="rounded bg-blue-600 px-3 py-3 text-white disabled:opacity-50"
                :disabled="loading || !!loadError" @click="open('create')">
                <i class="mdi mdi-plus mr-1" aria-hidden="true"/>新建标签
            </button>
        </div>
        <p v-if="loading" role="status" class="mt-4 text-slate-600">正在加载标签…</p>
        <p v-else-if="loadError" role="alert" class="mt-4 break-all text-red-700">
            {{ loadError }}
            <button type="button" class="ml-2 text-blue-700 underline" @click="load">重试</button>
        </p>
        <template v-else>
            <div class="my-2 flex items-center justify-between text-slate-600">
                <span>
                    <template v-if="search.trim()">找到 {{ filtered.length }} 个，</template>共 {{ tags.length }} 个标签
                </span>
                <button type="button" class="py-2 text-blue-700" @click="load">
                    <i class="mdi mdi-refresh mr-1" aria-hidden="true"/>刷新
                </button>
            </div>
            <p v-if="status" role="status" class="mb-3 break-all text-green-800">{{ status }}</p>
            <p v-if="!tags.length" class="rounded border border-dashed bg-white p-5 text-center text-slate-600">
                暂无标签。新建标签后，可在“管理门店”中选择门店。
            </p>
            <p v-else-if="!filtered.length" class="py-4 text-center text-slate-600">没有匹配的标签</p>
            <ul v-else class="max-h-[28rem] divide-y overflow-y-auto rounded border bg-white">
                <li v-for="tag in filtered" :key="tag.id"
                    class="flex flex-wrap items-center justify-between gap-x-4 px-3 py-2">
                    <div class="min-w-0 flex-[1_1_10rem] py-1">
                        <strong class="block break-all text-base text-slate-900">{{ tag.name }}</strong>
                        <span class="text-slate-600">{{ tag.stores_count }} 家门店</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <button type="button" class="rounded bg-blue-50 px-2 py-2 text-blue-800 hover:bg-blue-100"
                            @click="open('stores', tag)">管理门店</button>
                        <button type="button" class="py-2 text-blue-700 hover:underline"
                            @click="open('rename', tag)">改名</button>
                        <button type="button" class="py-2 text-red-700 hover:underline"
                            @click="open('delete', tag)">删除</button>
                    </div>
                </li>
            </ul>
        </template>

        <tag-stores v-if="action === 'stores'" :tag="current" :endpoint="endpoint"
            @close="close" @saved="saved" @reload="reloadCurrent" @loaded="syncCurrent"/>
        <custom-dialog v-else-if="action" :model-value="true" prevent hide-closer
            aria-labelledby="tag-action-title" @keydown.esc="close">
            <template #title>
                <span id="tag-action-title">{{ titles[action] }}</span>
            </template>
            <form @submit.prevent="submit">
                <div v-if="action === 'delete'" class="space-y-3 leading-6">
                    <p class="break-all">确认删除标签“<strong>{{ current.name }}</strong>”吗？</p>
                    <p>将解除与 <strong>{{ current.stores_count }} 家门店</strong>的关联。不会删除门店，也不会改变已有播放列表。</p>
                </div>
                <template v-else>
                    <label for="tag-name" class="text-sm font-semibold">标签名称</label>
                    <input id="tag-name" ref="nameInput" v-model="name" type="text" required
                        placeholder="输入标签名称" autocomplete="off" :disabled="saving || conflict"
                        class="mt-2 w-full rounded border-2 px-3 py-2 text-base focus:border-blue-600"
                        @input="saveError = ''"/>
                    <p class="mt-2 text-sm text-slate-600">
                        最多 {{ MAX_TAG_LENGTH }} 个字，同一公司的标签名称不能重复。
                    </p>
                </template>
                <p v-if="saveError || problem" class="mt-3 break-all text-sm text-red-700" role="alert">
                    {{ saveError || problem }}
                </p>
                <footer class="mt-5 flex flex-wrap justify-between gap-2">
                    <xb-button type="button" scheme="info" class="w-20" :disabled="saving" @click="close">取消</xb-button>
                    <xb-button v-if="conflict" type="button" @click="reloadCurrent">重新加载</xb-button>
                    <xb-button v-else type="submit" :scheme="action === 'delete' ? 'danger' : 'success'"
                        :disabled="!canSubmit" :loading="saving">
                        {{ action === 'delete' ? '确认删除' : action === 'create' ? '新建' : '保存' }}
                    </xb-button>
                </footer>
            </form>
        </custom-dialog>
    </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import CustomDialog from '~/components/custom-dialog.vue';
import axios from '~/plugins/axios.js';
import { tagKey, MAX_TAG_LENGTH } from '~/utils/store-tags.mjs';
import { requestMessage, tagNameProblem } from '~/utils/company-store-tags.mjs';
import TagStores from './tag-stores.vue';

const props = defineProps({ companyId: { type: Number, required: true } });
const endpoint = `/companies/${props.companyId}/store-tags`;
const tags = ref([]);
const search = ref('');
const loading = ref(false);
const loadError = ref('');
const status = ref('');
const filtered = computed(() => tags.value.filter(tag => tagKey(tag.name).includes(tagKey(search.value))));

const load = async () => {
    if (loading.value) return;
    loading.value = true;
    loadError.value = status.value = '';
    try {
        const { data } = await axios.get(endpoint, { inlineErrors: true });
        if (!Array.isArray(data)) throw new Error();
        tags.value = data;
    } catch (error) {
        loadError.value = requestMessage(error, '无法加载门店标签，请重试。');
    } finally {
        loading.value = false;
    }
};
onMounted(load);

const titles = { create: '新建标签', rename: '修改标签名称', delete: '删除标签' };
const action = ref('');
const current = ref(null);
const name = ref('');
const nameInput = ref(null);
const saving = ref(false);
const conflict = ref(false);
const saveError = ref('');
const problem = computed(() => action.value === 'delete' ? '' : tagNameProblem(name.value, tags.value, current.value?.id));
const canSubmit = computed(() => !saving.value && !conflict.value && (action.value === 'delete'
    || (name.value.trim() && name.value.trim() !== current.value?.name && !problem.value)));

const open = (mode, tag = null) => {
    if (action.value || loading.value) return;
    action.value = mode;
    current.value = tag;
    name.value = tag?.name ?? '';
    saveError.value = status.value = '';
    conflict.value = false;
    nextTick(() => nameInput.value?.focus());
};

const close = () => {
    if (!saving.value) action.value = '';
};

// 打开门店选择器时，名称和数量应与服务器返回的成员版本一致。
const syncCurrent = tag => {
    if (action.value !== 'stores' || current.value?.id !== tag.id) return;
    current.value = tag;
    tags.value = tags.value.map(item => item.id === tag.id ? tag : item);
};

// 过期时重新获取标签名称和关联数，必须由管理员再次确认，不能自动重放提交。
const reloadCurrent = async () => {
    const mode = action.value;
    const id = current.value?.id;
    close();
    await load();
    if (loadError.value) return;
    const latest = tags.value.find(tag => tag.id === id);
    if (latest) open(mode, latest);
    else status.value = '已刷新标签列表。';
};

const saved = tag => {
    if (action.value === 'delete') {
        tags.value = tags.value.filter(item => item.id !== current.value.id);
        status.value = '标签已删除。';
    } else {
        if (action.value === 'create') tags.value.unshift(tag);
        else tags.value = tags.value.map(item => item.id === tag.id ? tag : item);
        if (!tagKey(tag.name).includes(tagKey(search.value))) search.value = '';
        status.value = `已保存“${tag.name}”，共关联 ${tag.stores_count} 家门店。`;
    }
    action.value = '';
};

const submit = async () => {
    if (!canSubmit.value) return;
    saving.value = true;
    saveError.value = '';
    const tag = current.value;
    try {
        if (action.value === 'delete') {
            await axios.delete(`${endpoint}/${tag.id}`, {
                inlineErrors: true,
                data: { original_name: tag.name, stores_count: tag.stores_count },
            });
            saved();
        } else {
            const payload = { name: name.value.trim() };
            const { data } = tag
                ? await axios.put(`${endpoint}/${tag.id}`, { ...payload, original_name: tag.name }, { inlineErrors: true })
                : await axios.post(endpoint, payload, { inlineErrors: true });
            saved(data);
        }
    } catch (error) {
        conflict.value = [404, 409].includes(error.response?.status);
        saveError.value = conflict.value
            ? '标签或关联门店已发生变化，本次操作未生效。请重新加载后确认。'
            : requestMessage(error, '操作失败，请重试。');
    } finally {
        saving.value = false;
    }
};
</script>
