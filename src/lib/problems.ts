import { capitalise } from "@/lib/format";
import { STORE_INFO, storeName, type Store } from "@/lib/stores";

export const PROBLEM_CODES = [
  "not-found",
  "no-such-version",
  "not-served",
  "too-large",
  "busy",
  "network",
  "bad-package",
  "tampered",
  "rate-limited",
] as const;

export type ProblemCode = (typeof PROBLEM_CODES)[number];

export type Problem = { title: string; detail: string; status: number };

export function isProblemCode(value: unknown): value is ProblemCode {
  return typeof value === "string" && (PROBLEM_CODES as readonly string[]).includes(value);
}

/** What to tell people when something goes wrong, and what they can do about it. */
export function describeProblem(code: ProblemCode, store: Store): Problem {
  const { label, owner } = STORE_INFO[store];
  switch (code) {
    case "not-found":
      return {
        title: `This extension isn't in ${storeName(store)}`,
        detail:
          "Check the link or ID for a missing character. The developer or the store may also have removed it.",
        status: 404,
      };
    case "no-such-version":
      return {
        title: `${capitalise(storeName(store))} doesn't have that version`,
        detail: "It may have been removed. The extension's page lists the versions that are still there.",
        status: 404,
      };
    case "not-served":
      return {
        title: `${capitalise(storeName(store))} won't hand out this file`,
        detail:
          store === "chrome"
            ? "It may have been removed, be private or paid, or still use Manifest V2, which the Chrome Web Store no longer serves. Edge Add-ons and Firefox Add-ons sometimes still have those."
            : "It may have been removed, be private, or not be offered in this region.",
        status: 404,
      };
    case "too-large":
      return {
        title: "This package is too big to open here",
        detail: "You can still download it, but the source and access report aren't available.",
        status: 413,
      };
    case "busy":
      return {
        title: `${owner} is limiting requests right now`,
        detail: "Wait a minute, then try again.",
        status: 503,
      };
    case "network":
      return {
        title: `Couldn't get the file from ${storeName(store)}`,
        detail: "The connection dropped before the download finished. Try again.",
        status: 502,
      };
    case "bad-package":
      return {
        title: "This file can't be read",
        detail: `${label} sent something that isn't a working extension package.`,
        status: 502,
      };
    case "tampered":
      return {
        title: "This file failed its signature check",
        detail:
          "It may have been changed on its way here, so it wasn't passed on to you. Try again in a few minutes.",
        status: 502,
      };
    case "rate-limited":
      return {
        title: "That's a lot of requests at once",
        detail: "Wait a minute, then try again.",
        status: 429,
      };
  }
}
