"use client";

import type { ReactNode } from "react";

import { markOnboarded, useOnboarded } from "@/hooks/use-onboarded";

import { Welcome } from "./welcome";

import type { Dictionary } from "@/app/[locale]/dictionaries";

type WelcomeGateProps = {
  copy: Dictionary["onboarding"];
  children: ReactNode;
};

// The first-launch seam: until "Set sail" is tapped we render the welcome INSTEAD
// of children, so the permission gate (and the geolocation it auto-starts on
// mount) never mounts behind the welcome. Once onboarded we fall through to
// children for good — the welcome only ever returns if storage is cleared.
export function WelcomeGate({ copy, children }: WelcomeGateProps) {
  const onboarded = useOnboarded();
  if (onboarded) return <>{children}</>;
  return <Welcome copy={copy} onSetSail={markOnboarded} />;
}
