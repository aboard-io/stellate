// Shared formatting helper for the fixture web page and worker. MIT
export function formatLabel(name, count) {
  const clean = String(name || '').trim() || 'untitled';
  return `${clean} (${Math.round(Number(count) || 0)})`;
}

export function joinParts(parts) {
  return parts.filter(Boolean).join(' / ');
}
