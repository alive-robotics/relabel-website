// Shared links, labels and benchmark figures for the site.
export const github = 'https://github.com/harveypitt/halo';
export const hf = 'https://huggingface.co/harveypitt';
export const dataset = 'https://huggingface.co/datasets/harveypitt/relabel-cctv-datasets';
export const writeupQwen = 'https://huggingface.co/spaces/harveypitt/relabel-qwen-writeup';
export const writeupNemotron = 'https://huggingface.co/spaces/harveypitt/relabel-nemotron-writeup';
export const meva = 'https://mevadata.org/';
export const mevaLicense = 'https://creativecommons.org/licenses/by/4.0/';
export const visDroneLicense = 'https://creativecommons.org/licenses/by-nc-sa/3.0/';
export const comparisonAnchor = 'compare';

export const navigation = [
  ['Demo', '/'], ['Method', '/method/'], ['Results', '/results/'], ['Model', '/model/'], ['Harness', '/harness/'],
];

export const models = [
  { id: 'detector', label: 'RT-DETR', detail: 'Detector + harness, no reviewer' },
  { id: 'qwen4', label: 'Relabel Qwen 4B', detail: 'Qwen3-VL-4B · SFT', repo: 'relabel-qwen3-vl-4b-sft' },
  { id: 'nemotron', label: 'Relabel Nemotron 30B', detail: 'Nemotron 3.5 · GRPO', repo: 'relabel-nemotron-3.5-lightning-30b-a3b-grpo' },
  { id: 'qwen35', label: 'Relabel Qwen 35B', detail: 'Qwen3.6-35B · SFT', repo: 'relabel-qwen3.6-35b-a3b-sft' },
];

export const benchmark = [
  { id: 'detector', label: 'RT-DETR', detail: 'Detector + harness', f1: 63.4, precision: 53.7, recall: 77.4, f1Low: 52.7, fp: 8.22 },
  { id: 'qwen4-base', label: 'Qwen3-VL-4B', detail: 'Base', f1: 54.9, precision: 53.8, recall: 56.1, f1Low: 49.8, fp: 5.94 },
  { id: 'qwen4', label: 'Relabel Qwen 4B', detail: 'Qwen3-VL-4B · SFT', tuned: true, f1: 67.9, precision: 67.0, recall: 68.9, f1Low: 66.2, fp: 4.18 },
  { id: 'nemotron-base', label: 'Nemotron 3.5', detail: 'Stage 1 vision baseline', f1: 63.4, precision: 53.7, recall: 77.4, f1Low: 52.8, fp: 8.22 },
  { id: 'nemotron', label: 'Relabel Nemotron 30B', detail: 'Nemotron 3.5 · GRPO', tuned: true, f1: 69.5, precision: 69.5, recall: 69.6, f1Low: 67.8, fp: 3.76 },
  { id: 'qwen35-base', label: 'Qwen3.6-35B', detail: 'Base', f1: 68.5, precision: 62.1, recall: 76.5, f1Low: 58.3, fp: 5.73 },
  { id: 'qwen35', label: 'Relabel Qwen 35B', detail: 'Qwen3.6-35B · SFT', tuned: true, f1: 72.5, precision: 72.3, recall: 72.6, f1Low: 70.4, fp: 3.41 },
];

export const grpo = [
  { model: 'Qwen3-VL-4B', val: [84.5, 84.8], test: [67.9, 67.6] },
  { model: 'Qwen3.6-35B', val: [84.5, 85.3], test: [72.5, 68.6] },
  { model: 'Nemotron 3.5', val: [79.9, 81.5], test: [69.0, 69.5] },
];

export const operatingPoint = 'Confidence ≥ 0.45 · classwise NMS at 0.70 IoU · same scorer at 0.50 IoU';
