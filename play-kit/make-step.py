#!/usr/bin/env python3
"""Print the exact JavaScript to run on a Play Console page for one setup step.

Usage:  python3 make-step.py <apps/app.json> <step|load> [KEY=VALUE ...]
  "load" only installs window.PK and window.__cfg; then run PK.start([...steps], __cfg) and poll PK.log/PK.done.
  KEY=VALUE sets secrets that are not stored in the JSON, e.g. review.password=ABC-123
Prints two lines first:  URL: <page to open>   then the JS (kit + config + run call).
Play Console blocks loading outside scripts, so the kit text is pasted into the
browser's page-script tool for every step. Steps run one per page load, in PK.order.
"""
import json, os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
cfg_path, step = sys.argv[1], sys.argv[2]
cfg = json.load(open(cfg_path if os.path.isabs(cfg_path) else os.path.join(here, cfg_path)))
for kv in sys.argv[3:]:
    k, v = kv.split('=', 1)
    node = cfg
    *parents, last = k.split('.')
    for p in parents:
        node = node.setdefault(p, {})
    node[last] = v
kit = open(os.path.join(here, 'play-kit.js')).read()
kit = re.sub(r'^export default PK;\s*$', '', kit, flags=re.M)
paths = dict(re.findall(r"^\s+(\w+): \{ path: '([^']+)'", kit, flags=re.M))
if step != 'load' and step not in paths:
    sys.exit('unknown step ' + step + '; steps: ' + ', '.join(paths))
print('URL: https://play.google.com/console/u/0/developers/%s/app/%s/%s' % (cfg['developerId'], cfg['appId'], paths.get(step, 'app-dashboard')))
# Wrapped so it can be re-run on the same page without "already declared" errors.
print('await (async () => {\n' + kit + '\nconst __cfg = ' + json.dumps(cfg) +
      ';\nwindow.__cfg = __cfg;\n' + ('return "loaded " + PK.order.join(",");' if step == 'load' else 'return await PK.run(' + json.dumps(step) + ', __cfg);') + '\n})()')
