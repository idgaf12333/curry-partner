import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../design/CurryPartner-prototype.html', import.meta.url), 'utf8'),
  source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
function fixture() {
  class El {
    constructor() {
      this.children = [];
      this.attrs = {};
      this.style = {};
      this.classList = {
        toggle: () => true
      };
    }
    set innerHTML(v) {
      this.raw = v;
      this.children = [];
    }
    get innerHTML() {
      return this.raw || '';
    }
    setAttribute(k, v) {
      this.attrs[k] = v;
    }
    appendChild(v) {
      this.children.push(v);
    }
  }
  const el = new Map();
  const doc = {
    getElementById(k) {
      if (!el.has(k)) el.set(k, new El());
      return el.get(k);
    },
    createElement: () => new El(),
    addEventListener() {}
  };
  const ctx = vm.createContext({
    document: doc
  });
  vm.runInContext(source, ctx);
  const q = x => vm.runInContext(x, ctx);
  const click = s => {
    const v = doc.getElementById('taps').children.find(b => b.attrs['aria-label'] === s);
    assert(v, 'Missing ' + s);
    v.onclick();
  };
  return {
    doc,
    q,
    click
  };
}
test('離線原型可從人數旁完成篩選、回上一步；每個畫面可由九個入口抵達', () => {
  const t = fixture();
  t.click('探索與已定案篩選');
  assert.equal(t.q('current'), 7);
  t.click('篩選');
  t.click('實體');
  t.click('平日晚上');
  t.click('顯示 1 位夥伴');
  assert.match(t.q("screen.innerHTML"), /Kelly/);
  assert.equal(t.q("DATA.frames[current].title"), '套用後的名單／實體・平日晚上');
  t.doc.getElementById('back').onclick();
  assert.match(t.q('DATA.frames[current].title'), /篩選面板/);
  const [n, reachable, count, valid] = t.q(`(()=>{const seen=new Set(DATA.starts),queue=[...seen];let links=0,ok=true;for(const x of queue)for(const e of DATA.frames[x].edges){links++;ok=ok&&!!DATA.frames[e.to]&&e.to!==x&&e.w>0&&e.h>0;if(!seen.has(e.to)){seen.add(e.to);queue.push(e.to);}}return [DATA.frames.length,seen.size,links,ok];})()`);
  assert.equal(n, 251);
  assert.equal(n, reachable);
  assert.equal(count, 1488);
  assert(valid);
});
test('自己的徵伴狀態能完成選擇、儲存，並回到有對應標記的貼文', () => {
  const t = fixture();
  t.q('show(96)');
  t.click('變更招募狀態');
  t.click('已額滿');
  t.click('儲存狀態');
  assert.match(t.q('screen.innerHTML'), /校內 · 找 1 位夥伴 · 已額滿/);
  t.click('變更招募狀態');
  t.click('已結束');
  t.click('儲存狀態');
  assert.match(t.q('screen.innerHTML'), /校內 · 找 1 位夥伴 · 已結束/);
});
