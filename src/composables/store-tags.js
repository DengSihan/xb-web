import { computed, onMounted, ref } from 'vue';
import axios from '~/plugins/axios.js';
import { tagKey } from '~/utils/store-tags.mjs';

export const useStoreTags = params => {
    const tags = ref([]);
    const search = ref('');
    const loading = ref(false);
    const failed = ref(false);

    const load = async () => {
        loading.value = true;
        failed.value = false;
        try {
            const { data } = await axios.get('/store-tags', { params });
            if (!Array.isArray(data)) throw new Error();
            tags.value = data;
        } catch {
            failed.value = true;
        } finally {
            loading.value = false;
        }
    };

    const filtered = computed(() => {
        const query = tagKey(search.value);
        return tags.value.filter(tag => tagKey(tag.name).includes(query)
            || (params.playlist_id && tag.company_name?.toLowerCase().includes(query)));
    });

    onMounted(load);
    return { tags, search, filtered, loading, failed, load };
};
