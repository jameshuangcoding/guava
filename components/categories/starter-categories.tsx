"use client";

import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";

import { CategorySwatch } from "@/components/guava/category-swatch";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { plural } from "@/lib/guava/format";
import {
  starterSuggestions,
  type StarterSuggestion,
} from "@/lib/guava/starter-categories";
import { useActions, useCategories, useTxns } from "@/lib/guava/store";

/** The starter categories this workspace doesn't have yet. */
export function useStarterSuggestions(): StarterSuggestion[] {
  const cats = useCategories();
  const txns = useTxns();
  return useMemo(() => starterSuggestions(cats, txns), [cats, txns]);
}

/** Ticked names, starting from each suggestion's default. */
function useTicked(suggestions: StarterSuggestion[]) {
  const [ticked, setTicked] = useState(
    () => new Set(suggestions.filter((s) => s.checked).map((s) => s.name)),
  );
  const toggle = (name: string, on: boolean) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(name);
      else next.delete(name);
      return next;
    });
  const picked = suggestions.filter((s) => ticked.has(s.name));
  return { ticked, toggle, picked };
}

function StarterList({
  suggestions,
  ticked,
  onToggle,
}: {
  suggestions: StarterSuggestion[];
  ticked: Set<string>;
  onToggle: (name: string, on: boolean) => void;
}) {
  return (
    <ul className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
      {suggestions.map((s) => (
        <li key={s.name}>
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-muted">
            <Checkbox
              checked={ticked.has(s.name)}
              onCheckedChange={(v) => onToggle(s.name, v === true)}
            />
            <CategorySwatch color={s.color} size={10} />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            {s.count > 0 && (
              <span className="text-xs text-ink-3 tabular">
                {plural(s.count, "expense")}
              </span>
            )}
          </label>
        </li>
      ))}
    </ul>
  );
}

const addLabel = (n: number) =>
  n ? `Add ${plural(n, "category", "categories")}` : "Add categories";

/** The empty Categories page: pick from the starter set, or make your own. */
export function StarterCategoriesPanel({
  onCreateOwn,
}: {
  onCreateOwn: () => void;
}) {
  const suggestions = useStarterSuggestions();
  const { ticked, toggle, picked } = useTicked(suggestions);
  const { addCats } = useActions();
  const imported = suggestions.some((s) => s.count > 0);

  return (
    <section className="rounded-xl border bg-surface p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-9 flex-none items-center justify-center rounded-full bg-muted text-ink-3 [&_svg]:size-4">
          <Sparkles />
        </span>
        <div>
          <h2 className="font-medium">Start with suggested categories</h2>
          <p className="mt-0.5 text-[13px] text-pretty text-ink-3">
            {imported
              ? "Ticked ones match expenses you've imported. You can rename, recolor or delete any of them later."
              : "Pick the ones you want. You can rename, recolor or delete any of them later."}
          </p>
        </div>
      </div>
      <StarterList
        suggestions={suggestions}
        ticked={ticked}
        onToggle={toggle}
      />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onCreateOwn}>
          Create your own
        </Button>
        <Button
          disabled={!picked.length}
          onClick={() =>
            addCats(picked.map(({ name, color }) => ({ name, color })))
          }
        >
          {addLabel(picked.length)}
        </Button>
      </div>
    </section>
  );
}

/** "Suggested" on a Categories page that already has categories. */
export function StarterCategoriesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        {/* Unmounts while closed, so each open starts from the defaults. */}
        <StarterDialogBody onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function StarterDialogBody({ onDone }: { onDone: () => void }) {
  const suggestions = useStarterSuggestions();
  const { ticked, toggle, picked } = useTicked(suggestions);
  const { addCats } = useActions();
  return (
    <div className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Suggested categories</DialogTitle>
        <DialogDescription>
          Common categories you don&apos;t have yet. Existing categories
          aren&apos;t changed.
        </DialogDescription>
      </DialogHeader>
      {suggestions.length ? (
        <StarterList
          suggestions={suggestions}
          ticked={ticked}
          onToggle={toggle}
        />
      ) : (
        <p className="text-sm text-ink-3">
          You already have every suggested category.
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button
          disabled={!picked.length}
          onClick={() => {
            addCats(picked.map(({ name, color }) => ({ name, color })));
            onDone();
          }}
        >
          {addLabel(picked.length)}
        </Button>
      </DialogFooter>
    </div>
  );
}
