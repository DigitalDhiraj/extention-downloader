import type { ProblemCode } from "@/lib/problems";

/** An expected failure with a code that `describeProblem` can explain to the visitor. */
export class StoreProblem extends Error {
  constructor(readonly code: ProblemCode) {
    super(code);
    this.name = "StoreProblem";
  }
}

/** Unexpected errors are logged and shown as a plain connection problem. */
export function toProblemCode(error: unknown): ProblemCode {
  if (error instanceof StoreProblem) return error.code;
  console.error("Unexpected error while talking to a store:", error);
  return "network";
}
