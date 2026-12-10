"""Rebuild the small browser fixtures from the published MEVA evaluation archive."""

import argparse
import ast
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
import types
from urllib.request import urlopen

SITE = Path(__file__).resolve().parents[1]
HALO = SITE.parent / "halo-private"
REVISION = "472b1a09379f9a37a0e48d918b67d1efa1e06e32"
HALO_REVISION = "3cf6d09584d061b9d0a2de4b5254225de4cd9e71"
SOURCE = f"https://huggingface.co/datasets/harveypitt/relabel-cctv-datasets/resolve/{REVISION}/eval/hand-labelled-meva-v1"
EVAL_SOURCE = "alive_labeler/eval/hand_labelled_eval_modal.py"
DEMO_CAMERAS = {"G301", "G326", "G331", "G424"}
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


def load_benchmark():
    from relabel.nms import box_iou
    from relabel.review import CLASSES

    source = ast.parse(halo_source(EVAL_SOURCE))
    names = {"TEST_CAMERAS", "score_exhaustive"}
    nodes = [node for node in source.body if
             isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id in names
             or isinstance(node, ast.FunctionDef) and node.name in names]
    scope = {"CLASSES": CLASSES, "box_iou": box_iou, "defaultdict": defaultdict}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), EVAL_SOURCE, "exec"), scope)
    return scope["TEST_CAMERAS"], scope["score_exhaustive"]


def load_prompt_template():
    source = ast.parse(halo_source(EVAL_SOURCE))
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
    from relabel.nms import clamp01, classwise_nms
    from relabel.review import apply_vlm_reviews

    raw = flatten(tracks, frame)
    reviewed = flatten(apply_vlm_reviews(tracks, records, apply_fix=apply_fix), frame) if records else raw
    confidence = [{**item, "box": [clamp01(v) for v in item["box"]]} for item in reviewed if item["score"] >= 0.45]
    kept = classwise_nms([(b["class"], b["score"], b["box"]) for b in confidence], 0.70)
    by_detection = {}
    for item in confidence:
        by_detection.setdefault((item["class"], item["score"], tuple(item["box"])), item)
    return [by_detection[(c, s, tuple(b))] for c, s, b in kept], reviewed, confidence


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


def main(rank_only):
    load_harness()
    from relabel.nms import clamp01

    test_cameras, score = load_benchmark()
    coco = json.loads(fetch("instances_default.json"))
    frames = {}
    for image in coco["images"]:
        clip, frame = image["file_name"].removesuffix(".jpg").rsplit("-kf", 1)
        if clip.split(".")[-1] in test_cameras:
            frames[clip, int(frame)] = image
    clips = sorted({clip for clip, _ in frames})
    paths = [f"inputs/{clip}/draft.json" for clip in clips]
    paths += [f"preds_19_v2/{tag}/review.jsonl" for tag in REVIEWERS.values()]
    with ThreadPoolExecutor() as executor:
        sources = list(executor.map(fetch, paths))
    drafts = dict(zip(clips, map(json.loads, sources[:len(clips)])))
    logs = {key: [json.loads(line) for line in raw.splitlines() if line.strip()] for key, raw in zip(REVIEWERS, sources[len(clips):])}
    classes = {c["id"]: c["name"] for c in coco["categories"]}
    candidates = []
    ground_truth = {}
    predictions = {key: {} for key in ("detector", *REVIEWERS)}
    for clip in clips:
        models = {key: [row for row in rows if row["clip"] == clip] for key, rows in logs.items()}
        assert all(models.values()), clip
        for (cid, frame), im in sorted(frames.items()):
            if cid != clip:
                continue
            key = (clip, frame)
            width, height = im["width"], im["height"]
            labels = [{"id": str(a["id"]), "class": classes[a["category_id"]], "box": [clamp01(v) for v in (x/width, y/height, (x+w)/width, (y+h)/height)]}
                      for a in coco["annotations"] if a["image_id"] == im["id"] for x, y, w, h in [a["bbox"]]]
            snapshots = {arm: snapshot(drafts[clip], frame, rows, apply_fix=arm != "nemotron") for arm, rows in models.items()}
            baseline, raw, _ = snapshot(drafts[clip], frame)
            _, reviewed, confidence = snapshots["qwen35"]
            arms = {"detector": baseline, **{arm: entry[0] for arm, entry in snapshots.items()}}
            ground_truth[key] = [(item["class"], item["box"]) for item in labels]
            scores = {}
            for arm, boxes in arms.items():
                predictions[arm][key] = [(item["class"], item["score"], item["box"]) for item in boxes]
                measured = score(ground_truth, predictions[arm], [key])
                scores[arm] = {field: measured[field] for field in ("tp", "fp", "fn", "f1")}
            candidates.append({
                "frame": frame, "camera": clip.split(".")[-1], "clip": clip, "width": width, "height": height,
                "arms": arms, "scores": scores,
                "harness": {"raw": raw, "reviewed": reviewed, "confidence": confidence, "labels": labels,
                            "before": scores["detector"], "after": scores["qwen35"]},
            })

    assert len(frames) == 116 and sum(map(len, ground_truth.values())) == 1427

    def rank(example):
        scores = example["scores"]
        tuned = [scores[arm] for arm in REVIEWERS]
        return (min(s["f1"] for s in tuned), sum(s["f1"] for s in tuned),
                scores["detector"]["fp"] - max(s["fp"] for s in tuned), tuned[0]["tp"])

    if rank_only:
        for arm, boxes in predictions.items():
            combined = score(ground_truth, boxes, sorted(frames))
            print(f"TEST_116 {arm}: {combined['f1']:.2f}% F1; {combined['tp']} TP / {combined['fp']} FP / {combined['fn']} FN")
        for e in sorted(candidates, key=rank, reverse=True):
            print(e["clip"], e["frame"], " ".join(f"{arm}={s['f1']:.2f}%({s['tp']}/{s['fp']}/{s['fn']})" for arm, s in e["scores"].items()))
        return

    ranked = sorted((e for e in candidates
                     if all(e["scores"][arm]["f1"] > e["scores"]["detector"]["f1"]
                            and e["scores"][arm]["fp"] < e["scores"]["detector"]["fp"] for arm in REVIEWERS)),
                    key=rank, reverse=True)
    result = []
    for e in ranked:
        if e["camera"] not in DEMO_CAMERAS or any(x["camera"] == e["camera"] for x in result):
            continue
        result.append(e)
        if len(result) == 3:
            break
    assert len(result) == 3
    for index, e in enumerate(result):
        camera, frame, clip = e["camera"], e["frame"], e["clip"]
        if index == 0:
            e["harness"]["traces"] = collect_traces(drafts[clip], frame, [row for row in logs["qwen35"] if row["clip"] == clip], e["harness"]["raw"], e["width"], e["height"])
        else:
            del e["harness"]
        print(camera, frame, e["scores"])
        jpg = f"{camera}-{frame:02d}.jpg"
        (SITE / "public/frames" / jpg).write_bytes(fetch(f"inputs/{clip}/{frame:06d}.jpg"))
        e["image"] = f"/frames/{jpg}"
    (SITE / "src/lib/examples.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("halo", nargs="?", type=Path, default=HALO)
    parser.add_argument("--rank-only", action="store_true", help="Print all TEST_116 scores without writing fixtures.")
    args = parser.parse_args()
    HALO = args.halo
    main(args.rank_only)
