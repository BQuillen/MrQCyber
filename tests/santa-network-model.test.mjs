import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialState, FLOWS, parseIPv4, parseCIDR, validateDevice, validateZone,
  validateRule, validateState, evaluateFlow, evaluateAll, missionChecks, traceRequest,
} from '../learn/santa-network/model.mjs';

const device = (state, id) => state.devices.find(item => item.id === id);
const rule = (state, id) => state.rules.find(item => item.id === id);
const zone = (state, id) => state.zones.find(item => item.id === id);

function repaired() {
  const state = initialState();
  rule(state, 'iot-cabin').action = 'allow';
  rule(state, 'iot-workshop').action = 'allow';
  rule(state, 'badge-login').enabled = true;
  rule(state, 'sour-exception').enabled = false;
  device(state, 'badge').vlan = 30;
  Object.assign(device(state, 'naughty'), { vlan: 60, ip: '192.168.60.10' });
  Object.assign(device(state, 'web'), { vlan: 70, ip: '192.168.70.10' });
  Object.assign(device(state, 'email'), { vlan: 70, ip: '192.168.70.20' });
  Object.assign(state.permissions, { staff: 'read', sour: 'inherit' });
  return state;
}

test('each requested sabotage starts broken, while unauthorized writes initially succeed', () => {
  const state = initialState();
  for (const id of ['iot', 'naughty', 'badge', 'public', 'documents', 'audit']) assert.equal(missionChecks(state, id).pass, false, id);
  assert.equal(evaluateFlow(state, 'sour-write').allowed, true);
  assert.equal(evaluateFlow(state, 'staff-write').allowed, true);
  assert.equal(evaluateFlow(state, 'sour-hub').allowed, true);
  assert.equal(evaluateFlow(state, 'spirit-online').stage, 'firewall');
  assert.equal(evaluateFlow(state, 'badge-login').stage, 'addressing');
  assert.equal(evaluateFlow(state, 'children-web').stage, 'firewall');
  assert.equal(evaluateFlow(state, 'web-database').allowed, true, 'the misplaced public server is dangerously on the database VLAN');
});

test('a fully repaired network passes positive and negative traffic checks and the complete audit', () => {
  const state = repaired();
  assert.equal(validateState(state).ok, true);
  assert.equal(evaluateAll(state).length, FLOWS.length);
  for (const result of evaluateAll(state)) assert.equal(result.pass, true, `${result.id}: ${result.reason}`);
  for (const id of ['iot', 'naughty', 'badge', 'public', 'documents', 'audit']) assert.equal(missionChecks(state, id).pass, true, id);
  const attack = evaluateFlow(state, 'sour-write');
  assert.equal(attack.allowed, false);
  assert.equal(attack.pass, true, 'an expected denial earns success');
  assert.equal(attack.stage, 'permission');
  assert.equal(attack.networkAllowed, true, 'document read/write is separate from network reachability');
});

test('repairing one fault does not silently repair another or freeze past success', () => {
  const state = initialState();
  rule(state, 'iot-cabin').action = 'allow';
  rule(state, 'iot-workshop').action = 'allow';
  assert.equal(missionChecks(state, 'iot').pass, true);
  assert.equal(missionChecks(state, 'naughty').pass, false);
  rule(state, 'iot-workshop').enabled = false;
  assert.equal(missionChecks(state, 'iot').pass, false);
});

test('valid alternative host addresses and subnet addressing schemes are accepted', () => {
  const state = repaired();
  device(state, 'naughty').ip = '192.168.60.77';
  device(state, 'web').ip = '192.168.70.105';
  assert.equal(missionChecks(state, 'audit').pass, true);
  Object.assign(zone(state, 60), { cidr: '10.60.0.0/24', gateway: '10.60.0.1' });
  state.devices.filter(item => item.vlan === 60).forEach(item => { item.ip = `10.60.0.${item.ip.split('.').at(-1)}`; });
  assert.equal(missionChecks(state, 'audit').pass, true, 'the answer is not a hardcoded last octet or prefix');
});

test('IPv4 and CIDR parsing rejects malformed or ambiguous addresses', () => {
  for (const ip of ['192.168.0', '256.1.1.1', '192.168.01.2', '192.168.-1.2', ' 192.168.1.2', '1.2.3.4.5', '', null]) assert.equal(parseIPv4(ip), null, String(ip));
  assert.equal(parseIPv4('192.168.60.10'), 3232250890);
  assert.equal(parseCIDR('192.168.60.0/24').isNetwork, true);
  assert.equal(parseCIDR('192.168.60.10/24').isNetwork, false);
  for (const cidr of ['192.168.60.0', '192.168.60.0/32', '192.168.60.0/0', '192.168.60.0/24/1']) assert.equal(parseCIDR(cidr), null, cidr);
});

test('device configuration rejects mismatched subnets, reserved addresses, duplicate IPs and wrong sites', () => {
  const state = repaired();
  for (const ip of ['192.168.70.10', '192.168.60.0', '192.168.60.255', '192.168.60.1', '192.168.60.20', '999.2.3.4']) {
    assert.equal(validateDevice(state, 'naughty', { ip }).ok, false, ip);
  }
  assert.equal(validateDevice(state, 'naughty', { vlan: 10, ip: '192.168.10.23' }).ok, false);
  assert.equal(validateDevice(state, 'naughty', { vlan: 999 }).ok, false);
  assert.equal(validateDevice(state, 'naughty', { ip: '192.168.60.222' }).ok, true);
});

test('subnet editing rejects overlaps and unusable or occupied gateways', () => {
  const state = repaired();
  for (const patch of [
    { cidr: '192.168.60.16/24' },
    { cidr: '192.168.0.0/16', gateway: '192.168.0.1' },
    { gateway: '192.168.60.255' },
    { gateway: '192.168.60.0' },
    { gateway: '192.168.70.1' },
    { gateway: '192.168.60.10' },
  ]) assert.equal(validateZone(state, 60, patch).ok, false, JSON.stringify(patch));
  assert.equal(validateZone(state, 60, { cidr: '10.60.0.0/24', gateway: '10.60.0.1' }).ok, true);
});

test('trunk VLAN membership controls routed paths and can cause a previously repaired mission to fail', () => {
  const state = repaired();
  state.trunks.cabin = [10];
  assert.equal(evaluateFlow(state, 'spirit-online').stage, 'switch');
  assert.equal(missionChecks(state, 'iot').pass, false);
  state.trunks.cabin.push(20);
  state.trunks.hq = [50, 70, 90];
  assert.equal(evaluateFlow(state, 'santa-list').stage, 'switch');
  assert.equal(missionChecks(state, 'audit').pass, false);
});

test('a matching block beats allow; disabled rules have no effect', () => {
  const state = repaired();
  state.rules.push({ id: 'extra-block', name: 'Block test', source: '20', destination: 'device:telemetry', service: 'Telemetry', action: 'deny', enabled: true });
  assert.equal(evaluateFlow(state, 'spirit-online').allowed, false);
  state.rules.at(-1).enabled = false;
  assert.equal(evaluateFlow(state, 'spirit-online').allowed, true);
});

test('same-VLAN traffic stays on the switch and bypasses routed ACLs, but still obeys file permissions', () => {
  const state = repaired();
  Object.assign(device(state, 'elf'), { site: 'hq', vlan: 60, ip: '192.168.60.100' });
  state.rules = [];
  state.trunks.hq = [];
  assert.equal(evaluateFlow(state, 'elf-list').allowed, true);
  assert.equal(evaluateFlow(state, 'staff-read').allowed, true);
  assert.equal(evaluateFlow(state, 'staff-write').allowed, false);
  assert.equal(evaluateFlow(state, 'staff-write').stage, 'permission');
  assert.equal(missionChecks(state, 'audit').pass, false, 'moving an employee into the server VLAN is not a valid repair');
});

test('public services must be in the DMZ even when an allow rule exists', () => {
  const state = repaired();
  Object.assign(device(state, 'web'), { vlan: 60, ip: '192.168.60.80' });
  assert.equal(evaluateFlow(state, 'children-web').allowed, false);
  assert.equal(evaluateFlow(state, 'children-web').stage, 'firewall');
  assert.equal(missionChecks(state, 'public').pass, false);
});

test('allow-everything is rejected by isolation checks even when document permissions stop an application request', () => {
  const state = repaired();
  state.rules.push({ id: 'unsafe', name: 'Allow everything', source: 'any', destination: 'any', service: 'any', action: 'allow', enabled: true });
  const iot = evaluateFlow(state, 'spirit-private');
  assert.equal(iot.allowed, false);
  assert.equal(iot.networkAllowed, true);
  assert.equal(iot.pass, false, 'an IoT device must not reach the private server in the first place');
  assert.equal(evaluateFlow(state, 'web-database').allowed, true);
  assert.equal(missionChecks(state, 'iot').pass, false);
  assert.equal(missionChecks(state, 'public').pass, false);
  assert.equal(missionChecks(state, 'audit').pass, false);
});

test('Sour Patch’s direct write override cannot be hidden by blocking only his workstation', () => {
  const state = repaired();
  state.permissions.sour = 'write';
  state.rules.push({ id: 'sour-block', name: 'Sour workstation block', source: 'ip:192.168.30.66', destination: 'device:documents', service: 'Documents', action: 'deny', enabled: true });
  assert.equal(evaluateFlow(state, 'sour-write').allowed, false);
  assert.equal(missionChecks(state, 'documents').pass, false, 'the dangerous file override must also be removed');
  state.permissions.sour = 'none';
  assert.equal(missionChecks(state, 'documents').pass, true);
  device(state, 'sour').ip = '192.168.30.67';
  assert.equal(evaluateFlow(state, 'sour-write').stage, 'permission', 'exact-IP rules stop matching after an address change');
});

test('rule validation and ad-hoc tracing support endpoint, VLAN and exact-IP selectors', () => {
  const state = repaired();
  assert.equal(validateRule(state, 'new', { source: 'ip:192.168.30.66', destination: '60', service: 'Documents', enabled: true, action: 'deny' }).ok, true);
  assert.equal(validateRule(state, 'new', { source: 'ip:999.2.3.4', destination: 'bogus', service: 'Unknown', enabled: true, action: 'allow' }).ok, false);
  const trace = traceRequest(state, { source: 'santa', destination: 'documents', service: 'Documents', operation: 'write', expected: true });
  assert.equal(trace.allowed, true);
  assert.ok(trace.route.some(hop => hop.includes('site link')));
  assert.equal(evaluateFlow(state, 'missing').pass, false);
  assert.equal(missionChecks(state, 'missing').pass, false);
});

test('the exact-IP allow-everything exception must be repaired, not just orphaned by changing Sour’s IP', () => {
  const state = repaired();
  rule(state, 'sour-exception').enabled = true;
  assert.equal(evaluateFlow(state, 'sour-hub').allowed, true);
  assert.equal(missionChecks(state, 'documents').pass, false);
  device(state, 'sour').ip = '192.168.30.67';
  assert.equal(evaluateFlow(state, 'sour-hub').allowed, false);
  assert.equal(missionChecks(state, 'documents').pass, false, 'the unsafe exception remains configured');
  Object.assign(rule(state, 'sour-exception'), { destination: 'device:documents', service: 'Documents' });
  assert.equal(missionChecks(state, 'documents').pass, true, 'a properly narrowed ordinary staff service is acceptable');
});

test('broken endpoints, addressing and trunk outages cannot masquerade as successful security blocks', () => {
  const state = repaired();
  device(state, 'sour').ip = '192.168.99.66';
  assert.equal(evaluateFlow(state, 'sour-write').allowed, false);
  assert.equal(evaluateFlow(state, 'sour-write').pass, false);
  device(state, 'sour').ip = '192.168.30.66';
  state.trunks.workshop = [40];
  assert.equal(evaluateFlow(state, 'sour-hub').pass, false);
  state.trunks.workshop.push(30);
  device(state, 'documents').ip = 'broken';
  assert.equal(evaluateFlow(state, 'spirit-private').pass, false);
});
