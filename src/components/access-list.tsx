import type { AccessItem, Level } from "@/lib/access";

export const LEVEL_LABEL: Record<Level, string> = {
  high: "High access",
  medium: "Moderate access",
  low: "Low access",
};

export const LEVEL_STYLE: Record<Level, string> = {
  high: "bg-high-pale text-high",
  medium: "bg-medium-pale text-medium",
  low: "bg-low-pale text-low",
};

const LEVELS: Level[] = ["high", "medium", "low"];

/** Permissions grouped by how far they reach, most far-reaching first. */
export function AccessList({ items }: { items: AccessItem[] }) {
  return (
    <div className="space-y-8">
      {LEVELS.map((level) => {
        const group = items.filter((item) => item.level === level);
        if (group.length === 0) return null;
        return (
          <section key={level}>
            <h3
              className={`inline-block rounded-md px-2.5 py-1 text-base font-semibold tracking-normal ${LEVEL_STYLE[level]}`}
            >
              {LEVEL_LABEL[level]}
            </h3>
            <ul className="mt-2 divide-y divide-line">
              {group.map((item) => (
                <li
                  key={`${item.source}:${item.title}`}
                  className="grid grid-cols-1 gap-x-6 gap-y-1 py-3 sm:grid-cols-[1fr_auto] sm:items-baseline"
                >
                  <div>
                    <p className="text-[17px] leading-snug font-medium">{item.title}</p>
                    {item.detail && (
                      <p className="mt-1 text-[15px] leading-normal text-ink-soft">{item.detail}</p>
                    )}
                  </div>
                  <code className="font-mono text-[13px] wrap-anywhere text-ink-soft sm:max-w-44 sm:text-right">
                    {item.source}
                  </code>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
