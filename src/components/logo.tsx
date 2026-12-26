import { piecePath } from "@/lib/puzzle";

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="-1.5 -1.5 31 31">
      <path
        d={piecePath(22, [-1, 1, 1, -1])}
        className="fill-cobalt stroke-cobalt"
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </svg>
  );
}
