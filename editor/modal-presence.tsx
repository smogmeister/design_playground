import { useEffect, useState, type ReactNode } from "react";

/** In milliseconds. A little longer than the fade in editor.css, which takes --duration-exit. */
const FADE_OUT = 200;

type Props = { isOpen: boolean; children: (isOpen: boolean) => ReactNode };

/** Mounts a modal while it is open. A closing one stays, with what it showed last, until it has faded out. */
export function ModalPresence({ isOpen, children }: Props) {
  const [last, setLast] = useState<Props["children"] | null>(null);
  if (isOpen && last !== children) setLast(() => children);

  useEffect(() => {
    if (isOpen) return;
    const timer = setTimeout(() => setLast(null), FADE_OUT);
    return () => clearTimeout(timer);
  }, [isOpen]);

  return (isOpen ? children : last)?.(isOpen);
}
