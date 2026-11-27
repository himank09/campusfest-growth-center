"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { updateDecisionRuleAction } from "@/app/actions";
import { inputCls, useWrite } from "@/components/manage/form-kit";

export type RuleRow = { key: string; value: number; description: string; updated_by: string | null; updated_at: string };

/** Edit the thresholds behind the Scale / Change / Stop / Watch calls. Saved changes are logged. */
export function RulesEditor({ rules }: { rules: RuleRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Rule</TableHead>
          <TableHead className="w-48">Value</TableHead>
          <TableHead>Last changed by</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rules.map((r) => (
          <RuleEdit key={r.key} r={r} />
        ))}
      </TableBody>
    </Table>
  );
}

function RuleEdit({ r }: { r: RuleRow }) {
  const [v, setV] = useState(String(r.value));
  const { run, pending, errors } = useWrite();
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <span className="font-mono text-xs">{r.key}</span>
        <span className="block text-xs text-muted-foreground">{r.description}</span>
      </TableCell>
      <TableCell>
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateDecisionRuleAction({ key: r.key, value: v }), "Rule saved; calls recalculated");
          }}
        >
          <input
            type="number"
            step="any"
            min={0}
            value={v}
            onChange={(e) => setV(e.target.value)}
            aria-label={`Value of ${r.key}`}
            className={`${inputCls} w-24 text-right`}
          />
          {Number(v) !== Number(r.value) && (
            <Button type="submit" size="sm" disabled={pending}>
              Save
            </Button>
          )}
        </form>
        {errors.value && <p className="text-xs text-destructive">{errors.value}</p>}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">{r.updated_by ?? "—"}</TableCell>
    </TableRow>
  );
}
