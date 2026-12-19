export const MAX_STORE_TAGS = 50;
export const MAX_TAG_LENGTH = 64;
export const MAX_IMPORT_TAGS = 100;

export const tagKey = name => name.trim().toLowerCase();

// 门店按名称编辑。优先使用已有的拼写，避免手输大小写差异产生重复标签。
export const tagToAdd = (input, selected, options) => {
    const key = tagKey(input);
    if (!key || selected.some(name => tagKey(name) === key)) return null;
    return options.find(tag => tagKey(tag.name) === key)?.name ?? input.trim();
};

// 导入时不同公司的同名标签必须保持独立。空选项不能退化为“添加所有门店”。
export const tagImportPayload = selected => {
    const tag_ids = [...new Set(selected)];
    if (!tag_ids.length || tag_ids.length > MAX_IMPORT_TAGS) return null;
    if (tag_ids.some(id => !Number.isSafeInteger(id) || id < 1)) return null;
    return { tag_ids };
};

export const tagErrors = (errors, field) => Object.entries(errors ?? {})
    .filter(([key]) => key === field || key.startsWith(`${field}.`))
    .flatMap(([, messages]) => Array.isArray(messages) ? messages : []);
