"use client";

import { useMemo, useState } from "react";
import { formatBytes } from "@/lib/format";

export type TreeEntry = { path: string; size: number };

type Folder = { path: string; name: string; folders: Map<string, Folder>; files: TreeEntry[]; total: number };

type Props = { entries: TreeEntry[]; selected: string; onSelect: (path: string) => void };

/** Long lists of matches are cut off here. Narrowing the filter is quicker than scrolling. */
const MAX_FILTERED = 200;

export function FileTree({ entries, selected, onSelect }: Props) {
  const [filter, setFilter] = useState("");
  const root = useMemo(() => buildTree(entries), [entries]);
  const needle = filter.trim().toLowerCase();
  const filtered = needle ? entries.filter((entry) => entry.path.toLowerCase().includes(needle)) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-3">
        <input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filter files by name"
          placeholder="Filter by name"
          className="w-full rounded-md border border-line bg-white px-3 py-1.5 text-base placeholder:text-ink-soft sm:text-sm"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2 text-sm">
        {filtered ? (
          filtered.length === 0 ? (
            <p className="p-2 text-ink-soft">No file name contains “{filter.trim()}”.</p>
          ) : (
            <ul>
              {filtered.slice(0, MAX_FILTERED).map((entry) => (
                <FileRow
                  key={entry.path}
                  entry={entry}
                  label={entry.path}
                  depth={0}
                  selected={selected}
                  onSelect={onSelect}
                />
              ))}
              {filtered.length > MAX_FILTERED && (
                <li className="p-2 text-ink-soft">
                  {filtered.length - MAX_FILTERED} more. Type more to narrow it down.
                </li>
              )}
            </ul>
          )
        ) : (
          <FolderContents folder={root} depth={0} selected={selected} onSelect={onSelect} />
        )}
      </div>
    </div>
  );
}

type RowProps = { depth: number; selected: string; onSelect: (path: string) => void };

function FolderContents({ folder, ...row }: { folder: Folder } & RowProps) {
  const folders = [...folder.folders.values()].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <ul>
      {folders.map((child) => (
        <FolderRow key={child.path} folder={child} {...row} />
      ))}
      {folder.files.map((entry) => (
        <FileRow key={entry.path} entry={entry} label={entry.path.split("/").pop() ?? entry.path} {...row} />
      ))}
    </ul>
  );
}

function FolderRow({ folder, depth, selected, onSelect }: { folder: Folder } & RowProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-medium hover:bg-mint-pale"
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 10 10"
          className={`size-2.5 shrink-0 fill-ink-soft transition-transform ${isOpen ? "rotate-90" : ""}`}
        >
          <path d="M2 0.5 L8.5 5 L2 9.5 Z" />
        </svg>
        <span className="min-w-0 flex-1 truncate">{folder.name}</span>
        <span className="text-xs font-normal text-ink-soft tabular-nums">{folder.total}</span>
      </button>
      {isOpen && <FolderContents folder={folder} depth={depth + 1} selected={selected} onSelect={onSelect} />}
    </li>
  );
}

function FileRow({
  entry,
  label,
  depth,
  selected,
  onSelect,
}: { entry: TreeEntry; label: string } & RowProps) {
  const isSelected = entry.path === selected;
  return (
    <li>
      <button
        type="button"
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect(entry.path)}
        className={`flex w-full items-baseline gap-2 rounded-md py-1.5 pr-2 text-left ${
          isSelected ? "bg-ink text-white" : "hover:bg-mint-pale"
        }`}
        style={{ paddingLeft: 26 + depth * 14 }}
      >
        <span className="min-w-0 flex-1 truncate" title={entry.path}>
          {label}
        </span>
        <span className={`shrink-0 text-xs tabular-nums ${isSelected ? "text-white/80" : "text-ink-soft"}`}>
          {formatBytes(entry.size)}
        </span>
      </button>
    </li>
  );
}

function buildTree(entries: TreeEntry[]): Folder {
  const root: Folder = { path: "", name: "", folders: new Map(), files: [], total: 0 };
  for (const entry of [...entries].sort((a, b) => a.path.localeCompare(b.path))) {
    let folder = root;
    folder.total += 1;
    for (const name of entry.path.split("/").slice(0, -1)) {
      let next = folder.folders.get(name);
      if (!next) {
        next = { path: `${folder.path}${name}/`, name, folders: new Map(), files: [], total: 0 };
        folder.folders.set(name, next);
      }
      next.total += 1;
      folder = next;
    }
    folder.files.push(entry);
  }
  return root;
}
