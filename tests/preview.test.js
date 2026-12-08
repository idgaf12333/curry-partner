import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)),
  html = fs.readFileSync(path.resolve(dir, '../design/filter-preview.html'), 'utf8');
function render() {
  let focus;
  const doc = {
    get activeElement() {
      return focus;
    },
    addEventListener() {}
  };
  class N {
    constructor(tag = 'div') {
      this.tag = tag;
      this.children = [];
      this.events = {};
      this.attrs = {};
      this.style = {};
      this.hidden = false;
      this.classList = {
        add() {},
        remove() {}
      };
    }
    set innerHTML(x) {
      this.html = x;
      this.children = [];
    }
    get innerHTML() {
      return this.html;
    }
    appendChild(n) {
      this.children.push(n);
      return n;
    }
    insertBefore(n, z) {
      let ix = this.children.indexOf(z);
      if (ix === -1) return this.appendChild(n);
      this.children.splice(ix, 0, n);
      return n;
    }
    setAttribute(k, v) {
      this.attrs[k] = v;
    }
    getAttribute(k) {
      return this.attrs[k];
    }
    removeAttribute(k) {
      delete this.attrs[k];
    }
    addEventListener(k, fn) {
      this.events[k] = fn;
    }
    focus() {
      focus = this;
    }
    querySelectorAll() {
      return this.children.filter(x => ['button', 'input'].includes(x.tag));
    }
    querySelector(q) {
      const v = q.match(/title\^="([^"]*)"/)?.[1];
      return this.children.find(x => x.tag === 'button' && (!v || x.title?.startsWith(v))) || null;
    }
  }
  const els = Object.fromEntries(['art', 'device', 'taps', 'live', 'reset', 'return'].map(k => [k, new N()]));
  doc.getElementById = k => els[k];
  doc.createElement = k => new N(k);
  const ctx = vm.createContext({
    document: doc,
    window: {
      addEventListener() {}
    },
    TextDecoder,
    Uint8Array,
    atob
  });
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], ctx);
  const query = k => vm.runInContext(k, ctx);
  const controls = () => els.taps.children.filter(n => ['button', 'input'].includes(n.tag));
  const click = name => {
    let x = controls().find(b => b.getAttribute('aria-label') === name);
    assert(x, 'Missing tappable ' + name);
    x.events.click({});
  };
  return {
    click,
    query,
    controls,
    els
  };
}
test('從實際發佈的 HTML 點開、套用、單項移除、取消、零結果、清除', () => {
  let {
    click,
    query
  } = render();
  click('篩選');
  click('實體');
  click('平日晚上');
  click('顯示 1 位夥伴');
  assert.equal(query('list(state).length'), 1);
  click('移除「平日晚上」');
  assert.equal(query('list(state).length'), 2);
  click('篩選，已套用 1 個條件');
  click('週末晚上');
  click('關閉而不套用');
  assert.equal(query('list(state).length'), 2);
  click('篩選，已套用 1 個條件');
  click('週末晚上');
  click('顯示 0 位夥伴');
  click('清除全部條件');
  assert.equal(query('list(state).length'), 3);
});
test('更多條件可真的輸入關鍵字；改交流卡不會覆蓋暫時篩選', () => {
  let {
    click,
    query,
    controls
  } = render();
  click('篩選');
  click('更多條件');
  const input = controls().find(n => n.tag === 'input');
  input.value = '影片剪輯';
  input.events.input();
  click('顯示 1 位夥伴');
  assert.equal(query('list(state)[0].name'), 'Matt');
  click('移除「影片剪輯」');
  click('編輯交流卡');
  click('日文');
  click('儲存並看推薦');
  assert.equal(query('list(state)[0].name'), 'Bill');
  click('看 Bill 的交流卡');
  click('返回夥伴名單');
  assert.equal(query('state.page'), 'results');
});
