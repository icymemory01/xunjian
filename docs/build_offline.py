from pathlib import Path
import base64
import re

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / 'site'


def data_uri(path):
    return 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


html = (SITE / 'index.html').read_text(encoding='utf-8')
styles = (SITE / 'styles.css').read_text(encoding='utf-8')
appcss = (SITE / 'app.css').read_text(encoding='utf-8')
data = (SITE / 'data.js').read_text(encoding='utf-8')
app = (SITE / 'app.js').read_text(encoding='utf-8')

brand_uri = data_uri(SITE / 'assets' / 'brand-icon.png')
stand_uri = data_uri(SITE / 'assets' / 'ai-xiaoxun-stand.png')
wave_uri = data_uri(SITE / 'assets' / 'ai-xiaoxun-wave.png')
favicon_uri = data_uri(SITE / 'favicon.png')

html = re.sub(
    r'  <link rel="icon"[^>]*>\n  <link rel="icon"[^>]*>\n  <link rel="shortcut icon"[^>]*>\n  <link rel="apple-touch-icon"[^>]*>\n',
    lambda _m: '  <link rel="icon" type="image/png" href="' + favicon_uri + '">\n',
    html,
    count=1,
)
html = html.replace('src="assets/brand-icon.png"', 'src="' + brand_uri + '"')
html = html.replace('src="assets/ai-xiaoxun-stand.png"', 'src="' + stand_uri + '"')
html = html.replace('src="assets/ai-xiaoxun-wave.png"', 'src="' + wave_uri + '"')
styles = styles.replace('url("assets/ai-xiaoxun-wave.png")', 'url("' + wave_uri + '")')
html = re.sub(
    r'[ \t]*<link rel="stylesheet" href="styles\.css">\s*[ \t]*<link rel="stylesheet" href="app\.css">\s*',
    lambda _m: '<style>\n' + styles + '\n' + appcss + '\n</style>\n',
    html,
    count=1,
)
html = re.sub(
    r'[ \t]*<script src="data\.js"></script>\s*[ \t]*<script src="app\.js"></script>\s*',
    lambda _m: '<script>\n' + data + '\n</script>\n<script>\n' + app + '\n</script>\n',
    html,
    count=1,
)

if '<style>' not in html or 'src="data.js"' in html or 'src="app.js"' in html:
    raise SystemExit('offline stylesheet or script inlining failed')
if 'assets/' in html:
    raise SystemExit('offline bundle still contains unresolved assets/ reference')

(SITE / 'xunjian.html').write_text(html, encoding='utf-8')
print('offline rebuilt:', (SITE / 'xunjian.html').stat().st_size, 'bytes')
