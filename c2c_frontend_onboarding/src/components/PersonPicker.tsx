"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Autocomplete, TextField } from "@mui/material";
import { get } from "@/lib/api";
import type { DirectoryEntry } from "@/lib/types";

/** Search the (fictional) company staff directory. */
export function PersonPicker({ label, value, onChange }: { label: string; value: DirectoryEntry | null; onChange: (v: DirectoryEntry | null) => void }) {
  const [input, setInput] = useState("");
  const q = useQuery({ queryKey: ["directory", input], queryFn: () => get<DirectoryEntry[]>(`/directory?q=${encodeURIComponent(input)}`) });
  return (
    <Autocomplete
      options={q.data ?? []} value={value} onChange={(_, v) => onChange(v)} onInputChange={(_, v) => setInput(v)} loading={q.isLoading}
      getOptionLabel={o => `${o.displayName}${o.nickname ? ` (${o.nickname})` : ""} · ${o.positionName ?? o.departmentCode ?? ""}`}
      isOptionEqualToValue={(a, b) => a.employeeId === b.employeeId} filterOptions={x => x}
      renderInput={p => <TextField {...p} label={label} />} noOptionsText="ไม่พบพนักงาน"
    />
  );
}
