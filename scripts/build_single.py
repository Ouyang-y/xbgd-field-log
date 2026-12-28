from pathlib import Path
import base64
import json

root = Path(__file__).resolve().parents[1]
html = (root / "index.html").read_text(encoding="utf8")
codec = (root / "field-format.js").read_text(encoding="utf8")
html = html.replace('<script src="field-format.js"></script>\n<script>', '<script>\n' + codec)
html = html.replace('<script src="submission.js"></script>', '<script>' + (root / 'submission.js').read_text(encoding='utf8') + '</script>')
for name in ('relay.js','compact.js','relay-ui.js'):
    html = html.replace(f'<script src="{name}"></script>', '<script>' + (root / name).read_text(encoding='utf-8-sig') + '</script>')
images = {}
for crop in json.loads((root / "data/crops.json").read_text(encoding="utf8"))["crops"]:
    image = root / "assets" / "crops" / crop["id"] / "normal.png"
    images[crop["id"]] = "data:image/png;base64," + base64.b64encode(image.read_bytes()).decode()
html = html.replace("const picture=", "const embedded=" + json.dumps(images) + "\nconst picture=")
html = html.replace("assets/crops/'+library[n]+'/normal.png", "'+embedded[library[n]]+'")
(root / "xbgd-field-log.html").write_text(html, encoding="utf8")
