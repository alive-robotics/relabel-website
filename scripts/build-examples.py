"""Rebuild the small browser fixtures from the published MEVA evaluation archive."""

import ast
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
import types
from urllib.request import urlopen

SITE = Path(__file__).resolve().parents[1]
HALO = Path(sys.argv[1]) if len(sys.argv) > 1 else SITE.parent / "halo-private"
REVISION = "472b1a09379f9a37a0e48d918b67d1efa1e06e32"
HALO_REVISION = "3cf6d09584d061b9d0a2de4b5254225de4cd9e71"
SOURCE = f"https://huggingface.co/datasets/harveypitt/relabel-cctv-datasets/resolve/{REVISION}/eval/hand-labelled-meva-v1"
CLIPS = [
    "2018-03-05.13-15-00.13-20-00.bus.G506",
    "2018-03-07.11-05-00.11-10-00.admin.G326",
    "2018-03-11.11-45-00.11-50-00.school.G330",
]
REVIEWERS = {
    "qwen35": "qwen36-35b-s3b",
    "qwen4": "qwen-stage3-hl",
    "nemotron": "nemotron-stage4-grpo",
}


def fetch(path):
    with urlopen(f"{SOURCE}/{path}", timeout=30) as response:
        return response.read()


def halo_source(path):
    return subprocess.check_output(["git", "-C", str(HALO), "show", f"{HALO_REVISION}:{path}"], text=True)


def load_harness():
    sys.modules["relabel"] = types.ModuleType("relabel")
    for name in ("nms", "review", "pipeline"):
        module = types.ModuleType(f"relabel.{name}")
        sys.modules[module.__name__] = module
        exec(halo_source(f"relabel-harness/relabel/{name}.py"), module.__dict__)


def load_prompt_template():
    source = ast.parse(halo_source("alive_labeler/eval/hand_labelled_eval_modal.py"))
    fn = next(node for node in source.body if isinstance(node, ast.FunctionDef) and node.name == "_build_review_payload")
    assignments = {node.targets[0].id: node.value for node in fn.body if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name)}
    coordinates = next(node.value for node in source.body if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id == "COORDINATES")
    expression = compile(ast.Expression(assignments["prompt"]), "<eval prompt>", "eval")
    return expression, ast.literal_eval(coordinates)


def flatten(tracks, frame):
    return [
        {"id": str(track["id"]), "class": track["class"], "box": entry["box"], "score": entry["score"]}
        for track in tracks for entry in track["boxes"] if entry["frame"] == frame
    ]


def snapshot(tracks, frame, records=None, apply_fix=True):
    from relabel.nms import classwise_nms
    from relabel.review import apply_vlm_reviews

    raw = flatten(tracks, frame)
    reviewed = flatten(apply_vlm_reviews(tracks, records, apply_fix=apply_fix), frame) if records else raw
    confidence = [item for item in reviewed if item["score"] >= 0.45]
    kept = classwise_nms([(b["class"], b["score"], b["box"]) for b in confidence], 0.70)
    by_detection = {(b["class"], b["score"], tuple(b["box"])): b for b in confidence}
    return [by_detection[(c, s, tuple(b))] for c, s, b in kept], reviewed, confidence


def score(predictions, labels):
    from relabel.nms import box_iou

    unused = set(range(len(labels)))
    tp = 0
    for item in sorted(predictions, key=lambda item: -item["score"]):
        candidates = [(box_iou(item["box"], labels[i]["box"]), i) for i in sorted(unused) if labels[i]["class"] == item["class"]]
        overlap, i = max(candidates, default=(0, -1), key=lambda pair: pair[0])
        if overlap >= 0.50:
            unused.remove(i)
            tp += 1
    return {"tp": tp, "fp": len(predictions) - tp, "fn": len(unused)}


def collect_traces(tracks, frame, model_records, boxes, width, height):
    from relabel.review import parse_review_json

    expression, coordinates = load_prompt_template()
    records = {str(rec["key"][0]): rec for rec in model_records if rec["key"][1] == frame and parse_review_json(rec["content"])}
    traces = []
    for track in tracks:
        current = next((b for b in boxes if b["id"] == str(track["id"])), None)
        if not current or current["id"] not in records:
            continue
        x1, y1, x2, y2 = current["box"]
        dx, dy = x2 - x1, y2 - y1
        content = records[current["id"]]["content"]
        prompt = eval(expression, {"json": json}, {
            "COORDINATES": coordinates, "track": track, "frame": frame,
            "boxes": {b["frame"]: [round(v * 1000) for v in b["box"]] for b in track["boxes"]},
        })
        traces.append({
            **current,
            "crop": [max(0, x1-dx)*width, max(0, y1-dy)*height, min(1, x2+dx)*width, min(1, y2+dy)*height],
            "decision": parse_review_json(content).get("decision", ""),
            "prompt": prompt, "reply": content,
        })
    rank = {"remove": 0, "fix_box": 1, "keep": 2}
    return sorted(traces, key=lambda item: (rank.get(item["decision"], 3), -item["score"]))


def main():
    load_harness()
    paths = ["instances_default.json"]
    paths += [f"inputs/{clip}/draft.json" for clip in CLIPS]
    paths += [f"preds_19_v2/{tag}/review.jsonl" for tag in REVIEWERS.values()]
    with ThreadPoolExecutor() as executor:
        coco, *sources = executor.map(fetch, paths)
    coco = json.loads(coco)
    drafts = dict(zip(CLIPS, map(json.loads, sources[:len(CLIPS)])))
    logs = {key: [json.loads(line) for line in raw.splitlines() if line.strip()] for key, raw in zip(REVIEWERS, sources[len(CLIPS):])}
    classes = {c["id"]: c["name"] for c in coco["categories"]}
    result = []
    for clip in CLIPS:
        models = {key: [row for row in rows if row["clip"] == clip] for key, rows in logs.items()}
        assert all(models.values()), clip
        candidates = []
        for im in coco["images"]:
            if not im["file_name"].startswith(f"{clip}-kf"):
                continue
            frame = int(im["file_name"].split("-kf")[-1].split(".")[0])
            width, height = im["width"], im["height"]
            labels = [{"id": str(a["id"]), "class": classes[a["category_id"]], "box": [x/width, y/height, (x+w)/width, (y+h)/height]}
                      for a in coco["annotations"] if a["image_id"] == im["id"] for x, y, w, h in [a["bbox"]]]
            arms = {key: snapshot(drafts[clip], frame, rows, apply_fix=key != "nemotron") for key, rows in models.items()}
            baseline, raw, _ = snapshot(drafts[clip], frame)
            tuned, reviewed, confidence = arms["qwen35"]
            before, after = score(baseline, labels), score(tuned, labels)
            rank = (after["tp"] >= 3 and len(baseline) >= 5, before["fp"]-after["fp"] - max(0, before["tp"]-after["tp"]), after["tp"])
            candidates.append((rank, (frame, width, height, labels, arms, baseline, raw, reviewed, confidence, before, after)))
        _, (frame, width, height, labels, arms, baseline, raw, reviewed, confidence, before, after) = max(candidates, key=lambda item: item[0])
        camera = clip.split(".")[-1]
        traces = collect_traces(drafts[clip], frame, models["qwen35"], raw, width, height)
        assert traces and labels and baseline, clip
        jpg = f"{camera}-{frame:02d}.jpg"
        (SITE / "public/frames" / jpg).write_bytes(fetch(f"inputs/{clip}/{frame:06d}.jpg"))
        result.append({
            "frame": frame, "camera": camera, "clip": clip, "width": width, "height": height,
            "image": f"/frames/{jpg}",
            "arms": {"detector": baseline, **{key: entry[0] for key, entry in arms.items()}},
            "harness": {"raw": raw, "reviewed": reviewed, "confidence": confidence, "labels": labels,
                        "traces": traces if not result else [], "before": before, "after": after},
        })
        print(f"{camera} frame {frame}: {before} to {after}; raw/review/conf/NMS = {len(raw)}/{len(reviewed)}/{len(confidence)}/{len(arms['qwen35'][0])}")
    (SITE / "src/lib/examples.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
