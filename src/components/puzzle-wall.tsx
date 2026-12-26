import Link from "next/link";
import { ExtensionIcon } from "@/components/extension-icon";
import { gridSides, piecePath } from "@/lib/puzzle";
import { extensionPath, STORE_INFO, type Store } from "@/lib/stores";

export type WallItem = { store: Store; id: string; label: string; iconUrl: string | null };

const PIECE = 100;

/** Popular extensions as a jigsaw. Each piece links to its extension and lifts out when pointed at. */
export function PuzzleWall({
  items,
  columns,
  className = "",
}: {
  items: WallItem[];
  columns: number;
  className?: string;
}) {
  const rows = Math.ceil(items.length / columns);
  // The top right piece already sits loose. In a corner it can't cover its neighbours' names.
  const loose = columns - 1;
  const cells = items.map((item, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    return { item, index, row, column, path: piecePath(PIECE, gridSides(row, column, rows, columns)) };
  });

  return (
    <ul
      className={`relative ${className}`}
      style={{ aspectRatio: `${columns} / ${rows}` }}
      aria-label="Popular extensions"
    >
      <li aria-hidden="true" className="absolute inset-0">
        <svg viewBox={`0 0 ${columns * PIECE} ${rows * PIECE}`} className="size-full">
          {cells.map(({ index, row, column, path }) => (
            <path
              key={index}
              d={path}
              transform={`translate(${column * PIECE} ${row * PIECE})`}
              className="fill-mint-deep stroke-mint"
              strokeWidth={2}
            />
          ))}
        </svg>
      </li>
      {cells.map(({ item, index, row, column, path }) => (
        <li
          key={`${item.store}/${item.id}`}
          className={`pointer-events-none absolute hover:z-20 has-[a:focus-visible]:z-20 ${index === loose ? "z-10" : ""}`}
          style={{
            left: `${(column / columns) * 100}%`,
            top: `${(row / rows) * 100}%`,
            width: `${100 / columns}%`,
            height: `${100 / rows}%`,
          }}
        >
          <Link
            href={extensionPath(item.store, item.id)}
            prefetch={false}
            className="piece block size-full"
            title={`${item.label}, ${STORE_INFO[item.store].label}`}
          >
            <span className="piece-lift relative block size-full" data-loose={index === loose}>
              <svg
                viewBox={`0 0 ${PIECE} ${PIECE}`}
                className="absolute inset-0 size-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d={path}
                  strokeWidth={2}
                  className={`piece-shape pointer-events-auto stroke-mint ${
                    (row + column) % 2 ? "fill-white" : "fill-mint-pale"
                  }`}
                />
              </svg>
              {/* Knobs reach in up to 24.5% from each edge, and side knobs span 37.5% to 62.5% of the height.
                  The icon fits between the side knobs. The name fits below them, above the bottom one. */}
              <span className="absolute top-[27%] left-[34%] w-[32%]">
                <ExtensionIcon src={item.iconUrl} name={item.label} size={40} fluid />
              </span>
              <span className="absolute inset-x-0 top-[64%] text-center text-[11.5px] leading-[1.1] font-medium whitespace-nowrap xl:text-[13px]">
                {item.label}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
