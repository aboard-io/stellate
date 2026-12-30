#!/usr/bin/env python3
"""Lay or lift a private build in this user's plug-in folders. No privileges needed."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import sys
import tempfile

SOURCE = Path(__file__).resolve().parents[1] / 'build/native/Stellate_artefacts/Release'
BASE = Path(os.environ['HOME']) / 'Library/Audio/Plug-Ins'
FORMATS = [('CLAP', 'CLAP', 'clap'), ('VST3', 'VST3', 'vst3'), ('AU', 'Components', 'component')]
RECEIPT = BASE / '.stellate-local.json'


def receipt_id():
    info = RECEIPT.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError('Expected a regular local receipt')
    return [info.st_dev, info.st_ino]


def publish(src, dest):
    """macOS renamex_np with RENAME_EXCL: never replace even an empty folder."""
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.renamex_np(os.fsencode(src), os.fsencode(dest), 4):
        raise OSError(ctypes.get_errno(), 'Cannot publish', dest)


def tree(name, parent=None, saved=None, remove=False):
    """Inventory or verify surviving entries. Never follow a replaced directory."""
    info = os.stat(name, dir_fd=parent, follow_symlinks=False)
    identity = [info.st_dev, info.st_ino, info.st_mode]
    directory = stat.S_ISDIR(info.st_mode)
    if remove and not saved:
        raise ValueError(f'Unowned entry: {name}')
    if saved is not None and (not isinstance(saved, list) or len(saved) != 4 or identity != saved[:3]):
        raise ValueError(f'Replaced entry: {name}')
    if not directory and (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1):
        raise ValueError(f'Unexpected link or special file: {name}')
    fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW, dir_fd=parent)
    try:
        if not os.path.samestat(info, os.fstat(fd)):
            raise ValueError(f'Replaced entry: {name}')
        if directory:
            contents = {}
            for child in os.listdir(fd):
                if saved is not None and (not isinstance(saved[3], dict) or not saved[3].get(child)):
                    raise ValueError(f'Unowned entry: {child}')
                contents[child] = tree(child, fd, saved[3][child] if saved else None, remove)
        else:
            with os.fdopen(fd, 'rb', closefd=False) as stream:
                contents = hashlib.sha256(stream.read()).hexdigest()
            if saved is not None and contents != saved[3]:
                raise ValueError(f'Changed file: {name}')
        if remove:
            if not os.path.samestat(info, os.stat(name, dir_fd=parent, follow_symlinks=False)):
                raise ValueError(f'Replaced entry: {name}')
            (os.rmdir if directory else os.unlink)(name, dir_fd=parent)
        return identity + [contents]
    finally:
        os.close(fd)


def run(action):
    if not BASE.is_absolute() or BASE.resolve() != BASE:
        raise ValueError('Expected an absolute home and real plug-in folders')
    if action == 'lay':
        for folder in (BASE.parent.parent, BASE.parent, BASE, *(BASE / f for _, f, _ in FORMATS)):
            if folder.exists() and not folder.is_dir():
                raise ValueError(f'Expected a folder at {folder}')
    pairs = []
    for build, folder, ext in FORMATS:
        name = 'Stellate.' + ext
        dest = BASE / folder / name
        if dest.parent.is_symlink() or dest.is_symlink():
            raise ValueError(f'Refusing link at {dest}')
        pairs.append((SOURCE / build / name, dest))

    if RECEIPT.exists() or RECEIPT.is_symlink():
        identity = receipt_id()
        saved = json.loads(RECEIPT.read_text())
        if not isinstance(saved, dict) or saved.get('receipt') != identity:
            raise ValueError('Unrecognized local receipt')
        if action == 'lay':
            raise ValueError('Already laid. Lift before replacing this build.')
        bundles = saved.get('bundles')
        if not isinstance(bundles, dict) or not all(bundles.get(d.name) for _, d in pairs):
            raise ValueError('Incomplete receipt')
        for remove in (False, True):  # check everything before deleting anything
            for _, dest in pairs:
                try:
                    dest.lstat()
                except (FileNotFoundError, NotADirectoryError):
                    continue
                parent = os.open(dest.parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
                try:
                    tree(dest.name, parent, bundles[dest.name], remove)
                finally:
                    os.close(parent)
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
        tree(src)

    # Stage in the build tree. Cross-volume publication fails before installing.
    with tempfile.TemporaryDirectory(dir=SOURCE.parent) as scratch:
        stage = Path(scratch)
        bundles = {}
        for src, dest in pairs:
            shutil.copytree(src, stage / dest.name, symlinks=True)
            bundles[dest.name] = tree(stage / dest.name)
        pending = stage / RECEIPT.name
        with pending.open('x') as out:
            info = os.fstat(out.fileno())
            json.dump({'receipt': [info.st_dev, info.st_ino], 'bundles': bundles}, out)
            out.flush()
            os.fsync(out.fileno())
        BASE.mkdir(parents=True, exist_ok=True)
        publish(pending, RECEIPT)
        for _, dest in pairs:
            dest.parent.mkdir(exist_ok=True)
            if dest.parent.resolve() != dest.parent:
                raise ValueError(f'Refusing link at {dest}')
            publish(stage / dest.name, dest)


if __name__ == '__main__':
    if len(sys.argv) != 2 or sys.argv[1] not in ('lay', 'lift'):
        sys.exit('usage: tools/user-plugins.py lay|lift')
    try:
        run(sys.argv[1])
    except (ValueError, OSError) as error:
        sys.exit(str(error))
