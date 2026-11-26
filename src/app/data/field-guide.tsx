"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { FieldGuideRow } from "@/lib/db/data-overview";

// Searchable field guide. 86 rows, so filtering in the browser is fine.
export function FieldGuide({ rows }: { rows: FieldGuideRow[] }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) =>
      [r.source_table, r.field, r.data_type, r.meaning].some((v) => v?.toLowerCase().includes(needle)),
    );
  }, [rows, q]);

  return (
    <div className="space-y-3">
      <label className="block text-sm">
        <span className="sr-only">Search the field guide</span>
        <Input
          placeholder="Search fields, e.g. reach, verification, campaign_id"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={100}
          className="max-w-md"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Showing {filtered.length} of {rows.length} fields
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Source file</TableHead>
            <TableHead>Field</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Meaning</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="whitespace-nowrap text-muted-foreground">{r.source_table}</TableCell>
              <TableCell className="whitespace-nowrap font-mono text-xs">{r.field}</TableCell>
              <TableCell className="whitespace-nowrap">{r.data_type}</TableCell>
              <TableCell className="whitespace-normal">{r.meaning}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
