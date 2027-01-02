# One job for Blender without a window. Either way of starting it does:
#   python run.py job.json                        (the `bpy` module from pip)
#   blender -b --factory-startup -P run.py -- job.json     (an installed Blender)
# job.json: { "op": "...", "args": {...}, "out": "result.json" }. Nothing is read from the network, and nothing is written outside the folder the job names.
import json, os, sys, time, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
job_path = (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])[0]
job = json.load(open(job_path)); t0 = time.time()

def answer(o):
    with open(job['out'] + '.part', 'w') as f: json.dump(o, f)
    os.replace(job['out'] + '.part', job['out'])

try:
    import bpy
    import ops
    if job['op'] not in ops.OPS: raise ValueError('no such job: ' + job['op'])
    got = ops.OPS[job['op']](**job['args'])
    answer({'ok': True, 'secs': round(time.time() - t0, 1), 'blender': bpy.app.version_string, **got})
except Exception as e:
    answer({'ok': False, 'error': f'{type(e).__name__}: {e}', 'where': traceback.format_exc().strip().splitlines()[-3:]})
sys.stdout.flush(); os._exit(0)      # (the bpy module can crash while it tidies up; the answer is already written)
