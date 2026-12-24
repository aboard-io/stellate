// Reads Kubernetes YAML manifests (one or many resources): kind, name, images, ports, limits. MIT
import { parseYamlDocs } from '../shared/yaml.mjs';
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** Extract pod spec from any Kubernetes workload resource.
 * @param {any} doc
 * @returns {any} */
function podSpecOf(doc) {
  const spec = doc.spec;
  if (!spec || typeof spec !== 'object') return null;
  if (Array.isArray(spec.containers)) return spec;
  if (spec.template && spec.template.spec && Array.isArray(spec.template.spec.containers)) {
    return spec.template.spec;
  }
  if (spec.jobTemplate && spec.jobTemplate.spec && spec.jobTemplate.spec.template) {
    const inner = spec.jobTemplate.spec.template.spec;
    if (inner && Array.isArray(inner.containers)) return inner;
  }
  return null;
}

/** Format container resource requests/limits cleanly.
 * @param {any} res
 * @returns {string} */
function formatLimits(res) {
  if (!res || typeof res !== 'object') return '';
  const lim = res.limits && typeof res.limits === 'object' ? res.limits : null;
  const req = res.requests && typeof res.requests === 'object' ? res.requests : null;
  /** @type {string[]} */
  const bits = [];
  if (lim) {
    if (lim.cpu) bits.push(`${lim.cpu} CPU`);
    if (lim.memory) bits.push(`${lim.memory} mem`);
  } else if (req) {
    if (req.cpu) bits.push(`req ${req.cpu} CPU`);
    if (req.memory) bits.push(`req ${req.memory} mem`);
  }
  return bits.join(', ');
}

/** Format container ports list.
 * @param {any} ports
 * @returns {string} */
function formatContainerPorts(ports) {
  if (!Array.isArray(ports)) return '';
  return ports
    .map(p => (p && p.containerPort !== undefined ? String(p.containerPort) : ''))
    .filter(Boolean)
    .join(', ');
}

/** Summarize a single resource's key detail.
 * @param {any} doc
 * @returns {string} */
function resourceSummary(doc) {
  const kind = String(doc.kind || '');
  const spec = doc.spec && typeof doc.spec === 'object' ? doc.spec : {};
  if (typeof spec.replicas === 'number') return count(spec.replicas, 'replica');
  if (kind === 'CronJob' && typeof spec.schedule === 'string') return spec.schedule;
  if (kind === 'Service') {
    const type = typeof spec.type === 'string' ? spec.type : 'ClusterIP';
    const ports = Array.isArray(spec.ports)
      ? spec.ports.map(p => (p && p.port !== undefined ? String(p.port) : '')).filter(Boolean).join(', ')
      : '';
    return ports ? `${type}, port ${ports}` : type;
  }
  if (kind === 'Ingress' && Array.isArray(spec.rules)) {
    const hosts = spec.rules.map(r => (r && r.host ? String(r.host) : '')).filter(Boolean);
    return hosts.length ? hosts.join(', ') : count(spec.rules.length, 'rule');
  }
  if (kind === 'ConfigMap' || kind === 'Secret') {
    const data = doc.data && typeof doc.data === 'object' ? Object.keys(doc.data) : [];
    const sdata = doc.stringData && typeof doc.stringData === 'object' ? Object.keys(doc.stringData) : [];
    const total = data.length + sdata.length;
    return total ? count(total, 'key') : '';
  }
  if (kind === 'PersistentVolumeClaim' && spec.resources && spec.resources.requests) {
    return spec.resources.requests.storage ? String(spec.resources.requests.storage) : '';
  }
  return '';
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const docs = parseYamlDocs(text);
  if (!docs) return null;

  /** @type {any[]} */
  const items = [];
  for (const doc of docs) {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) continue;
    if (doc.kind === 'List' && Array.isArray(doc.items)) {
      for (const it of doc.items) {
        if (it && typeof it.apiVersion === 'string' && typeof it.kind === 'string') items.push(it);
      }
      continue;
    }
    if (typeof doc.apiVersion === 'string' && typeof doc.kind === 'string') {
      items.push(doc);
    }
  }
  if (!items.length) return null;

  /** @type {Set<string>} */
  const namespaces = new Set();
  /** @type {Set<string>} */
  const kinds = new Set();
  /** @type {Set<string>} */
  const images = new Set();
  /** @type {string[][]} */
  const resourceRows = [];
  /** @type {string[][]} */
  const containerRows = [];
  /** @type {string[][]} */
  const servicePortRows = [];
  /** @type {string[]} */
  const configKeys = [];

  for (const doc of items) {
    const kind = clean(doc.kind);
    const meta = doc.metadata && typeof doc.metadata === 'object' ? doc.metadata : {};
    const resName = typeof meta.name === 'string' ? clean(meta.name) : kind;
    const ns = typeof meta.namespace === 'string' ? clean(meta.namespace) : '';
    kinds.add(kind);
    if (ns) namespaces.add(ns);
    resourceRows.push([kind, resName, ns, clip(resourceSummary(doc), 56)]);

    const pod = podSpecOf(doc);
    if (pod) {
      const list = [...(Array.isArray(pod.initContainers) ? pod.initContainers : []), ...pod.containers];
      for (const c of list) {
        if (!c || typeof c !== 'object') continue;
        const img = typeof c.image === 'string' ? clean(c.image) : '';
        if (img) images.add(img);
        containerRows.push([
          resName,
          clean(String(c.name || 'container')),
          clip(img, 56),
          formatContainerPorts(c.ports),
          formatLimits(c.resources)
        ]);
      }
    }

    if (kind === 'Service' && doc.spec && Array.isArray(doc.spec.ports)) {
      for (const p of doc.spec.ports) {
        if (!p || typeof p !== 'object') continue;
        servicePortRows.push([
          resName,
          p.port !== undefined ? String(p.port) : '',
          p.targetPort !== undefined ? String(p.targetPort) : '',
          typeof p.protocol === 'string' ? p.protocol : 'TCP'
        ]);
      }
    }

    // For ConfigMaps and Secrets list key names only, never secret values.
    if (kind === 'ConfigMap' || kind === 'Secret') {
      const keys = [
        ...(doc.data && typeof doc.data === 'object' ? Object.keys(doc.data) : []),
        ...(doc.stringData && typeof doc.stringData === 'object' ? Object.keys(doc.stringData) : [])
      ];
      for (const k of keys) configKeys.push(`${resName}: ${clean(k)}`);
    }
  }

  const title = items.length === 1
    ? `${resourceRows[0][1]} (${resourceRows[0][0]})`
    : name;

  /** @type {Array<[string, string]>} */
  const facts = [];
  facts.push(['Resources', count(items.length, 'resource')]);
  facts.push(['Kinds', [...kinds].join(', ')]);
  if (namespaces.size) facts.push(['Namespace', [...namespaces].join(', ')]);
  if (images.size) facts.push(['Images', count(images.size, 'image')]);
  if (items.length === 1 && items[0].spec && typeof items[0].spec.replicas === 'number') {
    facts.push(['Replicas', String(items[0].spec.replicas)]);
  }

  /** @type {any[]} */
  const parts = [];
  const resTbl = compactTable(['Kind', 'Name', 'Namespace', 'Details'], resourceRows);
  if (resTbl) parts.push({ name: 'Resources', table: resTbl });
  const conTbl = compactTable(['Resource', 'Container', 'Image', 'Ports', 'Limits'], containerRows);
  if (conTbl) parts.push({ name: 'Containers', table: conTbl });
  const portTbl = compactTable(['Service', 'Port', 'Target', 'Protocol'], servicePortRows);
  if (portTbl) parts.push({ name: 'Service ports', table: portTbl });
  if (configKeys.length) parts.push({ name: 'Config keys', list: configKeys });

  return { name: title, facts, parts };
}
