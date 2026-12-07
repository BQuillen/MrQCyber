'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadStudio, fixture, recordPrediction, recordMissions, recordOperations, completedProject, clone, OPERATION_EXPORTS } = require('./helpers/network-studio-harness.cjs');
const studio = loadStudio();

function siteFailures(state, key) {
  return Array.from(studio.review(state, key, studio.view(state)).filter(check => !check.pass), check => check.text);
}

test('the harness loads the real inline model without starting the browser UI', () => {
  assert.equal(typeof studio.empty, 'function');
  assert.equal(typeof studio.verify, 'function');
  assert.equal(studio.menu.length, 12);
  assert.equal(studio.kits.length, 5);
});

test('valid fixtures cover all business menus, both activities, every equipment kit and every roll', () => {
  let cases = 0;
  for (let profile = 0; profile < studio.menu.length; profile++) {
    for (let activity = 0; activity < 2; activity++) {
      for (let kit = 0; kit < studio.kits.length; kit++) {
        for (let roll = 1; roll <= 6; roll++) {
          const state = fixture(studio, { profile, activity, kit, roll });
          const context = JSON.stringify({ profile, activity, kit, roll });
          for (const key of ['h', 'a', 'b']) assert.deepEqual(siteFailures(state, key), [], context + ':' + key);
          assert.deepEqual(Array.from(studio.globalCheck(state, studio.view(state))), [], context);
          assert.doesNotThrow(() => studio.verify(clone(state)), context);
          cases++;
        }
      }
    }
  }
  assert.equal(cases, 720);
});

test('fixture boundaries protect home, payroll, private servers and equipment while preserving real work', () => {
  const state = fixture(studio), view = studio.view(state);
  const can = (src, dst, extra = {}) => Boolean(view.trace({ src, dst, ...extra }).yes);
  for (const source of view.devices('h').filter(id => id !== 'hwork_1')) assert.equal(can(source, 'hwork_1'), false, source);
  assert.equal(can('net', 'hwork_1'), false);
  for (const key of ['a', 'b']) {
    assert.equal(view.zone(key + 'web_1').kind, 'dmz');
    assert.notEqual(view.zone(key + 'staff_1').id, view.zone(key + 'pay_1').id);
    assert.notEqual(view.zone(key + 'staff_1').id, view.zone(key + 'file_1').id);
    assert.equal(can('net', key + 'web_1'), true);
    for (const endpoint of view.devices(key).filter(id => id !== key + 'web_1')) {
      assert.equal(can('net', endpoint), false, endpoint);
      assert.equal(can(key + 'web_1', endpoint), false, endpoint);
    }
    for (const endpoint of view.inventory(key).find(group => group.t === 'gear').units) {
      assert.equal(can(endpoint, view.deviceKit(key)), true, endpoint);
      assert.equal(can(endpoint, key + 'file_1'), false, endpoint);
      assert.equal(can(endpoint, key + 'pay_1'), false, endpoint);
    }
    assert.equal(can('hwork_1', key + 'file_1'), false, 'MFA is required');
    const remote = view.trace({ src: 'hwork_1', dst: key + 'file_1', who: 'owner', f: 'records', mfa: true });
    assert.equal(remote.yes, true);
    assert.equal(remote.access, 'read');
  }
  assert.equal(state.forward, 'off');
  assert.equal(can('astaff_1', 'bfile_1'), false);
});

test('current prediction evidence comes from the real result, including expected denials', () => {
  const state = recordMissions(studio, fixture(studio));
  const view = studio.view(state);
  for (const mission of studio.missions(view)) assert.equal(studio.completed(state, view, mission.t), true, mission.name);
  assert.ok(state.logs.some(log => !log.out.yes && log.match));
  assert.ok(state.logs.some(log => log.out.yes && log.out.access === 'none' && log.match));
  const sample = state.logs[0];
  state.rules = state.rules.filter(rule => rule.dst !== sample.t.dst);
  assert.equal(studio.current(state, studio.view(state), sample), false, 'changed firewall results invalidate recorded predictions');
});

test('backup verification clears forged passing flags when the underlying design is unfinished', () => {
  const state = studio.empty();
  state.passed = [true, true, true, true];
  const restored = studio.verify(clone(state));
  assert.deepEqual(Array.from(restored.passed), [false, false, false, false]);
});

test('the shipped model exposes the complete operations and recheck API', () => {
  for (const name of OPERATION_EXPORTS) assert.equal(typeof studio[name], 'function', name);
});

test('all business options produce six scoped tasks per site and a fully working shift', () => {
  for (let profile = 0; profile < studio.menu.length; profile++) {
    for (let activity = 0; activity < 2; activity++) {
      for (let kit = 0; kit < studio.kits.length; kit++) {
        for (let roll = 1; roll <= 6; roll++) {
          const state = fixture(studio, { profile, activity, kit, roll }), view = studio.view(state);
          for (const key of ['a', 'b']) {
            const tasks = studio.shiftTasks(state, key, view);
            assert.deepEqual(Array.from(tasks, task => task.id), ['public', 'team', 'equipment', 'records', 'payroll', 'remote'].map(id => key + '-' + id));
            for (const task of tasks) {
              const inspected = studio.inspectTask(state, view, task);
              assert.equal(task.site, key);
              assert.ok(task.title && task.description && task.goal && task.hints.length, task.id + ' needs student-facing context');
              assert.ok(inspected.count > 0, task.id + ' must exercise real checks');
              assert.equal(inspected.pass, true, JSON.stringify({ profile, activity, kit, roll, task: task.id, failures: Array.from(inspected.checks).filter(check => !check.pass) }));
            }
          }
        }
      }
    }
  }
});

test('changing the selected business activity changes the actual job task, not just a generic caption', () => {
  const first = fixture(studio, { profile: 0, activity: 0, kit: 0 });
  const second = fixture(studio, { profile: 0, activity: 1, kit: 0 });
  const other = fixture(studio, { profile: 4, activity: 0, kit: 0 });
  const a = studio.shiftTasks(first, 'a'), b = studio.shiftTasks(second, 'a'), c = studio.shiftTasks(other, 'a');
  const teamText = tasks => JSON.stringify(tasks.find(task => task.id === 'a-team'));
  assert.notEqual(teamText(a), teamText(b));
  assert.notEqual(teamText(a), teamText(c));
  for (const [state, tasks] of [[first, a], [second, b], [other, c]]) {
    const spec = studio.view(state).spec('a');
    assert.ok(teamText(tasks).includes(spec.app), spec.app + ' should identify the actual work service');
  }
});

test('tasks cover all staff and equipment endpoints, so the final device cannot hide behind a working first device', () => {
  for (let kit = 0; kit < studio.kits.length; kit++) {
    const state = fixture(studio, { kit, roll: 6 });
    const view = studio.view(state);
    for (const [taskId, types] of [['a-team', ['staff', 'mobile']], ['a-equipment', ['gear']]]) {
      const task = studio.shiftTasks(state, 'a', view).find(item => item.id === taskId);
      const endpoints = view.devices('a').filter(id => types.includes(view.ds[id].t));
      assert.ok(endpoints.length > 1);
      const last = endpoints.at(-1), broken = clone(state);
      delete broken.positions[last];
      const inspected = studio.inspectTask(broken, studio.view(broken), task);
      assert.equal(inspected.pass, false, taskId + ' must notice missing ' + last);
      assert.ok(inspected.checks.some(check => !check.pass), taskId + ' must explain the failure');
      const traces = task.checks.filter(check => check.t).map(check => check.t.src);
      for (const id of endpoints) assert.ok(traces.includes(id), taskId + ' must test ' + id);
    }
  }
});

test('expected-deny checks pass for enforced boundaries and fail for unavailable or invalid endpoints', () => {
  const state = fixture(studio), view = studio.view(state);
  const task = studio.shiftTasks(state, 'a', view).find(item => item.id === 'a-public');
  const denied = task.checks.find(check => check.t && check.network === false);
  assert.ok(denied, 'public task must include a negative security test');
  const single = { ...task, checks: [denied] };
  assert.equal(studio.inspectTask(state, view, single).pass, true);
  const missing = clone(state);
  delete missing.positions[denied.t.dst];
  assert.equal(studio.inspectTask(missing, studio.view(missing), single).pass, false);
  const invalid = clone(state);
  invalid.positions[denied.t.dst].host = 300;
  assert.equal(studio.inspectTask(invalid, studio.view(invalid), single).pass, false);
  const duplicate = clone(state), target = duplicate.positions[denied.t.dst];
  const peer = Object.keys(duplicate.positions).find(id => id !== denied.t.dst && duplicate.positions[id].z === target.z);
  assert.ok(peer, 'fixture includes a peer for a duplicate-address check');
  duplicate.positions[peer].host = target.host;
  assert.equal(studio.inspectTask(duplicate, studio.view(duplicate), single).pass, false);
});

test('task results distinguish file permissions from mere network connectivity', () => {
  const state = fixture(studio), view = studio.view(state);
  const task = studio.shiftTasks(state, 'a', view).find(item => item.id === 'a-payroll');
  assert.equal(view.trace({ src: 'astaff_1', dst: 'afile_1', who: 'astaff', f: 'pay' }).yes, true);
  assert.equal(studio.inspectTask(state, view, task).pass, true);
  state.rights['a|astaff|pay'] = 'write';
  const inspected = studio.inspectTask(state, studio.view(state), task);
  assert.equal(inspected.pass, false, 'payroll task must fail when a non-payroll account gains pay access');
});

test('a task must be run on the current design and evidence does not trust a saved pass claim', () => {
  const state = fixture(studio), view = studio.view(state);
  const task = studio.shiftTasks(state, 'a', view).find(item => item.id === 'a-team');
  assert.equal(studio.taskEvidence(state, view, task).status, 'not-run');
  recordOperations(studio, state);
  assert.equal(studio.taskEvidence(state, studio.view(state), task).status, 'passed');
  const broken = clone(state);
  broken.rules = broken.rules.filter(rule => rule.dst !== 'aapp_1');
  broken.day.runs[task.id] = { signature: studio.operationSignature(broken, 'a'), at: '2026-12-06T12:00:00.000Z', pass: true, status: 'passed' };
  const evidence = studio.taskEvidence(broken, studio.view(broken), studio.shiftTasks(broken, 'a').find(item => item.id === task.id));
  assert.equal(evidence.current, true);
  assert.equal(evidence.pass, false);
  assert.equal(evidence.status, 'needs-fix');
});

test('material configuration and business changes stale evidence even if the request still succeeds', () => {
  const base = recordOperations(studio, fixture(studio));
  const modifications = [
    state => { state.positions.astaff_1.host += 50; },
    state => { state.a.activity = '1'; },
    state => { state.a.profile = '4'; },
    state => { state.a.kit = '1'; },
    state => { state.a.job = 'A new job for this employee.'; },
    state => { state.a.app = 'Renamed private work service'; },
    state => { state.forward = 'on'; },
    state => { state.rights['a|owner|records'] = 'write'; },
    state => { state.rules[0].why = 'Updated connection policy rationale.'; },
  ];
  for (const modify of modifications) {
    const state = clone(base), previous = studio.operationSignature(state, 'a');
    modify(state);
    assert.notEqual(studio.operationSignature(state, 'a'), previous);
    const task = studio.shiftTasks(state, 'a').find(item => item.id === 'a-team');
    assert.equal(studio.taskEvidence(state, studio.view(state), task).status, 'stale');
  }
});

test('student names, written explanations and receipts do not stale otherwise current network evidence', () => {
  const state = recordOperations(studio, fixture(studio));
  const previous = studio.operationSignature(state, 'a');
  state.student = { name: 'Different student label', className: 'Another class label' };
  state.day.notes.a = 'A revised explanation of the same unchanged, correctly operating business network.';
  state.reflection = 'A revised incident reflection about screen locking and least privilege.';
  state.day.runs['a-team'].at = '2026-12-06T13:00:00.000Z';
  assert.equal(studio.operationSignature(state, 'a'), previous);
  const task = studio.shiftTasks(state, 'a').find(item => item.id === 'a-team');
  assert.equal(studio.taskEvidence(state, studio.view(state), task).status, 'passed');
});

test('operational issues require all twelve task receipts and both written shift explanations', () => {
  const state = fixture(studio);
  assert.ok(studio.operationalIssues(state, studio.view(state)).length);
  recordOperations(studio, state);
  assert.deepEqual(Array.from(studio.operationalIssues(state, studio.view(state))), []);
  delete state.day.runs['b-equipment'];
  assert.ok(studio.operationalIssues(state, studio.view(state)).length);
  recordOperations(studio, state);
  state.day.notes.a = 'Too short';
  assert.ok(studio.operationalIssues(state, studio.view(state)).length);
});

test('version 4 projects migrate without losing their design or existing prediction evidence', () => {
  const state = fixture(studio);
  state.v = 4;
  delete state.student;
  delete state.day;
  const oldRequest = { src: 'net', dst: 'aweb_1', who: 'none', f: 'pay', mfa: false };
  recordPrediction(studio, state, oldRequest);
  state.passed = [true, true, true, true];
  const before = clone(state), restored = studio.verify(clone(state));
  assert.equal(restored.v, 5);
  for (const key of ['zones', 'positions', 'rules', 'rights']) assert.deepEqual(clone(restored[key]), before[key], key);
  assert.equal(restored.logs.length, 1);
  assert.equal(studio.current(restored, studio.view(restored), restored.logs[0]), true);
  assert.equal(restored.student.name, '');
  assert.deepEqual(Object.keys(restored.day.runs), []);
  assert.deepEqual(Array.from(restored.passed), [true, true, true, false]);
});

test('a completed v5 project survives save, parse, load and teacher recheck', () => {
  const state = completedProject(studio);
  assert.equal(state.v, 5);
  assert.deepEqual(Array.from(state.passed), [true, true, true, true]);
  assert.equal(studio.missions(studio.view(state)).length, 5);
  const saved = JSON.stringify(state), restored = studio.verify(studio.parse(saved));
  assert.deepEqual(Array.from(restored.passed), [true, true, true, true]);
  assert.deepEqual(Array.from(studio.operationalIssues(restored, studio.view(restored))), []);
  for (const key of ['a', 'b']) {
    for (const task of studio.shiftTasks(restored, key)) assert.equal(studio.taskEvidence(restored, studio.view(restored), task).status, 'passed');
  }
});

test('teacher recheck recomputes final flags after missing evidence, weakened permissions or erased explanations', () => {
  const base = completedProject(studio);
  const mutations = [
    state => { delete state.day.runs['a-team']; },
    state => { state.day.notes.b = ''; },
    state => { state.student.name = ''; },
    state => { state.reflection = ''; },
    state => { state.rights['a|astaff|pay'] = 'write'; },
    state => { state.positions.bgear_1.host += 30; },
    state => { state.logs = []; },
  ];
  for (const mutate of mutations) {
    const state = clone(base);
    mutate(state);
    state.passed = [true, true, true, true];
    const checked = studio.verify(state);
    assert.equal(checked.passed[3], false, mutate.toString());
  }
});

test('the operation signature is deterministic across object-key serialization order', () => {
  const state = recordOperations(studio, fixture(studio));
  const before = studio.operationSignature(state, 'a');
  const reordered = clone(state);
  reordered.positions = Object.fromEntries(Object.entries(reordered.positions).reverse());
  reordered.rights = Object.fromEntries(Object.entries(reordered.rights).reverse());
  reordered.a = Object.fromEntries(Object.entries(reordered.a).reverse());
  assert.equal(studio.operationSignature(reordered, 'a'), before);
  for (const task of studio.shiftTasks(reordered, 'a')) assert.equal(studio.taskEvidence(reordered, studio.view(reordered), task).status, 'passed');
});

test('reassessment revokes invalid approval but does not invent a student sign-off', () => {
  const state = completedProject(studio);
  state.passed = [false, false, false, false];
  studio.reassess(state);
  assert.deepEqual(Array.from(state.passed), [false, false, false, false]);
});

test('malformed v5 metadata, receipts and prediction types are rejected before teacher review', () => {
  const base = completedProject(studio);
  const mutations = [
    ['unsupported version', state => { state.v = 6; }],
    ['missing workday state', state => { delete state.day; }],
    ['non-string student name', state => { state.student.name = 123; }],
    ['oversized student name', state => { state.student.name = 'x'.repeat(101); }],
    ['array receipts', state => { state.day.runs = []; }],
    ['unknown task receipt', state => { state.day.runs['a-invented'] = state.day.runs['a-team']; }],
    ['missing run time', state => { delete state.day.runs['a-team'].at; }],
    ['invalid run time', state => { state.day.runs['a-team'].at = 'not a timestamp'; }],
    ['oversized signature', state => { state.day.runs['a-team'].signature = 'x'.repeat(121); }],
    ['non-string explanation', state => { state.day.notes.b = {}; }],
    ['oversized explanation', state => { state.day.notes.a = 'x'.repeat(1601); }],
    ['string MFA flag', state => { state.logs[0].t.mfa = 'false'; }],
    ['string verdict', state => { state.logs[0].out.yes = 'true'; }],
    ['string match flag', state => { state.logs[0].match = 'true'; }],
    ['unknown positioned device', state => { state.positions.unknown_1 = state.positions.astaff_1; }],
    ['invalid connection action', state => { state.rules[0].action = 'execute'; }],
  ];
  for (const [label, mutate] of mutations) {
    const state = clone(base);
    mutate(state);
    assert.throws(() => studio.verify(state), label);
  }
});

test('forged matching-prediction flags are recalculated from the prediction, explanation and actual outcome', () => {
  const base = completedProject(studio);
  const mutations = [
    log => { log.pred = 'A fabricated correct prediction'; },
    log => { log.claim = '   '; },
    log => { log.out.yes = !log.out.yes; },
    log => { log.out.path = 'An invented route'; },
    log => { log.out.why = 'An invented result'; },
  ];
  for (const mutate of mutations) {
    const state = clone(base);
    mutate(state.logs[0]);
    state.logs[0].match = true;
    state.passed = [true, true, true, true];
    const checked = studio.verify(state), task = studio.missions(studio.view(checked))[0];
    assert.equal(studio.completed(checked, studio.view(checked), task.t), false, mutate.toString());
    assert.equal(checked.passed[3], false, mutate.toString());
  }
});

test('a stale receipt remains inspectable after loading but cannot retain final approval', () => {
  const state = completedProject(studio);
  state.day.runs['b-remote'].signature = 'workday-1:old-signature';
  const checked = studio.verify(clone(state));
  const task = studio.shiftTasks(checked, 'b').find(item => item.id === 'b-remote');
  const evidence = studio.taskEvidence(checked, studio.view(checked), task);
  assert.equal(evidence.inspection.pass, true, 'the current design can work even when its execution receipt is old');
  assert.equal(evidence.status, 'stale');
  assert.equal(checked.passed[3], false);
});

test('the save parser removes prototype-related keys and preserves ordinary student text', () => {
  const raw = '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"name":"constructor is a word","safe":{"prototype":{},"value":1}}';
  const parsed = studio.parse(raw);
  assert.equal(Object.hasOwn(parsed, '__proto__'), false);
  assert.equal(Object.hasOwn(parsed, 'constructor'), false);
  assert.equal(Object.hasOwn(parsed.safe, 'prototype'), false);
  assert.equal(parsed.name, 'constructor is a word');
  assert.equal(parsed.safe.value, 1);
  assert.equal({}.polluted, undefined);
});

test('repair navigation reopens ready inventories without bypassing the final handoff gate', () => {
  const app = loadStudio(), blank = app.empty();
  app.runtime.use(blank);
  assert.equal(app.allowed(0), true);
  assert.equal(app.allowed(1), false);
  blank.passed[0] = true;
  assert.equal(app.allowed(1), true);
  assert.equal(app.allowed(2), false);
  const ready = fixture(app);
  ready.passed = [false, false, false, false];
  app.runtime.use(ready, 3, 1);
  for (const stage of [0, 1, 2, 3]) assert.equal(app.allowed(stage), true, 'repair stage ' + stage);
  assert.equal(app.allowed(4), false);
  app.runtime.dispatch('approve');
  assert.equal(app.allowed(4), false, 'inventories alone cannot unlock Canva');
  assert.ok(app.runtime.html('#dialog').includes('Before Canva'));
  const finished = completedProject(app);
  finished.passed = [false, false, false, false];
  app.runtime.use(finished, 3, 3);
  assert.deepEqual(Array.from(app.issues()), []);
  app.runtime.dispatch('approve');
  assert.deepEqual(Array.from(finished.passed), [true, true, true, true]);
  assert.equal(app.runtime.snapshot().num, 4);
  assert.equal(app.allowed(4), true);
});

test('teacher preview context restores the active draft and view even if rendering fails', () => {
  const app = loadStudio(), active = fixture(app), submission = completedProject(app);
  active.h.owner = 'ACTIVE-DRAFT-CHARACTER';
  submission.h.owner = 'REVIEWED-CHARACTER';
  app.runtime.use(active, 2, 3);
  const before = app.runtime.snapshot(), saved = JSON.stringify(active);
  assert.throws(() => app.withReviewProject(submission, () => {
    assert.equal(app.runtime.snapshot().project, submission);
    assert.equal(app.runtime.snapshot().view.site('a'), submission.a.name);
    throw Error('Intentional rendering failure');
  }), /Intentional rendering failure/);
  const after = app.runtime.snapshot();
  assert.equal(after.project, before.project);
  assert.equal(after.view, before.view);
  assert.equal(after.num, before.num);
  assert.equal(after.tab, before.tab);
  assert.equal(JSON.stringify(active), saved);
  assert.equal(app.runtime.storageWriteCount(), 0);
});

test('teacher printing uses the reviewed submission and leaves the active browser draft untouched', () => {
  const app = loadStudio(), active = fixture(app), submitted = completedProject(app);
  active.h.owner = 'ACTIVE-DRAFT-CHARACTER';
  active.student.name = 'ACTIVE-DRAFT-STUDENT';
  submitted.h.owner = 'REVIEWED-CHARACTER';
  submitted.student.name = 'REVIEWED-STUDENT';
  app.runtime.use(active, 1, 2);
  const before = app.runtime.snapshot(), saved = JSON.stringify(active);
  app.teacherLoad(JSON.stringify(submitted));
  assert.ok(app.runtime.html('#dialog').includes('REVIEWED-STUDENT'));
  app.runtime.beforePrint();
  const printed = app.runtime.html('#print');
  assert.ok(printed.includes('REVIEWED-STUDENT'));
  assert.ok(printed.includes('REVIEWED-CHARACTER'));
  assert.equal(printed.includes('ACTIVE-DRAFT-STUDENT'), false);
  assert.equal(app.runtime.snapshot().project, before.project);
  assert.equal(app.runtime.snapshot().view, before.view);
  assert.equal(app.runtime.snapshot().num, before.num);
  assert.equal(app.runtime.snapshot().tab, before.tab);
  assert.equal(JSON.stringify(active), saved);
  assert.equal(app.runtime.storageWriteCount(), 0);
  app.runtime.closeReview();
  app.runtime.beforePrint();
  assert.ok(app.runtime.html('#print').includes('ACTIVE-DRAFT-STUDENT'), 'closing review returns Print to the active draft');
});
