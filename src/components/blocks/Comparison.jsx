import { useEffect, useRef, useState } from 'react';
import { ArrowsLeftRightIcon, PlayIcon, ScanIcon } from '@phosphor-icons/react';
import { Frame } from '../ui/Frame.jsx';
import { compareBoxes, reviewSplit } from '../../lib/comparison.js';
import { dataset, meva, mevaLicense, models } from '../../lib/constants.js';

const reviewers = models.filter(({ repo }) => repo);
const displayF1 = (value) => `${Number(value.toFixed(1))}%`;

export default function Comparison({ examples }) {
  const [selected, select] = useState('qwen35');
  const [frameIndex, setFrame] = useState(0);
  const [split, setSplit] = useState(50);
  const control = useRef(null);
  const dragging = useRef(false);
  const animation = useRef(0);
  const frame = examples[frameIndex];
  const model = reviewers.find(({ id }) => id === selected);
  const counts = compareBoxes(frame.arms.detector, frame.arms[selected]);
  function cancelReplay() {
    cancelAnimationFrame(animation.current);
  }
  useEffect(() => cancelReplay, []);

  function replay() {
    cancelReplay();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSplit(0);
      return;
    }
    setSplit(100);
    const start = performance.now();
    function sweep(now) {
      const position = reviewSplit(now - start);
      setSplit(position);
      if (position > 0) animation.current = requestAnimationFrame(sweep);
    }
    animation.current = requestAnimationFrame(sweep);
  }

  function move(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    setSplit(Math.round(Math.min(100, Math.max(0, (event.clientX - left) / width * 100))));
  }
  return (
    <section className="comparison panel" aria-label="Compare detector and reviewer boxes">
      <div className="instrument-head">
        <h2><ScanIcon size={18} /> Frame comparison</h2>
        <span className="camera-readout mono">TEST_116 / {frame.camera} / {String(frame.frame).padStart(2, '0')}</span>
      </div>
      <div className="comparison-top">
        <div className="segments" role="group" aria-label="Comparison model">
          {reviewers.map(({ id, label }) => <button key={id} type="button" aria-pressed={selected === id}
            onClick={() => { cancelReplay(); select(id); setSplit(50); }}>{label}</button>)}
        </div>
      </div>
      <div className="comparison-viewport" style={{ '--split': `${split}%` }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          cancelReplay();
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          control.current.focus({ preventScroll: true });
          move(event);
        }}
        onPointerMove={(event) => { if (dragging.current) move(event); }}
        onLostPointerCapture={() => { dragging.current = false; }}>
        <Frame frame={frame} boxes={frame.arms.detector} />
        <Frame frame={frame} boxes={frame.arms[selected]} tone="tuned" className="comparison-after" />
        <span className="image-label image-label-left nowrap">RT-DETR <span>+ harness</span></span>
        <span className="image-label image-label-right tuned-text">{model.label}</span>
        <span className="viewfinder" aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="split-line" aria-hidden="true"><span><ArrowsLeftRightIcon size={20} weight="bold" /></span></span>
        <input ref={control} type="range" min="0" max="100" step="1" value={split}
          className="comparison-range" aria-label="Before and after split"
          aria-valuetext={`${Math.round(split)} percent baseline visible`}
          onChange={(event) => { cancelReplay(); setSplit(Number(event.target.value)); }} />
      </div>
      <div className="instrument-readout">
        <span>Drag to compare</span>
        <button className="replay-button" type="button" onClick={replay}><PlayIcon size={14} /> Replay review</button>
      </div>
      <div className="comparison-bottom">
        <div className="thumbnails" role="group" aria-label="Held out frames">
          {examples.map((item, index) => (
            <button type="button" aria-pressed={frameIndex === index} key={item.camera} onClick={() => { cancelReplay(); setFrame(index); setSplit(50); }}>
              <img src={item.image} alt="" width="64" height="36" /><span className="mono">{item.camera}</span>
            </button>
          ))}
        </div>
        <div className="comparison-summary" aria-live="polite">
          <p className="counts">
            Removed <b>{counts.removed}</b><i>·</i>Kept <b>{counts.kept}</b><i>·</i>Adjusted <b>{counts.fixed}</b>
            {counts.added > 0 && <><i>·</i>Newly visible <b>{counts.added}</b></>}
          </p>
          <p className="frame-score">Frame F1: {displayF1(frame.scores.detector.f1)} <span className="nowrap">RT-DETR</span> → <b>{displayF1(frame.scores[selected].f1)}</b> {model.label}</p>
        </div>
      </div>
      <p className="frame-caption">
        Selected examples show where review helped. <a href="/results/">See the full benchmark</a>.
      </p>
      <p className="frame-credit">
        <a href={dataset}>TEST_116</a> · <a href={meva}>MEVA by Kitware / IARPA DIVA</a> (<a href={mevaLicense}>CC BY 4.0</a>) · Relabel overlays
      </p>
    </section>
  );
}
