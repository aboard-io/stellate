#!/usr/bin/env python3
"""Lay or lift a private build in this user's plug-in folders. No privileges needed."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import sys

SOURCE = Path(__file__).resolve().parents[1] / 'build/native/Stellate_artefacts/Release'
BASE = Path(os.environ['HOME']) / 'Library/Audio/Plug-Ins'
FORMATS = [('CLAP', 'CLAP', 'clap'), ('VST3', 'VST3', 'vst3'), ('AU', 'Components', 'component')]
RECEIPT = BASE / '.stellate-local.json'


def receipt_id():
    info = RECEIPT.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError('Expected a regular local receipt')
    return [info.st_dev, info.st_ino]


def inventory(path):
    """Record identities too. A new file with identical bytes is somebody else's."""
    info = path.lstat()
    identity = [info.st_dev, info.st_ino, info.st_mode]
    if stat.S_ISDIR(info.st_mode):
        return identity + [{child.name: inventory(child) for child in path.iterdir()}]
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError(f'Unexpected link or special file at {path}')
    return identity + [hashlib.sha256(path.read_bytes()).hexdigest()]


def remove(path, record):
    children = record[-1]
    if isinstance(children, dict):
        for name, child in children.items():
            remove(path / name, child)
        path.rmdir()
    else:
        if inventory(path) != record:
            raise ValueError(f'File changed at {path}')
        path.unlink()


def run(action):
    if not BASE.is_absolute() or BASE.resolve() != BASE:
        raise ValueError('Expected an absolute home and real plug-in folders')
    pairs = []
    for build, folder, ext in FORMATS:
        name = 'Stellate.' + ext
        dest = BASE / folder / name
        if dest.parent.is_symlink() or dest.is_symlink():
            raise ValueError(f'Refusing link at {dest}')
        pairs.append((SOURCE / build / name, dest))

    if RECEIPT.is_symlink():
        raise ValueError('Refusing linked receipt')
    if RECEIPT.exists():
        identity = receipt_id()
        saved = json.loads(RECEIPT.read_text())
        if not isinstance(saved, dict) or saved.get('receipt') != identity:
            raise ValueError('Unrecognized local receipt')
        current = {dest.name: inventory(dest) for _, dest in pairs}
        if saved.get('bundles') != current:
            raise ValueError('The installed files changed. Leaving all bundles in place.')
        if action == 'lay':
            raise ValueError('Already laid. Lift before replacing this build.')
        # Only use paths enumerated from the verified trees, never paths from JSON.
        for _, dest in pairs:
            remove(dest, current[dest.name])
        if receipt_id() == identity:
            RECEIPT.unlink()
        return

    if action == 'lift':
        raise ValueError('No local receipt. Nothing removed.')
    for src, dest in pairs:
        if dest.exists():
            raise ValueError(f'Unowned bundle at {dest}')
        if src.is_symlink() or not (src / 'Contents/MacOS/Stellate').is_file():
            raise ValueError(f'Expected a built bundle at {src}')
        inventory(src)

    BASE.mkdir(parents=True, exist_ok=True)
    copied = {}
    # Both the receipt and each destination are created exclusively.
    with RECEIPT.open('x') as receipt:
        identity = receipt_id()
        try:
            for src, dest in pairs:
                shutil.copytree(src, dest, symlinks=True)
                copied[dest] = inventory(dest)
            bundles = {path.name: record for path, record in copied.items()}
            json.dump({'receipt': identity, 'bundles': bundles}, receipt)
            receipt.flush()
        except BaseException:
            for path, record in copied.items():
                if inventory(path) == record:
                    remove(path, record)
            if receipt_id() == identity:
                RECEIPT.unlink()
            raise


if __name__ == '__main__':
    if len(sys.argv) != 2 or sys.argv[1] not in ('lay', 'lift'):
        sys.exit('usage: tools/user-plugins.py lay|lift')
    try:
        run(sys.argv[1])
    except (ValueError, OSError) as error:
        sys.exit(str(error))
