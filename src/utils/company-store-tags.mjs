import { MAX_TAG_LENGTH, tagKey } from './store-tags.mjs';

export const tagNameProblem = (name, tags, currentId) => {
    if ([...name.trim()].length > MAX_TAG_LENGTH) return `标签名称最多 ${MAX_TAG_LENGTH} 个字。`;
    if (tags.some(tag => tag.id !== currentId && tagKey(tag.name) === tagKey(name))) {
        return '该公司已有同名标签，请换一个名称。';
    }
    return '';
};

export const filterTagStores = (stores, search, onlySelected, selected) => {
    const query = tagKey(search);
    return stores.filter(store => (!onlySelected || selected.has(store.id))
        && (tagKey(store.name).includes(query) || tagKey(store.code).includes(query)));
};

// 只增减操作时可见的门店。搜索或切换“仅看已选”不应丢掉其他选择。
export const selectFilteredStores = (selected, visible, checked) => {
    const result = new Set(selected);
    for (const { id } of visible) {
        if (checked) result.add(id);
        else result.delete(id);
    }
    return result;
};

export const membershipChanges = (original, selected) => {
    const kept = original.filter(id => selected.has(id)).length;
    return { added: selected.size - kept, removed: original.length - kept };
};

export const requestMessage = (error, fallback) => {
    const data = error.response?.data;
    return Object.values(data?.errors ?? {}).flat()[0] || data?.message || fallback;
};
