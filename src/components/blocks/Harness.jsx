import { useState } from 'react';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react';
import { Frame } from '../ui/Frame.jsx';
import Link from '../ui/Link.jsx';
import { dataset, meva, mevaLicense } from '../../lib/constants.js';

const stages = ['Detect', 'Review', 'Clean', 'Result'];

export default function Harness({ frame }) {
  const [stage, setStage] = useState(0);
  const [boxIndex, setBox] = useState(0);
  const { raw, reviewed, confidence, traces, labels, before, after } = frame.harness;
  const final = frame.arms.qwen35;
  const trace = traces[boxIndex];
  return (
    <div className="harness">
      <div className="stage-nav segments" role="group" aria-label="Harness stage">
        {stages.map((name, index) => <button type="button" key={name} aria-pressed={stage === index} onClick={() => setStage(index)}>
          <span className="mono" aria-hidden="true">0{index + 1}</span>{name}
        </button>)}
      </div>
      <div className="harness-grid">
        <div className="harness-visual panel">
          <div className="visual-header"><span>{[<>Raw <span className="nowrap">RT-DETR</span> + ByteTrack</>, `Proposal ${trace.id} · full frame`, 'After confidence filter and NMS', 'Final boxes and human labels'][stage]}</span><span className="mono">{frame.camera} / {String(frame.frame).padStart(2, '0')}</span></div>
          <div className="harness-frame">
            <Frame frame={frame} boxes={[raw, [trace], final, final][stage]} tone={['baseline', 'review', 'tuned', 'tuned'][stage]} />
          </div>
          {stage === 1 && <div className="crop-block"><span>Padded proposal crop</span><Frame frame={frame} boxes={[trace]} tone="review" crop={trace.crop} /></div>}
          {stage === 3 && <div className="label-block"><span>Human labels</span><Frame frame={frame} boxes={labels} tone="labels" /></div>}
          <p className="frame-caption"><Link href={dataset}>TEST_116</Link> · <Link href={meva}>MEVA footage by Kitware / IARPA DIVA</Link> (<Link href={mevaLicense}>CC BY 4.0</Link>) · Boxes and crop added by Relabel</p>
        </div>
        <article className="panel stage-detail" aria-live="polite">
          {stage === 0 && <>
            <h2>Detect</h2>
            <p>A fast detector (<span className="nowrap">RT-DETR</span>) proposes initial boxes. ByteTrack links them across frames so the reviewer judges each track.</p>
            <p className="large-count mono">{raw.length}<small> raw proposals</small></p>
            <button type="button" className="button" onClick={() => setStage(1)}>Review a proposal <CaretRightIcon size={16} /></button>
          </>}
          {stage === 1 && <>
            <h2>Review</h2>
            <p>Relabel Qwen 35B sees the full frame and a crop. A track is removed only when every sampled frame votes to remove it.</p>
            <div className="trace-stepper">
              <span><b className="mono">{trace.id}</b> · {trace.class} · <span className="mono">{boxIndex + 1}/{traces.length}</span></span>
              <div>
                <button className="icon-button" type="button" aria-label="Previous proposal" disabled={boxIndex === 0} onClick={() => setBox(boxIndex - 1)}><CaretLeftIcon size={16} /></button>
                <button className="icon-button" type="button" aria-label="Next proposal" disabled={boxIndex === traces.length - 1} onClick={() => setBox(boxIndex + 1)}><CaretRightIcon size={16} /></button>
              </div>
            </div>
            <h3>Prompt <small>Reconstructed from the evaluation template and draft</small></h3>
            <pre tabIndex="0">{trace.prompt}</pre>
            <h3>Model reply <small>Verbatim evaluation log</small></h3>
            <pre tabIndex="0" key={trace.id} className="terminal-reply">{trace.reply}</pre>
          </>}
          {stage === 2 && <>
            <h2>Clean</h2>
            <p>The harness drops low confidence boxes, then removes overlapping duplicates of the same class.</p>
            <dl className="clean-steps">
              <div><dt>After review</dt><dd>{reviewed.length}</dd></div>
              <div><dt>Confidence ≥ 0.45</dt><dd>{reviewed.length} → {confidence.length}</dd></div>
              <div><dt>Classwise NMS at 0.70 IoU</dt><dd>{confidence.length} → {final.length}</dd></div>
            </dl>
            <button type="button" className="button" onClick={() => setStage(3)}>Compare to human labels <CaretRightIcon size={16} /></button>
          </>}
          {stage === 3 && <>
            <h2>Result</h2>
            <p>Boxes are compared to exhaustive human labels at 0.50 IoU, using the same matching rule as the benchmark.</p>
            <table className="result-table">
              <thead><tr><th scope="col">This frame</th><th scope="col"><span className="nowrap">RT-DETR</span><br />+ harness</th><th scope="col">Relabel Qwen<br />35B</th></tr></thead>
              <tbody>{[['tp', 'True positives (correct)'], ['fp', 'False positives (false alarms)'], ['fn', 'False negatives (missed)']].map(([key, name]) => (
                <tr key={key}><th scope="row">{name}</th><td>{before[key]}</td><td>{after[key]}</td></tr>
              ))}</tbody>
            </table>
            <a className="text-link" href="/results/">See the full benchmark →</a>
          </>}
        </article>
      </div>
    </div>
  );
}
