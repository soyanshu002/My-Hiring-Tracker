"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { parseSharedJobPayload } from "@/lib/pwa/share-parser";

function ShareTargetHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const title = searchParams.get("title") ?? "";
    const text = searchParams.get("text") ?? "";
    const url = searchParams.get("url") ?? "";

    const parsed = parseSharedJobPayload({ title, text, url });
    try {
      sessionStorage.setItem("applyeasy_shared_jd", JSON.stringify(parsed));
    } catch {
      // Ignore storage failures
    }

    const nextParams = new URLSearchParams();
    nextParams.set("shared", "1");
    if (parsed.jdUrl) nextParams.set("url", parsed.jdUrl);
    if (parsed.source) nextParams.set("source", parsed.source);

    router.replace(`/add-jd?${nextParams.toString()}`);
  }, [searchParams, router]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-xs text-neutral-400">
      <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
      <span>Sending shared job into Add JD...</span>
    </div>
  );
}

export default function ShareTargetPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-neutral-400">
          Loading shared job...
        </div>
      }
    >
      <ShareTargetHandler />
    </Suspense>
  );
}
