import { useState } from 'react';
import { ImageSquareIcon, UploadSimpleIcon } from '@phosphor-icons/react';
import { compareBoxes } from '../../lib/comparison.js';
import { comparisonAnchor } from '../../lib/constants.js';
import { Frame } from '../ui/Frame.jsx';

const formats = ['image/jpeg', 'image/png', 'image/webp'];
const limit = 10 * 1024 * 1024;

function validBoxes(boxes) {
  return Array.isArray(boxes) && boxes.every((item) => item && typeof item.id === 'string' &&
    Array.isArray(item.box) && item.box.length === 4 &&
    item.box.every((value) => Number.isFinite(value) && value >= 0 && value <= 1) &&
    item.box[0] < item.box[2] && item.box[1] < item.box[3]);
}

export default function Upload({ endpoint }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function run(event) {
    event.preventDefault();
    if (!file || loading) return;
    setError('');
    setLoading(true);
    if (result) URL.revokeObjectURL(result.frame.image);
    setResult(null);
    const data = new FormData();
    data.set('image', file);
    const image = URL.createObjectURL(file);
    const preview = new Image();
    preview.src = image;
    try {
      await preview.decode();
      const response = await fetch(endpoint, { method: 'POST', body: data, signal: AbortSignal.timeout(180000) });
      if (!response.ok) throw new Error('Inference failed');
      const { before, after } = await response.json();
      if (!validBoxes(before) || !validBoxes(after)) throw new Error('Invalid inference response');
      setResult({ before, after, frame: { image, width: preview.naturalWidth, height: preview.naturalHeight, alt: 'Your uploaded image' } });
    } catch {
      URL.revokeObjectURL(image);
      setError('Could not review this image. Check that it opens normally, then try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel upload-panel">
      <div className="upload-mark"><ImageSquareIcon size={24} /></div>
      <div>
        {endpoint && <h3>Upload an image</h3>}
        <p>{endpoint ? 'Choose a JPEG, PNG or WebP up to 10 MB. Only submit images you have permission to share.' : 'Live uploads are coming. For now, compare saved results on held out frames.'}</p>
        {!endpoint && <a className="text-link" href={`#${comparisonAnchor}`}>Return to sample frames ↑</a>}
        {endpoint && <form className="upload-form" onSubmit={run}>
          <label className="button button-secondary">
            <UploadSimpleIcon size={18} />{file ? 'Change image' : 'Choose image'}
            <input type="file" accept={formats.join(',')} className="sr-only" disabled={loading} onChange={(event) => {
              const candidate = event.target.files[0];
              if (result) URL.revokeObjectURL(result.frame.image);
              setResult(null);
              if (!candidate) { setFile(null); return; }
              const warning = !formats.includes(candidate.type) ? 'Choose a JPEG, PNG or WebP image.' : candidate.size > limit ? 'Choose an image no larger than 10 MB.' : '';
              setError(warning);
              setFile(warning ? null : candidate);
              event.target.value = '';
            }} />
          </label>
          {file && <span className="filename">{file.name}</span>}
          <button type="submit" className="button" disabled={!file || loading}>{loading ? 'Reviewing image' : 'Run comparison'}</button>
        </form>}
        {error && <p role="alert" className="upload-error">{error}</p>}
        {loading && <><p role="status">Running detection and review.</p><div className="upload-skeleton" aria-hidden="true" /></>}
        {result && <UploadResult {...result} />}
      </div>
    </div>
  );
}

function UploadResult({ before, after, frame }) {
  const { removed, kept, fixed, added } = compareBoxes(before, after);
  return (
    <div className="upload-result">
      <p role="status">Removed {removed} · Kept {kept} · Fixed {fixed}{added > 0 && ` · Newly visible ${added}`}</p>
      <div className="upload-pair">
        <div><p>Detector + harness</p><Frame frame={frame} boxes={before} /></div>
        <div><p>After review</p><Frame frame={frame} boxes={after} tone="tuned" /></div>
      </div>
    </div>
  );
}
