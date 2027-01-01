# The published page may hold 512 files, so there the records of docs/adr go in one: README.md, the list and then every record.   onebook.py <out.md>
import sys, glob, os
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../docs/adr'); t = open(d+'/README.md').read().rstrip()
import re
t = re.sub(r'\((\d{4})-[^)]*\.md\)', lambda m: f'(#{m.group(1)})', t)
for f in sorted(glob.glob(d+'/0*.md')): t += f'\n\n---\n\n<a id="{os.path.basename(f)[:4]}"></a>\n\n' + open(f).read().strip()
open(sys.argv[1], 'w').write(t+'\n'); print(len(t)//1024, 'KB')
