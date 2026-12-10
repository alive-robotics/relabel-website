import { useState } from 'react';
import { benchmark, grpo } from '../../lib/constants.js';

const ticks = [0, 25, 50, 75, 100];
const metrics = [['f1', 'F1'], ['precision', 'Precision'], ['recall', 'Recall']];
const grid = ticks.map((value) => <line key={value} x1={value} x2={value} y1="0" y2="24" vectorEffect="non-scaling-stroke" />);

function Axis() {
  return <div className="chart-axis" aria-hidden="true">{ticks.map((value) => <span key={value} style={{ left: `${value}%` }}>{value}%</span>)}</div>;
}

function Plot({ rows, metric }) {
  const reference = benchmark.find(({ id }) => id === 'detector')[metric];
  return (
    <div className="chart chart-bars">
      {rows.map(({ id, label, detail, tuned, [metric]: value }) => (
        <div className="chart-row" key={id}>
          <span className="chart-label"><span className={id === 'detector' ? 'nowrap' : undefined}>{label}</span><small>{detail}</small></span>
          <svg className="chart-track" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
            <g className="chart-grid">{grid}</g>
            <rect className={tuned ? 'bar-tuned' : 'bar-reference'} x="0" y="5" width={value} height="14" rx="0.5" />
            <line className="reference-tick" x1={reference} x2={reference} y1="0" y2="24" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className={`chart-value mono ${tuned ? 'tuned-text' : ''}`}>{value.toFixed(1)}<small>%</small></span>
        </div>
      ))}
      <Axis />
    </div>
  );
}

export default function Benchmarks({ compact = false }) {
  const [metric, select] = useState('f1');
  const rows = compact ? benchmark.filter(({ id, tuned }) => id === 'detector' || tuned) : benchmark;
  return (
    <div className="panel chart-panel">
      <div className="panel-head">
        <h3>{compact ? 'Overall accuracy (F1) on TEST_116' : 'Detection scores on TEST_116'}</h3>
        {!compact && <div className="segments" role="group" aria-label="Benchmark metric">
          {metrics.map(([id, name]) => <button type="button" key={id} aria-pressed={metric === id} onClick={() => select(id)}>{name}</button>)}
        </div>}
      </div>
      <div aria-live="polite" aria-label={`${metrics.find(([id]) => metric === id)[1]} scores from zero to one hundred percent`}>
        <p className="reference-key">Dashed line: <span className="nowrap">RT-DETR</span> + harness</p>
        <Plot rows={rows} metric={metric} />
      </div>
    </div>
  );
}

export function Dumbbells() {
  return (
    <div className="panel chart-panel">
      <div className="chart-legend"><span><i className="point-before" />SFT</span><span><i className="point-after" />Offline GRPO</span></div>
      <div className="chart chart-dumbbells">
        {grpo.map(({ model, val, test }) => (
          <div key={model} className="dumbbell-model">
            <h3>{model}</h3>
            {[['VAL_80', val], ['TEST_116', test]].map(([split, [sft, grpo]]) => (
              <div className="chart-row" key={split}>
                <span className="chart-label">{split}</span>
                <svg className="chart-track" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
                  <g className="chart-grid">{grid}</g>
                  <line x1={sft} x2={grpo} y1="12" y2="12" className="dumbbell-line" vectorEffect="non-scaling-stroke" />
                </svg>
                <div className="dumbbell-points" aria-hidden="true">
                  <i className="point-before" style={{ left: `${sft}%` }} /><i className="point-after" style={{ left: `${grpo}%` }} />
                </div>
                <span className="chart-value mono"><span className="sr-only">SFT </span>{sft.toFixed(1)}<span aria-hidden="true"> → </span><span className="sr-only">, GRPO </span>{grpo.toFixed(1)}<small>%</small></span>
              </div>
            ))}
          </div>
        ))}
        <Axis />
      </div>
    </div>
  );
}

export function Thresholds() {
  return (
    <div className="panel chart-panel">
      <div className="chart-legend"><span><i className="point-before" />Confidence ≥ 0.30</span><span><i className="point-reference" />Confidence ≥ 0.45</span><span><i className="point-after" />Fine tuned at ≥ 0.45</span></div>
      <div className="chart chart-threshold">
        {benchmark.map(({ id, label, detail, tuned, f1Low, f1 }) => (
          <div className="chart-row" key={id}>
            <span className="chart-label"><span className={id === 'detector' ? 'nowrap' : undefined}>{label}</span><small>{detail}</small></span>
            <svg className="chart-track" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
              <g className="chart-grid">{grid}</g>
              <line x1={f1Low} x2={f1} y1="12" y2="12" className="dumbbell-line" vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="dumbbell-points" aria-hidden="true">
              <i className="point-before" style={{ left: `${f1Low}%` }} /><i className={tuned ? 'point-after' : 'point-reference'} style={{ left: `${f1}%` }} />
            </div>
            <span className="chart-value mono"><span className="sr-only">0.30: </span>{f1Low.toFixed(1)}<span aria-hidden="true"> → </span><span className="sr-only">, 0.45: </span>{f1.toFixed(1)}<small>%</small></span>
          </div>
        ))}
        <Axis />
      </div>
    </div>
  );
}
