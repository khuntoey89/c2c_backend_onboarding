"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Box } from "@mui/material";
import { useMe, isHr } from "@/lib/auth";
import { LoadingState } from "@/components/States";

export default function Home() {
  const { data: me, isLoading } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (isLoading) return;
    if (!me) router.replace("/login");
    else if (me.kind === "newhire") router.replace("/portal");
    else router.replace(isHr(me) ? "/dashboard" : "/my-tasks");
  }, [me, isLoading, router]);
  return <Box sx={{ p: 4 }}><LoadingState /></Box>;
}
