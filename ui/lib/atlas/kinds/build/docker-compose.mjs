// Reads Docker Compose YAML files: services, images/builds, ports, dependencies, volumes, networks. MIT
import { parseYaml } from '../shared/yaml.mjs';
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** Format a service's image or build source cleanly.
 * @param {any} svc
 * @returns {string} */
function sourceOf(svc) {
  if (typeof svc.image === 'string' && clean(svc.image)) return clean(svc.image);
  if (typeof svc.build === 'string' && clean(svc.build)) return 'build ' + clean(svc.build);
  if (svc.build && typeof svc.build === 'object') {
    const ctx = typeof svc.build.context === 'string' ? clean(svc.build.context) : '.';
    const df = typeof svc.build.dockerfile === 'string' ? ` (${clean(svc.build.dockerfile)})` : '';
    return 'build ' + ctx + df;
  }
  return '';
}

/** Format a service's published ports cleanly.
 * @param {any} ports
 * @returns {string} */
function portsOf(ports) {
  if (!Array.isArray(ports)) return '';
  return ports
    .map(p => {
      if (typeof p === 'string' || typeof p === 'number') return String(p);
      if (p && typeof p === 'object') {
        const pub = p.published !== undefined ? String(p.published) : '';
        const tgt = p.target !== undefined ? String(p.target) : '';
        return pub && tgt ? `${pub}:${tgt}` : (tgt || pub);
      }
      return '';
    })
    .filter(Boolean)
    .join(', ');
}

/** Format a service's depends_on entries cleanly.
 * @param {any} dep
 * @returns {string} */
function dependsOf(dep) {
  if (Array.isArray(dep)) return dep.map(String).join(', ');
  if (dep && typeof dep === 'object') return Object.keys(dep).join(', ');
  return '';
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const doc = parseYaml(text);
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return null;
  if (!doc.services || typeof doc.services !== 'object' || Array.isArray(doc.services)) return null;

  const entries = Object.entries(doc.services).filter(([, s]) => s && typeof s === 'object');
  if (!entries.length) return null;

  const volumes = doc.volumes && typeof doc.volumes === 'object' ? Object.keys(doc.volumes) : [];
  const networks = doc.networks && typeof doc.networks === 'object' ? Object.keys(doc.networks) : [];

  const title = typeof doc.name === 'string' && clean(doc.name) ? clean(doc.name) : name;
  /** @type {Array<[string, string]>} */
  const facts = [['Services', count(entries.length, 'service')]];
  if (volumes.length) facts.push(['Volumes', count(volumes.length, 'volume')]);
  if (networks.length) facts.push(['Networks', count(networks.length, 'network')]);
  if (typeof doc.version === 'string' || typeof doc.version === 'number') {
    facts.push(['Format', String(doc.version)]);
  }

  const rows = entries.map(([svcName, svc]) => [
    clean(svcName),
    clip(sourceOf(svc), 48),
    clip(portsOf(svc.ports), 36),
    clip(dependsOf(svc.depends_on), 40)
  ]);

  /** @type {any[]} */
  const parts = [];
  const tbl = compactTable(['Service', 'Image or build', 'Ports', 'Depends on'], rows);
  if (tbl) parts.push({ name: 'Services', table: tbl });
  if (volumes.length) parts.push({ name: 'Volumes', list: volumes.map(clean) });
  if (networks.length) parts.push({ name: 'Networks', list: networks.map(clean) });

  return { name: title, facts, parts };
}
