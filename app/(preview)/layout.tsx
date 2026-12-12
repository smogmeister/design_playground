import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fontClasses } from "./fonts";
import "./preview.css";

export const metadata: Metadata = { title: "Preview" };

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontClasses}>
      {/* No background: the editor's canvas shows through, whatever the style. */}
      <body className="antialiased">{children}</body>
    </html>
  );
}
