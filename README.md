# Relabel by Alive Intelligence

Static Astro site for the Relabel computer vision evaluation.

```sh
npm ci
npm run dev
npm test
npm run build
```

The build emits static assets in `dist/` for Cloudflare Workers Static Assets.

## Data

The score tables come from `competition/WRITEUP.md` on `ft-hf` and `ft-nemotron` in the Halo competition submission. Rebuild the demo fixtures with `python3 scripts/build-examples.py /path/to/halo-private`, or add `--rank-only` to print the scores for all 116 held out frames. The script uses the scorer at the pinned competition revision and saved detections and replies in the public [evaluation archive](https://huggingface.co/datasets/harveypitt/relabel-cctv-datasets). It doesn’t call a model. The demo shows selected MEVA frames from G301, G424 and G331 where every reviewer improved F1 and reduced false positives. MEVA footage is CC BY 4.0 (Kitware / IARPA DIVA). The browser adds box overlays and a proposal crop.

## Optional inference

Set `PUBLIC_RELABEL_API` at build time to enable live uploads. The site sends a multipart POST with one `image` field. The endpoint must allow the site’s origin and return JSON with `before` and `after` arrays of `{ id, box }` objects. IDs are stable across arms and each box is normalized `[x1, y1, x2, y2]` in the original image. The baseline and reviewed arms should use the same deterministic operating point.

With no endpoint set, the site makes no inference calls and offers the saved comparisons.
