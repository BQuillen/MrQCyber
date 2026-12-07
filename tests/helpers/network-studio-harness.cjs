'use strict';

// Exercise the shipped single-file app's own model. No browser, copied model,
// or production-only test export is required.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DEFAULT_SOURCE = path.resolve(__dirname, '../../learn/network-studio/index.html');
const CORE_EXPORTS = ['empty', 'view', 'review', 'missions', 'globalCheck', 'current', 'completed', 'verify', 'parse', 'signature', 'zoneValid', 'validHost', 'menu', 'kits', 'DRAWS', 'sites', 'biz', 'folders', 'accessLabel'];
const OPERATION_EXPORTS = ['shiftTasks', 'inspectTask', 'taskEvidence', 'operationSignature', 'operationalIssues', 'reassess'];
const UI_EXPORTS = ['allowed', 'issues', 'withReviewProject', 'teacherLoad', 'teacherReport', 'printPacket'];

function loadStudio(sourcePath = DEFAULT_SOURCE) {
  const html = fs.readFileSync(sourcePath, 'utf8');
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(text => /function empty\(/.test(text) && /function view\(/.test(text));
  if (!script) throw Error('Network Studio inline model script was not found.');
  const initialization = script.search(/\blet saved\s*;\s*try\s*\{\s*saved\s*=\s*localStorage\.getItem\(key\)/);
  if (initialization < 0) throw Error('Network Studio startup boundary moved; update the harness rather than executing the UI.');
  const elements = new Map();
  const listeners = [];
  const writes = [];
  function element(tag = '') {
    let html = '';
    const node = {
      tag, textContent: '', value: '', open: false, dataset: {}, children: [],
      addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; },
      scrollIntoView() {}, append(...children) { this.children.push(...children); },
      get innerHTML() { return html; }, set innerHTML(value) { html = value; this.children = []; },
    };
    if (tag === 'canvas') {
      const drawing = { measureText: text => ({ width: String(text).length * 8 }), fillText() {} };
      node.getContext = () => new Proxy(drawing, { get: (target, key) => key in target ? target[key] : () => {} });
      node.toDataURL = () => 'data:image/png;base64,test-canvas';
    }
    return node;
  }
  const document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
    createElement: element,
    querySelectorAll() { return []; },
    addEventListener(type, callback) { listeners.push({ type, callback }); },
  };
  const context = vm.createContext({
    document, window: { scrollTo() {} }, console, Blob,
    localStorage: { getItem() { throw Error('UI startup must not run in model tests.'); }, setItem(key, value) { writes.push({ key, value }); } },
    setTimeout() { return 0; }, clearTimeout() {}, confirm() { return false; },
    innerWidth: 1440,
  });
  const exports = [...CORE_EXPORTS, ...OPERATION_EXPORTS, ...UI_EXPORTS]
    .map(name => `${name}: typeof ${name} === 'undefined' ? undefined : ${name}`).join(',');
  const runtime = `globalThis.__studioRuntime = {
    use(project,stage=0,section=0){s=project;V=view(s);num=stage;tab=section;k=sites[num]},
    snapshot(){return {project:s,view:V,num,tab,k,teacherProject}},
    beforePrint(){window.onbeforeprint()},
    closeReview(){dialog.close()}
  };`;
  new vm.Script(script.slice(0, initialization) + `\n globalThis.__studioModel = {${exports}};\n${runtime}\n})();`, { filename: sourcePath })
    .runInContext(context, { timeout: 5000 });
  for (const name of CORE_EXPORTS) {
    if (context.__studioModel[name] === undefined) throw Error(`Model API ${name} is missing.`);
  }
  const api = context.__studioModel;
  api.runtime = {
    ...context.__studioRuntime,
    dispatch(act, id = '') {
      const button = { dataset: { act, id } };
      const event = { target: { closest: selector => selector === '[data-act]' ? button : null }, preventDefault() {} };
      listeners.filter(listener => listener.type === 'click').forEach(listener => listener.callback(event));
    },
    html(selector) {
      const serialize = node => node.innerHTML + node.textContent + node.children.map(serialize).join('');
      return serialize(document.querySelector(selector));
    },
    storageWriteCount: () => writes.length,
  };
  return api;
}

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function fixture(studio, options = {}) {
  const state = studio.empty();
  const roll = options.roll ?? 6;
  Object.assign(state.h, { owner: 'Test character', smart: 'Household robot', job: 'Checks whether the home windows are closed.', roll: options.homeRoll ?? roll });
  for (const [index, key] of ['a', 'b'].entries()) {
    const overrides = options[key] || {};
    Object.assign(state[key], {
      name: index ? 'Second test business' : 'First test business',
      profile: String(overrides.profile ?? options.profile ?? 0),
      activity: String(overrides.activity ?? options.activity ?? 0),
      kit: String(overrides.kit ?? options.kit ?? 0),
      roll: overrides.roll ?? roll,
    }, overrides);
    // UI select values are strings in the actual project schema.
    for (const field of ['profile', 'activity', 'kit']) state[key][field] = String(state[key][field]);
  }
  state.forward = 'off';
  state.reason = 'Each business works independently; home does not forward connections between them.';
  state.reflection = 'Lock an unattended computer. A reachable server still checks the signed-in account and folder permission.';
  const groups = {}, counters = {};
  let serial = 0;
  function addZone(key, tag, label, offset, kind = 'internal') {
    const zone = {
      id: 'z' + ++serial, k: key, name: label, why: 'Keep this role separate and permit only the connections its work requires.',
      n: { h: 10, a: 20, b: 30 }[key] + offset, vlan: 100 + serial,
      first: 2, last: 254, kind,
    };
    state.zones.push(zone);
    groups[key + ':' + tag] = zone;
    counters[zone.id] = 10;
    return zone;
  }
  addZone('h', 'work', 'Remote work', 0);
  addZone('h', 'home', 'Household devices', 1);
  for (const key of ['a', 'b']) {
    addZone(key, 'staff', 'Staff and supervisor', 0);
    addZone(key, 'pay', 'Payroll workstation', 1);
    addZone(key, 'servers', 'Private services', 2);
    addZone(key, 'gear', 'Operational equipment', 3);
    addZone(key, 'web', 'Public web DMZ', 4, 'dmz');
  }
  let view = studio.view(state);
  for (const endpoint of Object.values(view.ds)) {
    const tag = endpoint.k === 'h' ? endpoint.t === 'work' ? 'work' : 'home'
      : ['staff', 'mobile', 'lead'].includes(endpoint.t) ? 'staff'
        : ['pay', 'gear', 'web'].includes(endpoint.t) ? endpoint.t : 'servers';
    const group = groups[endpoint.k + ':' + tag];
    state.positions[endpoint.id] = { z: group.id, host: counters[group.id]++ };
  }
  view = studio.view(state);
  function allow(sourceZone, destination, why) {
    if (!state.rules.some(rule => rule.src === sourceZone.id && rule.dst === destination)) {
      state.rules.push({ src: sourceZone.id, dst: destination, action: 'allow', why });
    }
  }
  for (const key of ['a', 'b']) {
    const staff = groups[key + ':staff'], payroll = groups[key + ':pay'], gear = groups[key + ':gear'];
    allow(staff, key + 'app_1', 'Staff and supervisors need the private work app.');
    allow(staff, key + 'file_1', 'Employees need Business Records; folder rights still separate payroll.');
    allow(payroll, key + 'file_1', 'The payroll clerk corrects pay records.');
    allow(gear, view.deviceKit(key), 'Operational equipment reaches only its required service.');
    allow(staff, view.deviceKit(key), 'The supervisor reads information from the operational equipment.');
    allow(groups['h:work'], key + 'file_1', 'The owner reaches Business Records through the home VPN using MFA.');
    state.rules.push({ src: 'net', dst: key + 'web_1', action: 'allow', why: 'Visitors can reach only the public web page.' });
    for (const actor of view.roles(key)) {
      state.rights[`${key}|${actor}|pay`] = actor === key + 'pay' ? 'write' : 'none';
      state.rights[`${key}|${actor}|records`] = actor === key + 'staff' ? 'write' : actor === key + 'pay' ? 'none' : 'read';
    }
    const other = key === 'a' ? 'b' : 'a';
    for (const actor of view.roles(other).slice(1)) {
      state.rights[`${key}|${actor}|pay`] = 'none';
      state.rights[`${key}|${actor}|records`] = 'none';
    }
  }
  state.serial = serial;
  return state;
}

function recordPrediction(studio, state, request, overrides = {}) {
  const view = studio.view(state);
  request = { who: view.ds[request.src]?.actor || 'none', f: 'pay', mfa: false, ...request };
  const trace = view.trace(request);
  if (trace.error) throw Error(trace.error);
  const record = {
    t: { ...request }, out: clone(trace), rev: state.rev, n: ++state.serial,
    label: view.title(request.src) + ' → ' + view.title(request.dst) + (trace.access ? ' · ' + view.actor(request.who) + ' · ' + studio.folders[request.f] : ''),
    pred: (trace.yes ? 'Connect' : 'Stop') + (trace.access ? ' · ' + studio.accessLabel[trace.access] : ''),
    claim: 'The current route and folder permission produce this result; only the intended work should be allowed.',
    detail: 'Fixture evidence generated from the shipped trace model.', match: true,
    ...overrides,
  };
  state.logs.push(record);
  return record;
}

function recordMissions(studio, state) {
  for (const mission of studio.missions(studio.view(state))) recordPrediction(studio, state, mission.t);
  return state;
}

function recordOperations(studio, state) {
  if (!state.day) state.day = { runs: {}, notes: { a: '', b: '' } };
  for (const key of ['a', 'b']) {
    state.day.notes[key] = 'The public page is reachable, staff and equipment can perform their jobs, and payroll and private records stay protected.';
    const view = studio.view(state);
    for (const task of studio.shiftTasks(state, key, view)) {
      state.day.runs[task.id] = { signature: studio.operationSignature(state, key), at: '2026-12-06T12:00:00.000Z' };
    }
  }
  return state;
}

function completedProject(studio, options = {}) {
  const state = fixture(studio, options);
  state.student = { name: 'Test student', className: 'Networking class' };
  recordOperations(studio, state);
  recordMissions(studio, state);
  state.passed = [true, true, true, true];
  return studio.reassess(state);
}

module.exports = { loadStudio, fixture, recordPrediction, recordMissions, recordOperations, completedProject, clone, OPERATION_EXPORTS };
