import { describeProblem, type ProblemCode } from "@/lib/problems";
import type { Store } from "@/lib/stores";

export function ProblemNotice({ code, store }: { code: ProblemCode; store: Store }) {
  const { title, detail } = describeProblem(code, store);
  return (
    <div role="alert" className="rounded-[14px] bg-high-pale px-5 py-4 text-high">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 max-w-[65ch] leading-relaxed">{detail}</p>
    </div>
  );
}
