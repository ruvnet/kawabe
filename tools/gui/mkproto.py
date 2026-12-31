#!/usr/bin/env python3
# Makes tools/gui/proto.html: the game's own style, symbols and heads-up display over a still picture, so the interface can be looked at without the game running.
import os, re
H = os.path.dirname(os.path.abspath(__file__)); s = open(os.path.join(H, '..', '..', 'index.html')).read()
style = s[s.index('<style>'):s.index('</style>') + 8]; a = s.index('<svg width="0" height="0"'); sym = s[a:s.index('</svg>', a) + 6]
a = s.index('<div id="hud">'); hud = s[a:s.index('<div id="fade">')]
page = f'''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="../../">{style}<link rel="stylesheet" href="css/edo.css">
<style>body {{ background: #223 url(tools/gui/bg.png) center / cover; }} @media (min-width: 700px) {{ body {{ background-image: url(tools/gui/bg-wide.png); }} }}</style></head><body class="adv">{sym}{hud}
<script type="module">
import {{ createFan, buzz }} from './js/fan.js';
const $ = (q) => document.querySelector(q), Q = new URLSearchParams(location.search), BL = '<svg viewBox="0 0 24 24"><use href="#i-blossom"/></svg>';
$('#hp').innerHTML = ['full', 'full', 'half', 'empty'].slice(0, +(Q.get('hp') || 3)).map(c => `<span class="bl ${{c}}">${{BL}}${{BL}}</span>`).join(''); $('#mon b').textContent = Q.get('mon') || '0'; $('#lvl').style.setProperty('--p', '42%');
$('#objt').textContent = Q.get('obj') ?? 'Speak with the Keeper by the stone lantern'; $('#objd').textContent = '13 m'; $('#obj').hidden = false; $('#sky use').setAttribute('href', '#i-w-cloud');
const joy = $('#joy'); joy.style.transform = `translate3d(90px,${{innerHeight - 128}}px,0)`; joy.classList.add('rest');
for (const id of (Q.get('show') || 'bq').split('.').filter(Boolean)) $('#' + id).hidden = false;
if (Q.get('talk')) {{ document.body.classList.add('talk'); $('#dlg').hidden = false; $('#dwho').textContent = 'Old Toki'; $('#dtxt').textContent = 'You came over the pass in this weather? Sit. The lantern has been dark nine winters, and tonight somebody walks in off the road.'; $('#dopt').innerHTML = '<button class="btn pri">I will light it</button><button class="btn">Tell me of the valley</button>'; }}
if (Q.get('toast')) $('#toast').innerHTML = '<div class="glass slip on">The bell is heard across the valley.</div><div class="glass slip xp on">+12 experience</div><div class="glass slip warn on">The guard has seen you.</div>';
if (Q.get('card')) {{ $('#cardk').textContent = 'The valley of'; $('#cardt').textContent = 'Takenomori'; $('#cards').textContent = 'Bamboo, and a river under mist.'; $('#card').classList.add('on'); }}
const log = []; window.__log = log; const fan = window.fan = createFan({{ sound: {{ sfx: (n) => log.push('sfx:' + n), ensure() {{}} }}, pick: (b) => log.push('pick:' + b.id), buzz }});
for (const b of document.querySelectorAll('.pb')) b.addEventListener('pointerdown', () => {{ b.classList.add('down'); log.push('down:' + b.id); }}), b.addEventListener('pointerup', () => b.classList.remove('down'));
if (Q.get('open')) fan.show();
</script></body></html>'''
open(os.path.join(H, 'proto.html'), 'w').write(page); print('proto.html', len(page))
