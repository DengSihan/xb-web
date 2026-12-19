import test from 'node:test';
import assert from 'node:assert/strict';
import {
    filterTagStores, membershipChanges, requestMessage, selectFilteredStores, tagNameProblem,
} from '../src/utils/company-store-tags.mjs';

const stores = [
    { id: 8, name: '北区一店', code: 'A-001' },
    { id: 12, name: '北区二店', code: 'A-012' },
    { id: 17, name: '东区门店', code: 'B-003' },
];

test('new tags and renames check trimmed names, skip the current ID and count Unicode characters', () => {
    const tags = [{ id: 1, name: 'VIP' }, { id: 2, name: '北区' }];
    assert.ok(tagNameProblem(' vip ', tags));
    assert.ok(tagNameProblem(' VIP ', tags, 2));
    assert.equal(tagNameProblem('vip', tags, 1), '');
    assert.equal(tagNameProblem('营'.repeat(64), tags), '');
    assert.equal(tagNameProblem('🎵'.repeat(64), tags), '');
    assert.ok(tagNameProblem('营'.repeat(65), tags));
});

test('store search matches codes and names, and combines with selected-only filtering', () => {
    const selected = new Set([12, 17]);
    assert.deepEqual(filterTagStores(stores, '  a-0 ', false, selected), stores.slice(0, 2));
    assert.deepEqual(filterTagStores(stores, '北区', true, selected), [stores[1]]);
    assert.deepEqual(filterTagStores(stores, '001', true, selected), []);
    assert.deepEqual(filterTagStores(stores, '', true, selected), stores.slice(1));
});

test('bulk selection keeps hidden stores, deduplicates results and counts changes against the snapshot', () => {
    const initial = new Set([8, 17]);
    const visible = filterTagStores(stores, '北区', false, initial);
    const selected = selectFilteredStores(initial, visible, true);
    assert.deepEqual(initial, new Set([8, 17]));
    assert.deepEqual(selected, new Set([8, 12, 17]));
    assert.deepEqual(membershipChanges([...initial], selected), { added: 1, removed: 0 });
    const filtered = filterTagStores(stores, '001', true, selected);
    const modified = selectFilteredStores(selected, filtered, false);
    assert.deepEqual(modified, new Set([12, 17]));
    assert.deepEqual(membershipChanges([...initial], modified), { added: 1, removed: 1 });
});

test('selecting no results is a no-op and explicitly removing all stores produces an empty selection', () => {
    const selected = new Set([12, 17]);
    assert.deepEqual(selectFilteredStores(selected, [], true), selected);
    assert.deepEqual(selectFilteredStores(selected, [], false), selected);
    const cleared = selectFilteredStores(selected, stores, false);
    assert.equal(cleared.size, 0);
    assert.deepEqual(membershipChanges([...selected], cleared), { added: 0, removed: 2 });
    assert.deepEqual(membershipChanges([17, 12], selected), { added: 0, removed: 0 });
});

test('validation details take precedence over generic messages, with a network error fallback', () => {
    const data = { message: '校验失败', errors: { 'store_ids.1': ['该门店已停用'] } };
    assert.equal(requestMessage({ response: { data } }, '请重试'), '该门店已停用');
    assert.equal(requestMessage({ response: { data: { message: '未授权' } } }, '请重试'), '未授权');
    assert.equal(requestMessage(new Error(), '请重试'), '请重试');
});
