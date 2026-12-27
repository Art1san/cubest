#!/usr/bin/env python3
"""Build Cubest from src/ into the files GitHub Pages serves.

Writes, at the repository root:
  index.html            the whole app in one file (the page, styles, scripts)
  sw.js                 offline support; its cache name changes with every build
  manifest.webmanifest  name and icons for installing the app
and, for a Claude artifact copy (not committed):
  dist/cubest-artifact.html

Usage:  python3 tools/build.py
Set CUBEST_VERSION to choose the version label (default: the current time in Singapore).
"""
import base64, datetime, hashlib, json, os, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'

# Load order matters: later files use names defined by earlier ones.
MODULES = [
    'core.js', 'faceonly.js', 'data.js', 'algopts.js', 'f2ldata.js', 'content.js', 'ui.js', 'app.js', 'algmatch.js',
    'detect.js', 'cubesync.js', 'bt.js', 'gyro3d.js', 'rotations.js', 'smart.js', 'analyze.js', 'f2l.js',
    'history.js', 'timer.js', 'solveview.js', 'ai.js', 'guide.js', 'alglive.js', 'casemodal.js',
    'fingertricks.js', 'handpose.js', 'handrig.js', 'handskin.js', 'handgl.js', 'handrender.js', 'walkthrough.js', 'f2lcases.js', 'twolook.js',
    'help.js', 'header.js', 'backup.js', 'trends.js', 'insights.js', 'replay.js',
    'practice.js', 'pairdrill.js', 'crossdrill.js', 'drills.js', 'start.js',
]
ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'icon.svg']


def read(p):
    return pathlib.Path(p).read_text(encoding='utf-8')


def strip_exports(s):
    # modules export for Node tests; in the page they're plain scripts
    return s.replace("if (typeof module !== 'undefined') module.exports = ", '// ')


def main():
    version = os.environ.get('CUBEST_VERSION') or datetime.datetime.now(
        datetime.timezone(datetime.timedelta(hours=8))).strftime('%Y-%m-%d %H:%M')
    scripts = '\n'.join(strip_exports(read(SRC / m)) for m in MODULES)
    mesh = (SRC / 'vendor/hand.bin').read_bytes()
    scripts = scripts.replace('/*HAND_MESH*/', base64.b64encode(mesh).decode('ascii'))
    template = read(SRC / 'template.html').replace('/*BUILD*/', version)
    styles = ['ui.css', 'analysis.css', 'training.css', 'colours.css']
    template = template.replace('/*UI*/', '\n'.join(read(SRC / name) for name in styles))
    body = template.replace(
        '<script>\n/*SCRIPTS*/\n</script>',
        '<script>/* aes-js 3.1.2, MIT licence, Richard Moore */\n' + read(SRC / 'vendor/aes-js.js') + '\n</script>\n'
        '<script>/* min2phase.js by Shuang Chen, GPL-3.0 */\n' + read(SRC / 'vendor/min2phase.js') + '\n</script>\n'
        '<script>\n' + scripts + '\n</script>')
    assert '/*SCRIPTS*/' not in body, 'template is missing the scripts placeholder'

    # Claude artifact copy: the page body only (the artifact host adds the document around it)
    (ROOT / 'dist').mkdir(exist_ok=True)
    (ROOT / 'dist/cubest-artifact.html').write_text(body, encoding='utf-8')

    head = (
        '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n'
        '<meta name="apple-mobile-web-app-title" content="Cubest">\n<meta name="application-name" content="Cubest">\n'
        '<meta name="theme-color" content="#121418">\n<link rel="manifest" href="manifest.webmanifest">\n'
        '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
        '<script>if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) '
        'addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>\n'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
        'body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n')
    i = body.index('<style>')
    page = (head + body[:i] + '</head>\n<body>\n'
            '<!-- Cubest. Built from src/ by tools/build.py; edit the source, not this file. '
            'Smart cube protocol code follows csTimer (github.com/cs0x7f/cstimer, GPL-3.0). -->\n'
            + body[i:] + '\n</body>\n</html>\n')
    (ROOT / 'index.html').write_text(page, encoding='utf-8')

    manifest = {
        'name': 'Cubest', 'short_name': 'Cubest', 'description': 'CFOP algorithms, smart cube timer and solve analysis',
        'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#121418', 'theme_color': '#121418',
        'icons': [
            {'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
            {'src': 'icon.svg', 'sizes': 'any', 'type': 'image/svg+xml'},
        ]}
    (ROOT / 'manifest.webmanifest').write_text(json.dumps(manifest, indent=1), encoding='utf-8')

    cache = hashlib.sha1(page.encode('utf-8')).hexdigest()[:10]
    files = ['./', 'index.html', 'manifest.webmanifest'] + ICONS
    (ROOT / 'sw.js').write_text(read(ROOT / 'tools/sw.template.js')
                                .replace('__CACHE__', cache).replace('__FILES__', json.dumps(files)), encoding='utf-8')
    print(f'Built Cubest {version}: index.html {len(page) // 1024} KB, cache {cache}')


if __name__ == '__main__':
    main()
