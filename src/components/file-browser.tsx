"use client";

import { useRef, useState } from "react";
import { CodeSearch } from "@/components/code-search";
import { CodeView, type Spot } from "@/components/code-view";
import { FileTree, type TreeEntry } from "@/components/file-tree";
import type { PackageFile } from "@/lib/files";
import type { Store } from "@/lib/stores";

type Props = {
  store: Store;
  id: string;
  version: string | null;
  entries: TreeEntry[];
  initialFile: PackageFile;
};

type Panel = "files" | "search";

/** Browse and search an extension's source without installing it. */
export function FileBrowser({ store, id, version, entries, initialFile }: Props) {
  const [panel, setPanel] = useState<Panel>("files");
  const [file, setFile] = useState(initialFile);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [selected, setSelected] = useState(initialFile.path);
  const [problem, setProblem] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  const target = `${store}/${encodeURIComponent(id)}?${new URLSearchParams(version ? { v: version } : {})}`;
  const fileUrl = (path: string) => `/api/file/${target}&path=${encodeURIComponent(path)}`;

  async function open(path: string, nextSpot: Spot | null = null) {
    request.current?.abort();
    setSelected(path);
    setProblem(null);
    if (path === file.path) {
      setSpot(nextSpot);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch(fileUrl(path), { signal: controller.signal });
      const body = await response.json();
      if (!response.ok) {
        setProblem(String(body.error));
        return;
      }
      setFile(body as PackageFile);
      setSpot(nextSpot);
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error);
      setProblem("Couldn't load that file. Check your connection and try again.");
    }
  }

  const isLoading = selected !== file.path && problem === null;

  return (
    <div className="grid overflow-hidden rounded-[14px] border border-ink bg-white lg:h-[680px] lg:grid-cols-[320px_1fr]">
      <div className="flex h-80 min-h-0 flex-col border-b border-ink lg:h-auto lg:border-r lg:border-b-0">
        <div
          role="group"
          aria-label="Find files by"
          className="grid grid-cols-2 border-b border-line text-sm font-semibold"
        >
          <PanelButton isActive={panel === "files"} onClick={() => setPanel("files")}>
            All files
          </PanelButton>
          <PanelButton isActive={panel === "search"} onClick={() => setPanel("search")}>
            Search the code
          </PanelButton>
        </div>
        {/* Both stay mounted so that switching back keeps open folders and results. */}
        <div className={panel === "files" ? "contents" : "hidden"}>
          <FileTree entries={entries} selected={selected} onSelect={(path) => void open(path)} />
        </div>
        <div className={panel === "search" ? "contents" : "hidden"}>
          <CodeSearch
            endpoint={`/api/code/${target}`}
            onOpen={(match) => void open(match.path, { index: match.index, length: match.match.length })}
          />
        </div>
      </div>
      <div className="relative h-[520px] min-w-0 lg:h-auto lg:min-h-0" aria-busy={isLoading}>
        {problem ? (
          <p role="alert" className="p-6 text-high">
            {problem}
          </p>
        ) : (
          <div className={`h-full transition-opacity ${isLoading ? "opacity-50" : ""}`}>
            <CodeView key={file.path} file={file} spot={spot} imageUrl={`${fileUrl(file.path)}&raw=1`} />
          </div>
        )}
      </div>
    </div>
  );
}

function PanelButton({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={`px-3 py-3 transition-colors focus-visible:-outline-offset-3 ${
        isActive ? "bg-ink text-white" : "text-ink hover:bg-mint-pale"
      }`}
    >
      {children}
    </button>
  );
}
