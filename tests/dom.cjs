const fs = require('node:fs'),
  ts = require('typescript');
const { JSDOM } = require('jsdom'),
  fake = require('fake-indexeddb');
for (const ext of ['.ts', '.tsx'])
  require.extensions[ext] = (m, file) =>
    m._compile(
      ts.transpileModule(fs.readFileSync(file, 'utf8'), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      }).outputText,
      file,
    );
module.exports = function initDom() {
  const dom = new JSDOM('<div id="root"></div>', {
      url: 'http://localhost/#today',
      pretendToBeVisual: true,
    }),
    w = dom.window;
  for (const k of [
    'window',
    'document',
    'location',
    'history',
    'HTMLElement',
    'Document',
    'SVGElement',
    'Element',
    'KeyboardEvent',
    'MouseEvent',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'HTMLDialogElement',
    'HTMLInputElement',
    'HTMLSelectElement',
    'HTMLTextAreaElement',
    'CustomEvent',
    'Event',
    'Node',
    'MutationObserver',
    'getComputedStyle',
  ])
    Object.defineProperty(global, k, {
      configurable: true,
      writable: true,
      value: k === 'window' ? w : w[k],
    });
  global.IS_REACT_ACT_ENVIRONMENT = true;
  global.BroadcastChannel = undefined;
  global.indexedDB = w.indexedDB = fake.indexedDB;
  global.IDBKeyRange = w.IDBKeyRange = fake.IDBKeyRange;
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.PointerEvent = class extends w.MouseEvent {
    constructor(type, init) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? 'mouse';
      this.isPrimary = init.isPrimary ?? true;
    }
  };
  global.PointerEvent = w.PointerEvent;
  return dom;
};
