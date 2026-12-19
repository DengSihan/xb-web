<template>
    <span class="flex flex-wrap gap-1" aria-label="门店标签">
        <span
            v-for="tag in tags"
            :key="tag.id"
            class="max-w-full break-all rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800">
            {{ tag.name }}
        </span>
        <span v-if="!tags?.length" class="text-xs text-slate-500">暂无标签</span>
    </span>
</template>

<script setup>
defineProps({ tags: Array });
</script>
