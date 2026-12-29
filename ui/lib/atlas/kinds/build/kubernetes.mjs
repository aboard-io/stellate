// Reads Kubernetes YAML manifests (one or many resources): kind, name, images, ports, limits. MIT
import { parseYamlDocs } from '../shared/yaml.mjs';
import { clean, clip, compactTable, count, isList, isNames, namesIn, under } from '../shared/util.mjs';

/** @import { Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** @typedef {Fields<'apiVersion' | 'kind' | 'metadata' | 'spec' | 'data' | 'stringData' | 'items'>} Resource */
/** @typedef {Fields<'containers' | 'initContainers'>} PodSpec */

/** Extract pod spec from any Kubernetes workload resource.
 * @param {Resource} doc
 * @returns {PodSpec | null} */
function podSpecOf(doc) {
  const pod = under(doc.spec, 'template', 'spec');
  const jobPod = under(doc.spec, 'jobTemplate', 'spec', 'template', 'spec');
  for (const spec of [doc.spec, pod, jobPod]) {
    if (isList(under(spec, 'containers'))) return namesIn(spec);
  }
  return null;
}

/** Format container resource requests/limits cleanly.
 * @param {Data | undefined} res
 * @returns {string} */
function formatLimits(res) {
  /** @type {Fields<'cpu' | 'memory'> | null} */
  const lim = namesIn(under(res, 'limits'));
  /** @type {Fields<'cpu' | 'memory'> | null} */
  const req = namesIn(under(res, 'requests'));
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

/** A value in words, and nothing for one that is not there.
 * @param {Data | undefined} v
 * @returns {string} */
function textOf(v) {
  return v === undefined ? '' : String(v);
}

/** Format container ports list.
 * @param {Data | undefined} ports
 * @returns {string} */
function formatContainerPorts(ports) {
  if (!isList(ports)) return '';
  return ports
    .map(p => textOf(under(p, 'containerPort')))
    .filter(Boolean)
    .join(', ');
}

/** The names of what a ConfigMap or a Secret holds, never the values.
 * @param {Resource} doc
 * @returns {string[]} */
function keysOf(doc) {
  return [...Object.keys(namesIn(doc.data) || {}), ...Object.keys(namesIn(doc.stringData) || {})];
}

/** Summarize a single resource's key detail.
 * @param {Resource} doc
 * @returns {string} */
function resourceSummary(doc) {
  const kind = String(doc.kind || '');
  /** @type {Fields<'replicas' | 'schedule' | 'type' | 'ports' | 'rules'>} */
  const spec = namesIn(doc.spec) || {};
  if (typeof spec.replicas === 'number') return count(spec.replicas, 'replica');
  if (kind === 'CronJob' && typeof spec.schedule === 'string') return spec.schedule;
  if (kind === 'Service') {
    const type = typeof spec.type === 'string' ? spec.type : 'ClusterIP';
    const ports = isList(spec.ports)
      ? spec.ports.map(p => textOf(under(p, 'port'))).filter(Boolean).join(', ')
      : '';
    return ports ? `${type}, port ${ports}` : type;
  }
  if (kind === 'Ingress' && isList(spec.rules)) {
    const hosts = spec.rules.map(r => String(under(r, 'host') || '')).filter(Boolean);
    return hosts.length ? hosts.join(', ') : count(spec.rules.length, 'rule');
  }
  if (kind === 'ConfigMap' || kind === 'Secret') {
    const total = keysOf(doc).length;
    return total ? count(total, 'key') : '';
  }
  if (kind === 'PersistentVolumeClaim') {
    return String(under(doc.spec, 'resources', 'requests', 'storage') || '');
  }
  return '';
}

/** @type {Read} */
export function read({ text, name }) {
  const docs = parseYamlDocs(text);
  if (!docs) return null;

  /** @type {Resource[]} */
  const items = [];
  for (const held of docs) {
    if (!isNames(held)) continue;
    /** @type {Resource} */
    const doc = held;
    if (doc.kind === 'List' && isList(doc.items)) {
      for (const item of doc.items) {
        /** @type {Resource | null} */
        const it = namesIn(item);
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
    const kind = clean(String(doc.kind));
    /** @type {Fields<'name' | 'namespace'>} */
    const meta = namesIn(doc.metadata) || {};
    const resName = typeof meta.name === 'string' ? clean(meta.name) : kind;
    const ns = typeof meta.namespace === 'string' ? clean(meta.namespace) : '';
    kinds.add(kind);
    if (ns) namespaces.add(ns);
    resourceRows.push([kind, resName, ns, clip(resourceSummary(doc), 56)]);

    const pod = podSpecOf(doc);
    if (pod) {
      const list = [pod.initContainers, pod.containers].flatMap(l => (isList(l) ? l : []));
      for (const held of list) {
        /** @type {Fields<'name' | 'image' | 'ports' | 'resources'> | null} */
        const c = namesIn(held);
        if (!c) continue;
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

    const ports = under(doc.spec, 'ports');
    if (kind === 'Service' && isList(ports)) {
      for (const held of ports) {
        /** @type {Fields<'port' | 'targetPort' | 'protocol'> | null} */
        const p = namesIn(held);
        if (!p) continue;
        servicePortRows.push([
          resName,
          textOf(p.port),
          textOf(p.targetPort),
          typeof p.protocol === 'string' ? p.protocol : 'TCP'
        ]);
      }
    }

    // For ConfigMaps and Secrets list key names only, never secret values.
    if (kind === 'ConfigMap' || kind === 'Secret') {
      for (const k of keysOf(doc)) configKeys.push(`${resName}: ${clean(k)}`);
    }
  }

  const [only, another] = resourceRows;
  const title = only && !another ? `${only[1]} (${only[0]})` : name;

  /** @type {Fact[]} */
  const facts = [];
  facts.push(['Resources', count(items.length, 'resource')]);
  facts.push(['Kinds', [...kinds].join(', ')]);
  if (namespaces.size) facts.push(['Namespace', [...namespaces].join(', ')]);
  if (images.size) facts.push(['Images', count(images.size, 'image')]);
  const replicas = under(items[0]?.spec, 'replicas');
  if (items.length === 1 && typeof replicas === 'number') facts.push(['Replicas', String(replicas)]);

  /** @type {Part[]} */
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
