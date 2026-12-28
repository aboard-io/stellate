"""Run from the project root with python -I tools/sing/joined."""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, 'tools/sing')

from inventory import OUT, build


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest='action', required=True)
    commands.add_parser('build')
    commands.add_parser('shared')
    commands.add_parser('colour')
    trial_cmd = commands.add_parser('trial')
    trial_cmd.add_argument('--baseline', action='store_true')
    commands.add_parser('train-check')
    words = commands.add_parser('words')
    words.add_argument('--local', action='store_true')
    check = commands.add_parser('check')
    check.add_argument('--baseline', action='store_true')
    render = commands.add_parser('render')
    render.add_argument('plan', type=Path)
    render.add_argument('--name', default='joined')
    args = parser.parse_args()
    if args.action == 'build':
        build()
    elif args.action == 'shared':
        from trial import shared
        from choose import Voice
        shared(Voice(), OUT / 'shared')
    elif args.action == 'colour':
        from colour import compare, film, report
        report('Duck and Cover', film())
        for take in ('second', 'shared'):
            print(take)
            compare(OUT / take)
    elif args.action == 'trial':
        from trial import trial
        trial(args.baseline)
    elif args.action == 'train-check':
        from listen import train
        train()
    elif args.action == 'words':
        from listen import run
        run('local' if args.local else 'sphinx')
    elif args.action == 'check':
        from check import report
        report(args.baseline)
    else:
        from choose import Voice
        from render import save
        save(Voice(), json.loads(args.plan.read_text()), OUT / args.name)


if __name__ == '__main__':
    main()
