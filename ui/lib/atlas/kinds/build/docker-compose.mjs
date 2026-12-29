// Reads Docker Compose YAML files: services, images/builds, ports, dependencies, volumes, networks. MIT
import { parseYaml } from '../shared/yaml.mjs';
import { clean, clip, compactTable, count, isList, isNames, namesIn, under } from '../shared/util.mjs';

/** @import { Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** @typedef {Fields<'image' | 'build' | 'ports' | 'depends_on'>} Service */

/** Format a service's image or build source cleanly.
 * @param {Service} svc
 * @returns {string} */
function sourceOf(svc) {
  if (typeof svc.image === 'string' && clean(svc.image)) return clean(svc.image);
  if (typeof svc.build === 'string' && clean(svc.build)) return 'build ' + clean(svc.build);
  /** @type {Fields<'context' | 'dockerfile'> | null} */
  const build = namesIn(svc.build);
  if (build) {
    const ctx = typeof build.context === 'string' ? clean(build.context) : '.';
    const df = typeof build.dockerfile === 'string' ? ` (${clean(build.dockerfile)})` : '';
    return 'build ' + ctx + df;
  }
  return '';
}

/** Format a service's published ports cleanly.
 * @param {Data | undefined} ports
 * @returns {string} */
function portsOf(ports) {
  if (!isList(ports)) return '';
  return ports
    .map(p => {
      if (typeof p === 'string' || typeof p === 'number') return String(p);
      const published = under(p, 'published');
      const target = under(p, 'target');
      const pub = published !== undefined ? String(published) : '';
      const tgt = target !== undefined ? String(target) : '';
      return pub && tgt ? `${pub}:${tgt}` : (tgt || pub);
    })
    .filter(Boolean)
    .join(', ');
}

/** Format a service's depends_on entries cleanly.
 * @param {Data | undefined} dep
 * @returns {string} */
function dependsOf(dep) {
  if (isList(dep)) return dep.map(String).join(', ');
  return Object.keys(namesIn(dep) || {}).join(', ');
}

/** @type {Read} */
export function read({ text, name }) {
  const got = parseYaml(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'services' | 'volumes' | 'networks' | 'name' | 'version'>} */
  const doc = got;
  if (!isNames(doc.services)) return null;

  /** @type {Array<[string, Service]>} */
  const entries = Object.entries(doc.services).flatMap(([id, held]) => {
    const svc = namesIn(held);
    return svc ? [[id, svc]] : [];
  });
  if (!entries.length) return null;

  const volumes = Object.keys(namesIn(doc.volumes) || {});
  const networks = Object.keys(namesIn(doc.networks) || {});

  const title = typeof doc.name === 'string' && clean(doc.name) ? clean(doc.name) : name;
  /** @type {Fact[]} */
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

  /** @type {Part[]} */
  const parts = [];
  const tbl = compactTable(['Service', 'Image or build', 'Ports', 'Depends on'], rows);
  if (tbl) parts.push({ name: 'Services', table: tbl });
  if (volumes.length) parts.push({ name: 'Volumes', list: volumes.map(clean) });
  if (networks.length) parts.push({ name: 'Networks', list: networks.map(clean) });

  return { name: title, facts, parts };
}
