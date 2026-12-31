import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRenderer, h, nextTick, ref, ssrContextKey, type Component } from 'vue';
import HttpRequestEditor from './HttpRequestEditor.vue';
import { makeEmptySpec, type HttpRequestSpec } from './types';

// Exercise the real component setup and parent/child update cycle without a DOM.
// UI widgets are not rendered; only the message provider needs a test substitute.
vi.mock('naive-ui', () => ({
  NButton: {}, NDropdown: {}, NInput: {}, NInputNumber: {}, NSelect: {},
  NTabs: {}, NTabPane: {}, NModal: {}, useMessage: () => ({})
}));

const renderer = createRenderer<object, object>({
  createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
  parentNode: () => null, nextSibling: () => null
});
const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

function mountEditor(initial: Partial<HttpRequestSpec> = {}) {
  const spec = ref({ ...makeEmptySpec(), ...initial });
  const editor = { ...HttpRequestEditor, render: () => null } as Component;
  const app = renderer.createApp({
    setup: () => () => h(editor, {
      spec: spec.value,
      sending: false,
      varContext: { active: new Map(), global: new Map() },
      pickFile: async () => null,
      'onUpdate:spec': (next: HttpRequestSpec) => { spec.value = next; }
    })
  });
  app.provide(ssrContextKey, {});
  app.mount({});
  cleanups.push(() => app.unmount());
  return spec;
}

describe('HTTP URL and Params synchronization', () => {
  it('keeps typed query text intact when the parent echoes the parsed parameters', async () => {
    const spec = mountEditor();
    spec.value = { ...spec.value, url: 'https://example.com/path?q=one' };
    await nextTick();
    expect(spec.value.url).toBe('https://example.com/path?q=one');
    expect(spec.value.queryParams).toEqual([{ key: 'q', value: 'one', enabled: true }]);
  });

  it('preserves incomplete queries and their exact encoding through undo and redo updates', async () => {
    const spec = mountEditor();
    for (const url of [
      'https://example.com/path?',
      'https://example.com/path?q',
      'https://example.com/path?q=a+b&escaped=%2f&var={{name}}',
      'https://example.com/path?q',
      'https://example.com/path?q=a+b&escaped=%2f&var={{name}}',
      'https://example.com/path'
    ]) {
      spec.value = { ...spec.value, url };
      await nextTick();
      expect(spec.value.url).toBe(url);
    }
    expect(spec.value.queryParams).toEqual([]);
  });

  it('updates the URL after parameter edits, toggles, additions and removals', async () => {
    const spec = mountEditor({
      url: 'https://example.com/path?q=one',
      queryParams: [{ key: 'q', value: 'one', enabled: true }]
    });
    spec.value.queryParams[0].value = 'two words';
    await nextTick();
    expect(spec.value.url).toBe('https://example.com/path?q=two%20words');
    spec.value.queryParams.push({ key: 'token', value: '{{token}}', enabled: true });
    await nextTick();
    expect(spec.value.url).toBe('https://example.com/path?q=two%20words&token={{token}}');
    spec.value.queryParams[0].enabled = false;
    await nextTick();
    expect(spec.value.url).toBe('https://example.com/path?token={{token}}');
    spec.value.queryParams.splice(1, 1);
    await nextTick();
    expect(spec.value.url).toBe('https://example.com/path');
    expect(spec.value.queryParams).toEqual([{ key: 'q', value: 'two words', enabled: false }]);
  });

  it('keeps disabled and blank rows while deleting a URL query', async () => {
    const spec = mountEditor({
      url: 'https://example.com/path?q=one',
      queryParams: [
        { key: 'q', value: 'one', enabled: true },
        { key: 'disabled', value: 'saved', enabled: false },
        { key: '', value: 'draft', enabled: true }
      ]
    });
    spec.value = { ...spec.value, url: 'https://example.com/path' };
    await nextTick();
    expect(spec.value.url).toBe('https://example.com/path');
    expect(spec.value.queryParams).toEqual([
      { key: 'disabled', value: 'saved', enabled: false },
      { key: '', value: 'draft', enabled: true }
    ]);
  });
});
