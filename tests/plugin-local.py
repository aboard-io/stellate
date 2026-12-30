"""Exercise the local installer only inside a fresh home in the build tree."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(dir=root / 'build', prefix='pretend-home-') as tmp:
    def run(action, ok=True):
        result = subprocess.run([sys.executable, root / 'tools/user-plugins.py', action],
                                env=dict(os.environ, HOME=tmp), capture_output=True, text=True)
        assert (result.returncode == 0) == ok, (action, result.stderr)

    base = Path(tmp) / 'Library/Audio/Plug-Ins'
    clap = base / 'CLAP/Stellate.clap'
    vst = base / 'VST3/Stellate.vst3'
    au = base / 'Components/Stellate.component'
    base.mkdir(parents=True)
    neighbor = base / 'keep'
    neighbor.write_bytes(b'keep')
    au.parent.symlink_to(base)
    run('lay', False)
    au.parent.unlink()
    au.parent.mkdir()
    au.write_bytes(b'mine')
    run('lay', False)
    assert au.read_bytes() == b'mine' and not clap.exists()
    au.unlink()
    au.symlink_to(neighbor)
    run('lay', False)
    au.unlink()
    run('lay')
    run('lay', False)
    for path in [clap, vst, au]:
        subprocess.run(['codesign', '--verify', '--strict', path], check=True)
    receipt = base / '.stellate-local.json'
    prior = base / 'prior'
    receipt.rename(prior)
    receipt.write_bytes(prior.read_bytes())
    run('lift', False)
    assert clap.exists() and receipt.is_file()
    receipt.unlink()
    prior.rename(receipt)
    extra = au / 'other'
    extra.touch()
    run('lift', False)
    assert extra.exists() and clap.exists() and vst.exists()
    extra.unlink()
    plist = vst / 'Contents/Info.plist'
    original = plist.read_bytes()
    plist.write_bytes(b'changed')
    run('lift', False)
    assert plist.read_bytes() == b'changed' and clap.exists()
    held = base / 'original'
    plist.rename(held)
    plist.write_bytes(original)
    run('lift', False)
    plist.unlink()
    held.rename(plist)
    plist.write_bytes(original)
    run('lift')
    run('lift', False)
    assert not any(p.exists() for p in [clap, vst, au, base / '.stellate-local.json'])
    assert neighbor.read_bytes() == b'keep'
    assert sorted(p.name for p in base.iterdir()) == ['CLAP', 'Components', 'VST3', 'keep']
    print('Local lay and lift passed in a pretend home')

# Tiny stand-ins let us stop the actual process in a copy, on publication
# and part-way through removal without touching an installed plug-in.
with tempfile.TemporaryDirectory(dir=root / 'build', prefix='pretend-home-') as tmp:
    base = Path(tmp) / 'Library/Audio/Plug-Ins'
    source = Path(tmp) / 'built'
    receipt = base / '.stellate-local.json'
    for kind, ext in [('CLAP', 'clap'), ('VST3', 'vst3'), ('AU', 'component')]:
        folder = source / kind / ('Stellate.' + ext) / 'Contents/MacOS'
        folder.mkdir(parents=True)
        (folder / 'Stellate').write_bytes(b'ours')
        (folder / 'other').write_bytes(b'ours too')

    def attempt(action, stop='', code=0):
        script = """
import os, sys, runpy
from pathlib import Path
m = runpy.run_path('tools/user-plugins.py')['run'].__globals__
m['SOURCE'] = Path.home() / 'built'
stop = sys.argv[1]
def audit(event, args):
    if stop == 'copy' and event == 'shutil.copyfile':
        os._exit(43)
    if stop == 'remove' and event == 'os.remove' and len(os.listdir(args[1])) == 1:
        os._exit(43)
sys.addaudithook(audit)
if stop == 'write':
    m['json'].dump = lambda *a, **k: os._exit(43)
if stop == 'swap':
    tree = m['tree']
    def swap(name, parent=None, saved=None, remove=False):
        if remove and name == 'Stellate.clap':
            contents = m['BASE'] / 'CLAP/Stellate.clap/Contents'
            held = Path.home() / 'held'
            contents.rename(held)
            contents.symlink_to(held)
        return tree(name, parent, saved, remove)
    m['tree'] = swap
if stop in ('publish', 'foreign'):
    publish = m['publish']
    def once(src, dest):
        if stop == 'foreign' and dest.suffix == '.clap':
            dest.mkdir()
        publish(src, dest)
        if dest.suffix == '.clap':
            os._exit(43)
    m['publish'] = once
m['run'](sys.argv[2])
"""
        result = subprocess.run([sys.executable, '-I', '-c', script, stop, action],
                                env=dict(os.environ, HOME=tmp), capture_output=True, text=True)
        assert result.returncode == code, result.stderr

    base.mkdir(parents=True)
    blocked = base / 'VST3'
    blocked.write_bytes(b'mine')
    attempt('lay', 'copy', 1)  # refuse even before staging
    attempt('lay', code=1)
    assert list(base.iterdir()) == [blocked] and blocked.read_bytes() == b'mine'
    blocked.unlink()
    attempt('lay', 'publish', 43)
    if blocked.exists():
        blocked.rmdir()
    blocked.write_bytes(b'mine')
    attempt('lift')
    assert not receipt.exists() and not list(base.glob('*/Stellate.*'))
    assert blocked.read_bytes() == b'mine'
    blocked.unlink()
    print('Blocked format folder refused before staging and skipped on lift')

    for step in ['copy', 'write', 'publish', 'remove']:
        attempt('lay', step, 0 if step == 'remove' else 43)
        if step == 'remove':
            attempt('lift', step, 43)
        if receipt.exists():
            assert receipt.stat().st_size, step
            attempt('lift')
        assert not receipt.exists() and not list(base.glob('*/Stellate.*')), step
    print('Interrupted copy, receipt, publication and removal recovered')

    attempt('lay', 'foreign', 1)
    clap = base / 'CLAP/Stellate.clap'
    attempt('lift', code=1)
    assert clap.is_dir() and not list(clap.iterdir())
    clap.rmdir()
    attempt('lift')
    attempt('lay')
    attempt('lift', 'swap', 1)
    held = Path(tmp) / 'held'
    assert (held / 'MacOS/Stellate').read_bytes() == b'ours'
    (clap / 'Contents').unlink()
    held.rename(clap / 'Contents')
    attempt('lift')
    print('Refused a foreign destination and a directory swap during lift')
