"use client";
import { useQuery } from "@tanstack/react-query";
import { ApiError, get } from "./api";
import type { Me } from "./types";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try { return await get<Me>("/me"); }
      catch (e) { if (e instanceof ApiError && e.status === 401) return null; throw e; }
    },
    staleTime: 60_000,
  });
}

export const isHr = (me?: Me | null) => !!me?.roles.includes("HR");
