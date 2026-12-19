<template>
    <fieldset class="my-4 min-w-0 space-y-2" :disabled="disabled">
        <legend class="text-sm font-semibold">
            门店标签
            <span class="ml-1 font-normal text-slate-500">{{ modelValue.length }} / {{ MAX_STORE_TAGS }}</span>
        </legend>
        <div v-if="modelValue.length" class="flex flex-wrap gap-2">
            <button
                v-for="name in modelValue"
                :key="name"
                type="button"
                :aria-label="`移除标签${name}`"
                class="flex max-w-full items-center gap-1 rounded bg-blue-100 px-3 py-2 text-sm text-blue-900 hover:bg-blue-200"
                @click="change(modelValue.filter(item => item !== name))">
                <span class="break-all">{{ name }}</span>
                <i aria-hidden="true" class="mdi mdi-close"/>
            </button>
        </div>

        <div class="flex gap-2">
            <input
                v-model="search"
                type="search"
                class="min-w-0 flex-1 rounded border-2 px-3 py-2 text-base focus:border-blue-600"
                aria-label="搜索或新建标签"
                placeholder="搜索或新建标签"
                @keydown.enter="onEnter"/>
            <button
                type="button"
                class="rounded bg-blue-600 px-4 text-sm text-white disabled:opacity-50"
                :disabled="!candidate || atLimit || tooLong"
                @click="add(candidate)">
                添加
            </button>
        </div>
        <p v-if="tooLong" class="text-sm text-red-700" role="alert">标签最多 {{ MAX_TAG_LENGTH }} 个字。</p>
        <p v-else-if="atLimit" class="text-sm text-slate-600">已达到标签数量上限，移除后可继续添加。</p>
        <p v-else-if="search.trim() && !candidate" class="text-sm text-slate-600">此标签已添加。</p>
        <p v-else class="text-xs text-slate-600">选择已有标签，或输入新名称后按回车添加。保存门店后生效。</p>
        <p v-if="messages.length" role="alert" class="text-sm text-red-700">{{ messages.join(' ') }}</p>

        <p v-if="loading" class="text-sm text-slate-500" role="status">正在加载已有标签…</p>
        <p v-else-if="failed" class="text-sm text-red-700" role="alert">
            已有标签加载失败。
            <button type="button" class="text-blue-700 underline" @click="load">重试</button>
        </p>
        <div v-else-if="available.length" class="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            <button
                v-for="tag in available"
                :key="tag.id"
                type="button"
                class="max-w-full break-all rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:border-blue-500 disabled:opacity-50"
                :disabled="atLimit"
                @click="add(tag.name)">
                <i aria-hidden="true" class="mdi mdi-plus"/>{{ tag.name }}
            </button>
        </div>
        <p v-else-if="!tags.length" class="text-sm text-slate-500">公司还没有标签，可直接输入新名称。</p>
        <p v-else-if="search.trim() && candidate" class="text-sm text-slate-500">没有匹配的标签，可新建。</p>
    </fieldset>
</template>

<script setup>
import { computed } from 'vue';
import { useStoreTags } from '~/composables/store-tags.js';
import { MAX_STORE_TAGS, MAX_TAG_LENGTH, tagKey, tagToAdd, tagErrors } from '~/utils/store-tags.mjs';

const props = defineProps({
    modelValue: { type: Array, required: true },
    companyId: Number,
    errors: Object,
    disabled: Boolean,
});
const emit = defineEmits(['update:modelValue']);
const { tags, search, filtered, loading, failed, load } = useStoreTags({
    company_id: props.companyId,
    include_empty: 1,
});

const available = computed(() => {
    const selected = new Set(props.modelValue.map(tagKey));
    return filtered.value.filter(tag => !selected.has(tagKey(tag.name)));
});
const messages = computed(() => tagErrors(props.errors, 'tags'));
const candidate = computed(() => tagToAdd(search.value, props.modelValue, tags.value));
const tooLong = computed(() => [...search.value.trim()].length > MAX_TAG_LENGTH);
const atLimit = computed(() => props.modelValue.length >= MAX_STORE_TAGS);

const change = names => {
    emit('update:modelValue', names);
    search.value = '';
};

const add = name => {
    if (name && !atLimit.value && !tooLong.value) change([...props.modelValue, name]);
};

const onEnter = event => {
    if (event.isComposing) return;
    event.preventDefault();
    add(candidate.value);
};
</script>
