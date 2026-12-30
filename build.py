# -*- coding: utf-8 -*-
# Собирает однофайловый index.html из template.html, style.css и JS-модулей
import io, os
here = os.path.dirname(os.path.abspath(__file__))

def read(name):
    with io.open(os.path.join(here, name), 'r', encoding='utf-8') as f:
        return f.read()

html = read('template.html')
css = read('style.css')
js_files = ['data.js', 'content.js', 'sprites.js', 'art.js', 'game.js',
            'systems_core.js', 'systems_sim.js', 'systems_render.js', 'systems_ui.js']
js = '\n'.join(read(n) for n in js_files)
scripts = '\n'.join('<script src="%s"></script>' % n for n in js_files)
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
html = html.replace(scripts, '<script>\n' + js + '\n</script>')
with io.open(os.path.join(here, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(html)
print('built index.html:', len(html), 'chars')
