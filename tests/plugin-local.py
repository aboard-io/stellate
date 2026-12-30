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
