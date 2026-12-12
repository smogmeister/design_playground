import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./editor.css";
import { Providers } from "./providers";

export const metadata: Metadata = { title: "Design Playground" };

export default function EditorLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
