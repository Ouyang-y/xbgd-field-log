"""Check the image catalog without installing third-party packages."""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assets = root / "assets"


def read(name):
    return json.loads((root / "data" / (name + ".json")).read_text(encoding="utf8"))


def ids(records):
    keys = [item["id"] for item in records]
    if len(set(keys)) != len(keys) or not all(re.fullmatch("[a-z][a-z0-9-]*", k) for k in keys):
        raise ValueError("目录 ID 重复或格式不正确")
    return keys


catalog = read("crops")
crops = catalog["crops"]
expected = set()
for key, crop in zip(ids(crops), crops):
    base = "crops/" + key + "/"
    variants = crop["variants"]
    if [(v["slot"], v["rare"]) for v in variants] != [
        ("01", False), ("02", False), ("03", False), ("04", True)
    ]:
        raise ValueError(key + " 幻彩编号或稀有标记错误")
    for item in [crop, *variants]:
        tags = item["tags"]
        if tags is not None and not set(tags).issubset(catalog["colorTags"]):
            raise ValueError(key + " 颜色标签错误")
    expected.update(base + name + ".png" for name in catalog["images"])
    expected.update(base + "colorful/" + v["slot"] + ".png" for v in variants)

for group in ("fertilizers", "terrain"):
    expected.update(group + "/" + k + ".png" for k in ids(read(group)))

optional = expected
expected = {f"crops/{k}/normal.png" for k in ids(crops)}
actual = set()
errors = []
for path in assets.rglob("*"):
    if not path.is_file() or path.name in {".gitkeep", "README.md"}:
        continue
    rel = path.relative_to(assets).as_posix()
    if rel.startswith(("flowers/", "ui/")):
        continue
    if rel not in optional:
        errors.append("未登记 " + rel)
        continue
    with path.open("rb") as f:
        if f.read(8) != b"\x89PNG\r\n\x1a\n":
            errors.append("PNG 文件头无效 " + rel)
            continue
    actual.add(rel)

for label, prefix in [("作物基础图", "crops/")]:
    slots = {name for name in expected if name.startswith(prefix)}
    print(f"{label} {len(actual & slots)}/{len(slots)}，缺图 {len(slots - actual)}")
if "--missing" in sys.argv:
    for rel in sorted(expected - actual):
        print("assets/" + rel)
for error in errors:
    print(error)
sys.exit(int(bool(errors)))
