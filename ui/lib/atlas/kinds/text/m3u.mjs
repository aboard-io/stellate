// Reads M3U and M3U8 playlists (ordinary audio/video playlists and HLS stream manifests). MIT
import { before, clean, clip, compactTable, count, formatDuration, formatNum } from '../shared/util.mjs';

/** @import { Fact, Match, Read, Words } from '../shared/util.mjs' */

/** Parse key=value attributes on an HLS tag line.
 * @param {string} raw
 * @returns {Words<'RESOLUTION' | 'BANDWIDTH' | 'CODECS'>} */
function parseHlsAttrs(raw) {
  /** @type {Words<never>} */
  const out = {};
  const rx = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g;
  /** @type {Match<1 | 2> | null} */
  let m;
  while ((m = /** @type {Match<1 | 2> | null} */ (rx.exec(raw))) !== null) {
    out[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return out;
}

/** Format HLS bandwidth in Mbps or kbps.
 * @param {string} raw
 * @returns {string} */
function fmtBitrate(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1000000) return `${formatNum(n / 1000000, 1)} Mbps`;
  return `${Math.round(n / 1000)} kbps`;
}

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  let playlistTitle = '';
  let isExtended = false;
  let hlsVersion = '';
  let targetDuration = '';
  let isHlsMaster = false;
  let isHlsMedia = false;

  /** @type {string[][]} */
  const streams = [];
  /** @type {Array<{ title: string, dur: number, uri: string }>} */
  const tracks = [];
  /** @type {ReturnType<typeof parseHlsAttrs> | null} */
  let pendingStream = null;
  /** @type {{ title: string, dur: number } | null} */
  let pendingTrack = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line === '#EXTM3U') {
      isExtended = true;
      continue;
    }
    if (line.startsWith('#PLAYLIST:')) {
      playlistTitle = clean(line.slice(10));
      continue;
    }
    if (line.startsWith('#EXT-X-VERSION:')) {
      hlsVersion = clean(line.slice(15));
      continue;
    }
    if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      targetDuration = clean(line.slice(22)) + 's';
      isHlsMedia = true;
      continue;
    }
    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      isHlsMaster = true;
      pendingStream = parseHlsAttrs(line.slice(18));
      continue;
    }
    if (line.startsWith('#EXTINF:')) {
      isExtended = true;
      const body = line.slice(8);
      const comma = body.indexOf(',');
      const durNum = Number(comma >= 0 ? before(body.slice(0, comma), ' ') : body);
      const title = comma >= 0 ? clean(body.slice(comma + 1)) : '';
      pendingTrack = { title, dur: Number.isFinite(durNum) && durNum > 0 ? durNum : 0 };
      continue;
    }
    if (line.startsWith('#')) continue;

    if (pendingStream) {
      streams.push([
        pendingStream.RESOLUTION || '',
        fmtBitrate(pendingStream.BANDWIDTH || ''),
        clip(pendingStream.CODECS || '', 36),
        clip(line, 56)
      ]);
      pendingStream = null;
      continue;
    }
    const baseName = line.split('/').pop() || line;
    if (pendingTrack) {
      tracks.push({ title: pendingTrack.title || baseName, dur: pendingTrack.dur, uri: line });
      pendingTrack = null;
    } else if (isExtended || /\.(mp3|flac|wav|ogg|m4a|aac|opus|mp4|ts|m4s|m3u8)$/i.test(line)) {
      tracks.push({ title: baseName, dur: 0, uri: line });
    }
  }

  if (!streams.length && !tracks.length) return null;

  if (isHlsMaster && streams.length) {
    /** @type {Fact[]} */
    const facts = [
      ['Format', 'HLS master'],
      ['Streams', count(streams.length, 'variant')]
    ];
    if (hlsVersion) facts.push(['Version', 'v' + hlsVersion]);
    const tbl = compactTable(['Resolution', 'Bitrate', 'Codecs', 'Playlist'], streams);
    return { name: playlistTitle || name, facts, parts: tbl ? [{ name: 'Streams', table: tbl }] : [] };
  }

  const totalSec = tracks.reduce((a, t) => a + t.dur, 0);
  /** @type {Fact[]} */
  const facts = [
    ['Format', isHlsMedia ? 'HLS media' : (isExtended ? 'Extended M3U' : 'M3U')],
    [isHlsMedia ? 'Segments' : 'Tracks', count(tracks.length, isHlsMedia ? 'segment' : 'track')]
  ];
  if (totalSec > 0) facts.push(['Total time', formatDuration(totalSec)]);
  if (targetDuration) facts.push(['Segment length', targetDuration]);
  if (hlsVersion) facts.push(['Version', 'v' + hlsVersion]);

  const rows = tracks.map((t, idx) => [
    String(idx + 1),
    clip(t.title, 56),
    t.dur > 0 ? formatDuration(t.dur) : '',
    t.uri !== t.title ? clip(t.uri, 48) : ''
  ]);
  const tbl = compactTable(
    ['#', isHlsMedia ? 'Segment' : 'Title', 'Length', 'Location'],
    rows,
    [true, false, true, false]
  );

  return {
    name: playlistTitle || name,
    facts,
    parts: tbl ? [{ name: isHlsMedia ? 'Segments' : 'Tracks', table: tbl }] : []
  };
}
