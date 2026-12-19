import test from 'node:test';
import assert from 'node:assert/strict';
import { tagToAdd, tagErrors, tagImportPayload } from '../src/utils/store-tags.mjs';

test('adding a store tag trims names and respects the existing spelling', () => {
    const options = [{ id: 1, name: 'VIP' }, { id: 2, name: '北区' }];
    assert.equal(tagToAdd('  夜间  ', [], options), '夜间');
    assert.equal(tagToAdd('  vip ', [], options), 'VIP');
    assert.equal(tagToAdd(' vip ', ['VIP'], options), null);
    assert.equal(tagToAdd('  ', [], options), null);
});

test('playlist import keeps distinct IDs even for tags with the same name', () => {
    assert.deepEqual(tagImportPayload([7, 11, 7]), { tag_ids: [7, 11] });
    assert.deepEqual(tagImportPayload([11]), { tag_ids: [11] });
});

test('empty and invalid import selections never become an all-stores request', () => {
    const ids = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.deepEqual(tagImportPayload(ids), { tag_ids: ids });
    for (const invalid of [[], [0], [1, -3], [NaN], ['2'], [1.5], [...ids, 101]]) {
        assert.equal(tagImportPayload(invalid), null);
    }
});

test('field and indexed validation errors appear together without unrelated errors', () => {
    const errors = { tags: ['数量过多'], 'tags.1': ['名称过长'], 'tag_ids.2': ['标签不可用'] };
    assert.deepEqual(tagErrors(errors, 'tags'), ['数量过多', '名称过长']);
    assert.deepEqual(tagErrors(errors, 'tag_ids'), ['标签不可用']);
    assert.deepEqual(tagErrors(undefined, 'tags'), []);
});
