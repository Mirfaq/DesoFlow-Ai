// The picture of a design in the studio: the rendered outfit when there is one, otherwise the fabric photo.
// Never a drawn garment.
export default function OutfitImage({ render, fabric, alt = "", className = "" }) {
  const src = render || (fabric && fabric.src) || null;
  if (!src) {
    return (
      <div className={`oi oi-empty ${className}`}>
        <span>Your outfit will appear here</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`oi ${render ? "oi-render" : "oi-fabric"} ${className}`} src={src} alt={alt} draggable={false} />
  );
}
