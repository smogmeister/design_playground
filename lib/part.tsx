"use client";

import { createContext, use, type CSSProperties, type ReactNode } from "react";
import type { PreviewState } from "./schema";

/** The variables of every overridden part, and the path of the part we are in. The preview page provides it. */
export const PartContext = createContext<{ vars: PreviewState["vars"]; path: string }>({ vars: {}, path: "" });

/** Marks a nested component whose style can be overridden. `name` is listed under `parts` in settings.ts. */
export function Part({ name, children }: { name: string; children: ReactNode }) {
  const { vars, path: parent } = use(PartContext);
  const path = parent ? `${parent}/${name}` : name;
  return (
    <PartContext value={{ vars, path }}>
      <div data-part={path} style={{ display: "contents", ...vars[path] } as CSSProperties}>
        {children}
      </div>
    </PartContext>
  );
}
