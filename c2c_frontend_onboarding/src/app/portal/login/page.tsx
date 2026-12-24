import { Suspense } from "react";
import LoginScreen from "@/components/LoginScreen";
export default function PortalLogin() {
  return <Suspense fallback={null}><LoginScreen initialTab="newhire" /></Suspense>;
}
