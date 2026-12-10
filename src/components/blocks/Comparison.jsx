import { useRef, useState } from 'react';
import { ArrowRightIcon, ArrowsLeftRightIcon } from '@phosphor-icons/react';
import { Frame } from '../ui/Frame.jsx';
import { compareBoxes } from '../../lib/comparison.js';
import { meva, mevaLicense, models } from '../../lib/constants.js';

const reviewers = models.filter(({ repo }) => repo);
const displayF1 = (value) => `${Number(value.toFixed(1))}%`;

export default function Comparison({ examples }) {
  const [selected, select] = useState('qwen35');
  const [frameIndex, setFrame] = useState(0);
  const [split, setSplit] = useState(50);
  const control = useRef(null);
  const dragging = useRef(false);
  const frame = examples[frameIndex];
  const model = reviewers.find(({ id }) => id === selected);
  const { removed, kept, fixed, added } = compareBoxes(frame.arms.detector, frame.arms[selected]);

  function move(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    setSplit(Math.round(Math.min(100, Math.max(0, (event.clientX - left) / width * 100))));
  }
  return (
    <section className="comparison panel" aria-label="Compare detector and reviewer boxes">
      <h2 className="sr-only">Frame comparison</h2>
      <div className="segments" role="group" aria-label="Comparison model">
        {reviewers.map(({ id, label }) => <button key={id} type="button" aria-pressed={selected === id}
          onClick={() => { select(id); setSplit(50); }}>{label}</button>)}
      </div>
      <div className="comparison-viewport" style={{ '--split': `${split}%` }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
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
          onChange={(event) => setSplit(Number(event.target.value))} />
      </div>
      <div className="comparison-bottom">
        <div className="comparison-score" aria-live="polite" aria-atomic="true">
          <p>Frame F1</p>
          <p className="frame-score mono">
            <span className="detector-text"><span className="sr-only nowrap">RT-DETR: </span>{displayF1(frame.scores.detector.f1)}</span>
            <ArrowRightIcon size={22} aria-hidden="true" />
            <span className="tuned-text"><span className="sr-only">to {model.label}: </span>{displayF1(frame.scores[selected].f1)}</span>
          </p>
          <p className="sr-only">
            {model.label} removed {removed} detector boxes, kept {kept}, and adjusted {fixed}.
            {added > 0 && ` Newly visible boxes: ${added}.`}
          </p>
        </div>
        <div className="thumbnails" role="group" aria-label="Held out frames">
          {examples.map((item, index) => (
            <button type="button" aria-pressed={frameIndex === index} key={item.camera} onClick={() => { setFrame(index); setSplit(50); }}>
              <img src={item.image} alt="" width="64" height="36" /><span className="mono">{item.camera}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="frame-caption">
        Selected frames where review helped. <a className="nowrap" href="/results/">Full benchmark →</a> · <a href={meva}>MEVA by Kitware / IARPA DIVA</a> <span className="nowrap">(<a href={mevaLicense}>CC BY 4.0</a>)</span>
      </p>
    </section>
  );
}
