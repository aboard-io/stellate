// S88Host.use({encoder}) for Node hosts. The caller owns the FFmpeg installation.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function encoder({w, h, fps, rate, scale = 1}) {
  if (![w,h,scale].every(x => Number.isSafeInteger(x) && x > 0) ||
      ![25,30].includes(fps) || rate !== 48000) return {why:'Unsupported movie dimensions or clock'};
  const dir = mkdtempSync(join(tmpdir(), 'stellate-'));
  const file = join(dir, 'movie.webm');
  const picture = join(dir, 'picture.webm'), audio = join(dir, 'audio.webm');
  let error, frames = 0, samples = 0, closed = false;
  const fail = e => { error ??= e; };
  // Independent inputs avoid deadlock when either codec buffers several frames.
  function stream(args) {
    const proc = spawn('ffmpeg', ['-nostdin','-v','error',...args], {stdio:['pipe','ignore','pipe']});
    let diagnostic = '', pending;
    proc.stderr.on('data', b => { diagnostic = (diagnostic+b).slice(-2048); });
    proc.on('error', fail);
    proc.stdin.on('error', fail);
    const finished = new Promise(resolve => proc.once('close', code => {
      if (code !== 0) error = new Error(diagnostic || error?.message || 'FFmpeg stopped');
      resolve();
    }));
    return {
      write(bytes) {
        if (closed || error) throw error || new Error('Encoder closed');
        pending = new Promise(resolve => proc.stdin.write(bytes, e => { if (e) fail(e); resolve(); }));
      },
      ready: () => pending,
      end() { proc.stdin.end(); return finished; },
      close() { proc.stdin.destroy(); if (proc.exitCode === null) proc.kill('SIGKILL'); }
    };
  }
  const video = stream(['-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,'-framerate',String(fps),'-i','-',
    '-vf',`scale=${w*scale}:${h*scale}:flags=neighbor`,'-pix_fmt','yuva420p',
    '-c:v','libvpx-vp9','-deadline','realtime','-cpu-used','5','-b:v','3M','-g',String(fps*2),picture]);
  const sound = stream(['-f','f32le','-ar',String(rate),'-ac','2','-i','-','-c:a','libopus','-b:a','160k',audio]);
  function close() {
    if (closed) return;
    closed = true;
    video.close(); sound.close();
    rmSync(dir, {recursive:true, force:true});
  }
  return {
    kind:'WEBM VP9 + OPUS',
    frame(rgba,k) {
      if (k !== frames || rgba.byteLength !== w*h*4) throw new Error('Invalid RGBA frame');
      video.write(Buffer.from(rgba));
      frames++;
    },
    audio(l,r) {
      if (l.length !== r.length) throw new Error('Stereo block length mismatch');
      const b = Buffer.allocUnsafe(l.length*8);
      for (let i=0; i<l.length; ++i) {
        b.writeFloatLE(l[i], i*8);
        b.writeFloatLE(r[i], i*8+4);
      }
      sound.write(b);
      samples += l.length;
    },
    async ready() {
      await Promise.all([video.ready(), sound.ready()]);
      if (error) throw error;
    },
    async end(ms) {
      try {
        if (!frames || samples*fps !== frames*rate || Math.abs(ms-frames*1000/fps)>1)
          throw new Error('Picture and sound lengths disagree');
        await Promise.all([video.end(),sound.end()]);
        if (error) throw error;
        execFileSync('ffmpeg',['-nostdin','-v','error','-copyts','-i',picture,'-i',audio,'-c','copy',file]);
        const packets = Number(execFileSync('ffprobe',['-v','error','-select_streams','a','-count_packets',
          '-show_entries','stream=nb_read_packets','-of','csv=p=0',file]));
        return {bytes:readFileSync(file), mime:'video/webm', ext:'webm', frames, packets};
      } finally { close(); }
    },
    close
  };
}
