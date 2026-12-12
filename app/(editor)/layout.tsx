import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./editor.css";

export const metadata: Metadata = { title: "Design Playground" };

export default function EditorLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
