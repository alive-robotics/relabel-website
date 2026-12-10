export function Boxes({ boxes, width, height, tone = 'baseline', crop }) {
  const view = crop ?? [0, 0, width, height];
  return (
    <svg className={`frame-boxes tone-${tone}`} aria-hidden="true"
      viewBox={`${view[0]} ${view[1]} ${view[2] - view[0]} ${view[3] - view[1]}`}>
      {boxes.map(({ id, box: [x1, y1, x2, y2] }) => (
        <rect key={id} x={x1 * width} y={y1 * height} width={(x2 - x1) * width} height={(y2 - y1) * height}
          vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

export function Frame({ frame, boxes, tone, crop, className = '' }) {
  const { image, camera, width, height, alt = `CCTV frame from MEVA camera ${camera}` } = frame;
  if (crop) {
    const cropWidth = crop[2] - crop[0];
    const cropHeight = crop[3] - crop[1];
    return (
      <figure className={`frame crop-frame ${className}`} style={{ '--crop-ratio': cropWidth / cropHeight }}>
        <svg role="img" aria-label={`Padded proposal crop from camera ${camera}`}
          viewBox={`${crop[0]} ${crop[1]} ${cropWidth} ${cropHeight}`}>
          <image href={image} width={width} height={height} />
        </svg>
        <Boxes boxes={boxes} width={width} height={height} tone={tone} crop={crop} />
      </figure>
    );
  }
  return (
    <figure className={`frame ${className}`}>
      <img src={image} alt={alt} width={width} height={height} />
      <Boxes boxes={boxes} width={width} height={height} tone={tone} />
    </figure>
  );
}
