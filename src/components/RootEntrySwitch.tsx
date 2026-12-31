"use client";

import React, { useEffect, useState } from "react";
import WebLandingPage from "@/components/WebLandingPage";
import NativeAppLaunch from "@/components/NativeAppLaunch";

export default function RootEntrySwitch({
  initialIsNativeApp,
}: {
  initialIsNativeApp: boolean;
}) {
  const [isNativeApp, setIsNativeApp] = useState(initialIsNativeApp);

  useEffect(() => {
    if (typeof window !== "undefined" && (window as any).ReactNativeWebView) {
      setIsNativeApp(true);
    }
  }, []);

  if (isNativeApp) {
    return <NativeAppLaunch />;
  }

  return <WebLandingPage />;
}
