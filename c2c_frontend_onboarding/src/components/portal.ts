"use client";
import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api";
import type { NewHireHome } from "@/lib/types";

export const useHome = () => useQuery({ queryKey: ["newhire-home"], queryFn: () => get<NewHireHome>("/newhire/me"), refetchInterval: 60_000 });
