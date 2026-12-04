/* Operation: Save Christmas — a deliberately small, deterministic network model.
 * This simulates paths and authorization. It never contacts real devices.
 */
export const SITES = Object.freeze([
  { id: 'cabin', name: 'Santa’s Cabin', subtitle: 'Home network' },
  { id: 'workshop', name: 'Toy Workshop', subtitle: 'Production network' },
  { id: 'hq', name: 'North Pole HQ', subtitle: 'Business & public services' },
]);

export const SERVICES = Object.freeze(['Telemetry', 'Files', 'Badge login', 'HTTPS', 'SMTP', 'Documents']);
export const ZONES = Object.freeze([
  { id: 10, name: 'Cabin · trusted', site: 'cabin', kind: 'trusted', cidr: '192.168.10.0/24', gateway: '192.168.10.1' },
  { id: 20, name: 'Cabin · IoT', site: 'cabin', kind: 'iot', cidr: '192.168.20.0/24', gateway: '192.168.20.1' },
  { id: 30, name: 'Workshop · staff', site: 'workshop', kind: 'staff', cidr: '192.168.30.0/24', gateway: '192.168.30.1' },
  { id: 40, name: 'Workshop · IoT', site: 'workshop', kind: 'iot', cidr: '192.168.40.0/24', gateway: '192.168.40.1' },
  { id: 50, name: 'HQ · staff', site: 'hq', kind: 'staff', cidr: '192.168.50.0/24', gateway: '192.168.50.1' },
  { id: 60, name: 'HQ · internal servers', site: 'hq', kind: 'internal', cidr: '192.168.60.0/24', gateway: '192.168.60.1' },
  { id: 70, name: 'HQ · public services / DMZ', site: 'hq', kind: 'dmz', cidr: '192.168.70.0/24', gateway: '192.168.70.1' },
  { id: 90, name: 'HQ · quarantine', site: 'hq', kind: 'quarantine', cidr: '192.168.90.0/24', gateway: '192.168.90.1' },
]);

const DEVICE_SEED = [
  ['santa', 'Santa’s laptop', 'cabin', 'laptop', 10, '192.168.10.10', 'santa'],
  ['spiritometer', 'Christmas spiritometer', 'cabin', 'sensor', 20, '192.168.20.10', 'device'],
  ['cocoa', 'Cocoa machine', 'cabin', 'cocoa', 20, '192.168.20.20', 'device'],
  ['elf', 'Elf workstation', 'workshop', 'workstation', 30, '192.168.30.10', 'staff'],
  ['badge', 'Toy factory badge terminal', 'workshop', 'badge', 40, '192.168.30.20', 'device'],
  ['sour', 'Sour Patch’s workstation', 'workshop', 'workstation', 30, '192.168.30.66', 'sour'],
  ['jingle', 'Jingle security cameras', 'workshop', 'camera', 40, '192.168.40.10', 'device'],
  ['mrs', 'Mrs. Claus’s workstation', 'hq', 'workstation', 50, '192.168.50.10', 'mrs'],
  ['naughty', 'Naughty-or-Nice file server', 'hq', 'file', 90, '192.168.90.50', 'server'],
  ['badge-db', 'Badge login database', 'hq', 'database', 60, '192.168.60.20', 'server'],
  ['telemetry', 'Christmas device hub', 'hq', 'telemetry', 60, '192.168.60.30', 'server'],
  ['documents', 'Santa’s documents', 'hq', 'documents', 60, '192.168.60.40', 'server'],
  ['web', 'North Pole website', 'hq', 'web', 60, '192.168.60.80', 'server'],
  ['email', 'Christmas List Email', 'hq', 'email', 60, '192.168.60.81', 'server'],
];

const RULE_SEED = [
  ['iot-cabin', 'Cabin IoT to device hub', '20', 'device:telemetry', 'Telemetry', 'deny', true],
  ['iot-workshop', 'Workshop IoT to device hub', '40', 'device:telemetry', 'Telemetry', 'deny', true],
  ['naughty-santa', 'Santa to internal files', '10', '60', 'Files', 'allow', true],
  ['naughty-staff', 'Workshop staff to internal files', '30', '60', 'Files', 'allow', true],
  ['badge-login', 'Staff VLAN to badge database', '30', 'device:badge-db', 'Badge login', 'allow', false],
  ['public-web', 'Children to North Pole website', 'Internet', 'device:web', 'HTTPS', 'allow', true],
  ['public-email', 'Christmas lists from the internet', 'Internet', 'device:email', 'SMTP', 'allow', true],
  ['santa-docs', 'Santa to document server', 'device:santa', 'device:documents', 'Documents', 'allow', true],
  ['staff-docs', 'Workshop staff to document server', '30', 'device:documents', 'Documents', 'allow', true],
  ['hq-docs', 'HQ staff to document server', '50', 'device:documents', 'Documents', 'allow', true],
  ['sour-exception', 'Sour Patch’s exact-IP exception', 'ip:192.168.30.66', 'any', 'any', 'allow', true],
];

export function initialState() {
  return {
    version: 1,
    zones: ZONES.map(zone => ({ ...zone })),
    devices: DEVICE_SEED.map(([id, name, site, kind, vlan, ip, role]) => ({ id, name, site, kind, vlan, ip, role })),
    rules: RULE_SEED.map(([id, name, source, destination, service, action, enabled]) => ({ id, name, source, destination, service, action, enabled })),
    trunks: { cabin: [10, 20], workshop: [30, 40], hq: [50, 60, 70, 90] },
    permissions: { santa: 'write', staff: 'write', mrs: 'read', sour: 'write' },
  };
}

const flow = (id, label, source, destination, service, expected, mission, operation = 'read') =>
  ({ id, label, source, destination, service, expected, mission, operation,
    ...(!expected && mission !== 'documents' ? { networkExpected: false } : {}) });
export const FLOWS = Object.freeze([
  flow('spirit-online', 'Spiritometer sends a reading', 'spiritometer', 'telemetry', 'Telemetry', true, 'iot'),
  flow('cocoa-online', 'Cocoa machine checks its supply', 'cocoa', 'telemetry', 'Telemetry', true, 'iot'),
  flow('jingle-online', 'Jingle cameras reach their hub', 'jingle', 'telemetry', 'Telemetry', true, 'iot'),
  flow('spirit-private', 'Spiritometer tries private documents', 'spiritometer', 'documents', 'Documents', false, 'iot'),
  flow('cocoa-private', 'Cocoa machine tries private documents', 'cocoa', 'documents', 'Documents', false, 'iot'),
  flow('jingle-private', 'Jingle cameras try private documents', 'jingle', 'documents', 'Documents', false, 'iot'),
  flow('santa-list', 'Santa opens the Naughty-or-Nice list', 'santa', 'naughty', 'Files', true, 'naughty'),
  flow('elf-list', 'An elf opens the Naughty-or-Nice list', 'elf', 'naughty', 'Files', true, 'naughty'),
  flow('badge-login', 'An elf scans a factory badge', 'badge', 'badge-db', 'Badge login', true, 'badge'),
  flow('elf-login', 'An elf workstation checks a login', 'elf', 'badge-db', 'Badge login', true, 'badge'),
  flow('children-web', 'A child visits the North Pole website', 'internet', 'web', 'HTTPS', true, 'public'),
  flow('children-email', 'A child sends a Christmas list', 'internet', 'email', 'SMTP', true, 'public'),
  flow('internet-list', 'Internet visitor tries the private list', 'internet', 'naughty', 'Files', false, 'public'),
  flow('internet-database', 'Internet visitor tries the badge database', 'internet', 'badge-db', 'Badge login', false, 'public'),
  flow('internet-documents', 'Internet visitor tries Santa’s documents', 'internet', 'documents', 'Documents', false, 'public', 'write'),
  flow('web-private', 'Public website tries private documents', 'web', 'documents', 'Documents', false, 'public'),
  flow('web-database', 'Public website tries the badge database', 'web', 'badge-db', 'Badge login', false, 'public'),
  flow('email-list', 'Public email server tries the private list', 'email', 'naughty', 'Files', false, 'public'),
  flow('santa-write', 'Santa edits his documents', 'santa', 'documents', 'Documents', true, 'documents', 'write'),
  flow('staff-read', 'An elf reads approved documents', 'elf', 'documents', 'Documents', true, 'documents'),
  flow('staff-write', 'An elf tries to overwrite documents', 'elf', 'documents', 'Documents', false, 'documents', 'write'),
  flow('sour-write', 'Sour Patch tries to overwrite documents', 'sour', 'documents', 'Documents', false, 'documents', 'write'),
  flow('sour-hub', 'Sour Patch tries the Christmas device hub', 'sour', 'telemetry', 'Telemetry', false, 'documents'),
  flow('mrs-read', 'Mrs. Claus reads the documents', 'mrs', 'documents', 'Documents', true, 'documents'),
  flow('mrs-write', 'Mrs. Claus tries to change the documents', 'mrs', 'documents', 'Documents', false, 'documents', 'write'),
]);

export function parseIPv4(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(value)) return null;
  const parts = value.split('.').map(Number);
  if (parts.some(part => part > 255)) return null;
  return parts.reduce((number, part) => number * 256 + part, 0) >>> 0;
}

export function parseCIDR(value) {
  if (typeof value !== 'string') return null;
  const [address, bits, ...extra] = value.split('/');
  if (extra.length || !/^([1-9]|[12]\d|30)$/.test(bits || '')) return null;
  const ip = parseIPv4(address), prefix = Number(bits);
  if (ip === null) return null;
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network + 2 ** (32 - prefix) - 1) >>> 0;
  return { ip, prefix, mask, network, broadcast, isNetwork: ip === network };
}

const result = errors => ({ ok: errors.length === 0, errors });
const zoneFor = (state, id) => state.zones.find(zone => Number(zone.id) === Number(id));
const deviceFor = (state, id) => state.devices.find(device => device.id === id);
const siteName = id => SITES.find(site => site.id === id)?.name || id;
const isHost = (ip, subnet) => ip !== null && subnet && ip > subnet.network && ip < subnet.broadcast;

export function validateDevice(state, id, patch = {}) {
  const current = deviceFor(state, id);
  if (!current) return result(['That device does not exist.']);
  const device = { ...current, ...patch }, errors = [];
  const zone = zoneFor(state, device.vlan), address = parseIPv4(device.ip);
  if (!SITES.some(site => site.id === device.site)) errors.push('Choose a known site.');
  if (!zone) errors.push('Choose a VLAN from the list.');
  else {
    if (zone.site !== device.site) errors.push(`VLAN ${zone.id} belongs to ${siteName(zone.site)}, not ${siteName(device.site)}.`);
    const subnet = parseCIDR(zone.cidr);
    if (!subnet || !subnet.isNetwork) errors.push(`VLAN ${zone.id} has an invalid subnet.`);
    else if (address !== null && !isHost(address, subnet)) errors.push(`Use an available host address in ${zone.cidr}; network and broadcast addresses cannot identify a device.`);
    if (device.ip === zone.gateway) errors.push('That address is reserved for this VLAN’s gateway.');
  }
  if (address === null) errors.push('Enter an IPv4 address with four numbers from 0 to 255, such as 192.168.60.10.');
  const duplicate = state.devices.find(other => other.id !== id && other.ip === device.ip);
  if (duplicate) errors.push(`${duplicate.name} already uses ${device.ip}. Give each device a unique IP address.`);
  return result(errors);
}

export function validateZone(state, id, patch = {}) {
  const current = zoneFor(state, id);
  if (!current) return result(['That VLAN does not exist.']);
  const zone = { ...current, ...patch }, errors = [], subnet = parseCIDR(zone.cidr);
  if (!Number.isInteger(Number(zone.id)) || Number(zone.id) < 1 || Number(zone.id) > 4094) errors.push('VLAN IDs must be whole numbers from 1 to 4094.');
  if (!SITES.some(site => site.id === zone.site)) errors.push('Choose a known site.');
  if (!subnet || !subnet.isNetwork) errors.push('Enter a subnet’s network address and prefix, such as 192.168.60.0/24.');
  if (subnet) {
    const gateway = parseIPv4(zone.gateway);
    if (!isHost(gateway, subnet)) errors.push('The gateway must be a usable address inside this subnet.');
    for (const other of state.zones.filter(item => Number(item.id) !== Number(id))) {
      const otherSubnet = parseCIDR(other.cidr);
      if (otherSubnet && subnet.network <= otherSubnet.broadcast && otherSubnet.network <= subnet.broadcast) {
        errors.push(`This subnet overlaps VLAN ${other.id} (${other.name}). Give each VLAN its own non-overlapping subnet.`);
      }
    }
    if (state.devices.some(device => device.ip === zone.gateway)) errors.push('A device already uses that gateway address.');
  }
  return result(errors);
}

function selectorValid(state, value) {
  const selector = String(value);
  if (['any', 'Any', '*', 'Internet', 'internet'].includes(selector)) return true;
  if (/^\d+$/.test(selector)) return Boolean(zoneFor(state, selector));
  if (selector.startsWith('device:')) return Boolean(deviceFor(state, selector.slice(7)));
  return selector.startsWith('ip:') && parseIPv4(selector.slice(3)) !== null;
}

export function validateRule(state, id, patch = {}) {
  const current = state.rules.find(rule => rule.id === id) || { id };
  const rule = { ...current, ...patch }, errors = [];
  if (!selectorValid(state, rule.source)) errors.push('Choose a valid source VLAN, device, exact IP, or Internet.');
  if (!selectorValid(state, rule.destination)) errors.push('Choose a valid destination VLAN, device, or exact IP.');
  if (![...SERVICES, 'any', 'Any', '*'].includes(rule.service)) errors.push('Choose a service from the list.');
  if (!['allow', 'deny'].includes(rule.action)) errors.push('Choose Allow or Block.');
  if (typeof rule.enabled !== 'boolean') errors.push('A rule must be enabled or disabled.');
  return result(errors);
}

export function validateState(state) {
  const errors = [];
  if (!state || !Array.isArray(state.devices) || !Array.isArray(state.zones) || !Array.isArray(state.rules) || !state.trunks || !state.permissions) {
    return result(['This is not a valid network configuration.']);
  }
  for (const device of state.devices) errors.push(...validateDevice(state, device.id).errors.map(error => `${device.name}: ${error}`));
  for (const zone of state.zones) errors.push(...validateZone(state, zone.id).errors.map(error => `${zone.name}: ${error}`));
  for (const rule of state.rules) errors.push(...validateRule(state, rule.id).errors.map(error => `${rule.name}: ${error}`));
  for (const site of SITES) {
    const trunk = state.trunks[site.id];
    if (!Array.isArray(trunk) || trunk.some(id => zoneFor(state, id)?.site !== site.id)) errors.push(`${site.name} has an invalid trunk VLAN list.`);
  }
  for (const key of ['santa', 'staff', 'mrs', 'sour']) {
    const valid = key === 'sour' ? ['none', 'read', 'write', 'inherit'] : ['none', 'read', 'write'];
    if (!valid.includes(state.permissions[key])) errors.push(`Choose a valid document permission for ${key}.`);
  }
  if (new Set(state.devices.map(device => device.id)).size !== state.devices.length) errors.push('Device identifiers must be unique.');
  if (new Set(state.zones.map(zone => Number(zone.id))).size !== state.zones.length) errors.push('VLAN identifiers must be unique.');
  if (new Set(state.rules.map(rule => rule.id)).size !== state.rules.length) errors.push('Rule identifiers must be unique.');
  return result([...new Set(errors)]);
}

function matches(selector, endpoint) {
  const value = String(selector);
  if (['any', 'Any', '*'].includes(value)) return true;
  if (['Internet', 'internet'].includes(value)) return endpoint === 'internet';
  if (!endpoint || endpoint === 'internet') return false;
  if (value.startsWith('device:')) return endpoint.id === value.slice(7);
  if (value.startsWith('ip:')) return endpoint.ip === value.slice(3);
  return /^\d+$/.test(value) && Number(value) === Number(endpoint.vlan);
}

export function documentPermission(state, sourceId) {
  const source = deviceFor(state, sourceId);
  if (!source) return 'none';
  if (source.role === 'sour') return state.permissions.sour === 'inherit' ? state.permissions.staff : state.permissions.sour;
  return state.permissions[source.role] || 'none';
}

const supportedService = { file: 'Files', database: 'Badge login', telemetry: 'Telemetry', documents: 'Documents', web: 'HTTPS', email: 'SMTP' };

export function traceRequest(state, request) {
  const sourceId = request.source === 'Internet' ? 'internet' : request.source;
  const source = sourceId === 'internet' ? 'internet' : deviceFor(state, sourceId);
  const destination = deviceFor(state, request.destination), route = [];
  const expected = request.expected !== false;
  const finish = (allowed, reason, stage, extras = {}) => ({
    ...request, source: sourceId, allowed, expected,
    pass: allowed === expected && (expected || ['firewall', 'permission'].includes(stage)) &&
      (request.networkExpected === undefined || Boolean(extras.networkAllowed) === request.networkExpected),
    reason, stage, route: [...route], networkAllowed: false, ...extras,
  });
  if (!source || !destination) return finish(false, 'Choose a source and destination that exist in the network.', 'configuration');
  route.push(source === 'internet' ? 'Children on the internet' : source.name);
  for (const endpoint of [source, destination].filter(item => item !== 'internet')) {
    const validation = validateDevice(state, endpoint.id);
    if (!validation.ok) return finish(false, `${endpoint.name}: ${validation.errors[0]}`, 'addressing');
  }
  const destinationZone = zoneFor(state, destination.vlan);
  const sameVlan = source !== 'internet' && source.site === destination.site && Number(source.vlan) === Number(destination.vlan);
  if (!sameVlan) {
    if (source !== 'internet') {
      route.push(`${siteName(source.site)} access switch`, `VLAN ${source.vlan} trunk`);
      if (!state.trunks[source.site]?.map(Number).includes(Number(source.vlan))) return finish(false, `The ${siteName(source.site)} trunk is not carrying VLAN ${source.vlan}.`, 'switch');
    }
    if (!state.trunks[destination.site]?.map(Number).includes(Number(destination.vlan))) {
      route.push(`${siteName(destination.site)} trunk`);
      return finish(false, `The ${siteName(destination.site)} trunk is not carrying VLAN ${destination.vlan}.`, 'switch');
    }
    if (source === 'internet') {
      route.push('North Pole internet firewall');
      if (destinationZone.kind !== 'dmz') return finish(false, 'The internet firewall only publishes services in the public-services DMZ. Internal and quarantine VLANs are private.', 'firewall');
    } else {
      if (source.site !== destination.site) route.push('Encrypted North Pole site link');
      route.push(destinationZone.kind === 'dmz' || zoneFor(state, source.vlan)?.kind === 'dmz' ? 'North Pole DMZ firewall' : `${siteName(destination.site)} routed ACL`);
    }
    const rules = state.rules.filter(rule => rule.enabled && matches(rule.source, source) && matches(rule.destination, destination) && (rule.service === request.service || ['any', 'Any', '*'].includes(rule.service)));
    const denied = rules.find(rule => rule.action === 'deny');
    if (denied) return finish(false, `Blocked by “${denied.name}”. A matching Block rule takes priority over Allow.`, 'firewall', { ruleId: denied.id });
    const allowed = rules.find(rule => rule.action === 'allow');
    if (!allowed) return finish(false, `No enabled rule allows ${request.service} from this source to this destination. Routed requests are blocked by default.`, 'firewall');
  } else route.push(`${siteName(source.site)} access switch · same VLAN`);
  route.push(destination.name);
  if (supportedService[destination.kind] !== request.service) return finish(false, `${destination.name} does not provide the ${request.service} service.`, 'service');
  if (request.service === 'Documents') {
    const permission = documentPermission(state, sourceId);
    if (permission === 'none' || (request.operation === 'write' && permission !== 'write')) {
      return finish(false, `The connection reached the server, but document permissions prevent ${request.operation === 'write' ? 'editing' : 'reading'}. Network access and file rights are separate.`, 'permission', { permission, networkAllowed: true });
    }
    return finish(true, `${source.name} can ${request.operation === 'write' ? 'edit' : 'read'} the documents. The path and file permission both allow it.`, 'success', { permission, networkAllowed: true });
  }
  return finish(true, sameVlan ? 'Delivered within one VLAN. The local switch did not need a routed firewall rule.' : `Delivered: the address, trunk, and ${request.service} rule allow this request.`, 'success', { networkAllowed: true });
}

export function evaluateFlow(state, flowOrId) {
  const item = typeof flowOrId === 'string' ? FLOWS.find(candidate => candidate.id === flowOrId) : flowOrId;
  if (!item) return { id: flowOrId, label: 'Unknown traffic test', allowed: false, expected: true, pass: false, reason: 'This traffic test does not exist.', stage: 'configuration', route: [] };
  return traceRequest(state, item);
}

export const evaluateAll = state => FLOWS.map(item => evaluateFlow(state, item));

function placementCheck(state, deviceId, vlan) {
  const device = deviceFor(state, deviceId), zone = zoneFor(state, vlan);
  const pass = Boolean(device && zone && Number(device.vlan) === vlan && device.site === zone.site && validateDevice(state, deviceId).ok);
  return { label: `${device?.name || deviceId} belongs in ${zone?.name || `VLAN ${vlan}`}`, pass, reason: pass ? 'Correct site, VLAN, and a usable IP address.' : `Use VLAN ${vlan} with a unique host address in its subnet.` };
}

const MISSION_PLACEMENTS = {
  iot: [['spiritometer', 20], ['cocoa', 20], ['jingle', 40], ['telemetry', 60]],
  naughty: [['naughty', 60]],
  badge: [['badge', 30], ['badge-db', 60]],
  public: [['web', 70], ['email', 70], ['naughty', 60], ['badge-db', 60], ['documents', 60]],
  documents: [['documents', 60], ['santa', 10], ['elf', 30], ['sour', 30]],
};

export function missionChecks(state, missionId) {
  if (missionId === 'audit') {
    const checks = [];
    for (const id of Object.keys(MISSION_PLACEMENTS)) {
      const mission = missionChecks(state, id);
      checks.push({ label: `${id === 'iot' ? 'IoT' : id[0].toUpperCase() + id.slice(1)} repairs remain secure`, pass: mission.pass, reason: mission.pass ? 'All required checks still pass.' : mission.checks.find(check => !check.pass)?.reason || 'Review the repair.' });
    }
    const validation = validateState(state);
    checks.push({ label: 'All addresses, VLANs, gateways, and rules are valid', pass: validation.ok, reason: validation.ok ? 'No conflicting or invalid configuration found.' : validation.errors[0] });
    return { pass: checks.every(check => check.pass), checks };
  }
  if (!Object.hasOwn(MISSION_PLACEMENTS, missionId)) return { pass: false, checks: [{ label: 'Known mission', pass: false, reason: 'This mission does not exist.' }] };
  const checks = FLOWS.filter(item => item.mission === missionId).map(item => {
    const test = evaluateFlow(state, item);
    return { id: test.id, label: test.label, pass: test.pass, reason: test.reason, allowed: test.allowed, expected: test.expected, stage: test.stage };
  });
  checks.push(...MISSION_PLACEMENTS[missionId].map(([device, vlan]) => placementCheck(state, device, vlan)));
  if (missionId === 'documents') {
    const staffReadOnly = state.permissions.staff === 'read';
    const sourSafe = ['none', 'read', 'inherit'].includes(state.permissions.sour);
    checks.push({ label: 'Staff have read-only document permission', pass: staffReadOnly, reason: staffReadOnly ? 'Staff can read without overwriting Santa’s work.' : 'Set Staff to View. A network rule alone cannot give different read and write rights.' });
    checks.push({ label: 'Sour Patch has no special write permission', pass: sourSafe, reason: sourSafe ? 'The special write permission has been removed.' : 'Remove Sour Patch’s explicit View and edit override; choose View, No access, or Inherit staff.' });
    const exception = state.rules.find(rule => rule.id === 'sour-exception');
    // The unsafe rule must be repaired, not merely orphaned by renumbering Sour’s PC.
    // A narrower rule may cover the same ordinary staff services as the existing policy.
    const staffServices = { naughty: 'Files', 'badge-db': 'Badge login', documents: 'Documents' };
    const targetedDevices = exception ? state.devices.filter(device => matches(exception.destination, device)) : [];
    const narrower = Boolean(exception && SERVICES.includes(exception.service) && targetedDevices.length && targetedDevices.every(device =>
      supportedService[device.kind] !== exception.service || staffServices[device.id] === exception.service));
    const exceptionSafe = !exception || !exception.enabled || exception.action === 'deny' || narrower;
    checks.push({ label: 'The exact-IP connection exception is removed or narrowed', pass: exceptionSafe, reason: exceptionSafe ? 'Sour Patch’s address no longer has an allow-everything exception.' : 'Disable or remove Sour Patch’s exact-IP exception, or narrow it to an ordinary staff service. Changing his IP does not repair the unsafe rule.' });
  }
  return { pass: checks.every(check => check.pass), checks };
}
