import { knobPath } from "@/lib/puzzle";

type Props = {
  side: "left" | "right";
  scale?: number;
  /** Sets the fill to the block's colour and the stroke to the page's. */
  className: string;
};

/**
 * Joins two blocks like puzzle pieces. Put it inside a `relative` block: the knob sticks out of
 * that side, and its outline, in the page colour, cuts the matching notch in the neighbour.
 */
export function Knob({ side, scale = 100, className }: Props) {
  const reach = Math.ceil(scale * 0.245) + 6;
  const height = Math.ceil(scale * 0.28) + 12;
  const box = { x: side === "left" ? -reach : 0, y: -height / 2, width: reach, height };
  const viewBox = `${box.x} ${box.y} ${reach} ${height}`;
  return (
    <svg
      aria-hidden="true"
      width={reach}
      height={height}
      viewBox={viewBox}
      className={`pointer-events-none absolute top-1/2 -translate-y-1/2 overflow-visible ${
        side === "left" ? "right-full" : "left-full"
      } ${className}`}
    >
      {/* The inner svg clips the outline at the edge, so none of it lands on the block itself. */}
      <svg {...box} viewBox={viewBox} overflow="hidden">
        <path d={knobPath(scale, side)} fill="none" strokeWidth={8} />
      </svg>
      <path d={knobPath(scale, side, 1)} stroke="none" />
    </svg>
  );
}
