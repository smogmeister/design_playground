import { VStack } from "@astryxdesign/core/Layout";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { PreviewState, ToEditor, ToPreview, Workspace } from "../lib/schema";

// "full" is the width of the nearest size container, which is the frame's own outer box.
const widths: Record<Workspace["width"], string> = { phone: "390px", tablet: "768px", full: "100cqw" };

type Props = {
  title: string;
  state: PreviewState;
  width: Workspace["width"];
  zoom: number;
  /** The preview was clicked or focused. */
  onSelect?: () => void;
  loading?: "lazy";
};

/** One preview in an iframe. It fills its parent, and scrolls when the preview is larger. */
export function PreviewFrame({ title, state, width, zoom, onSelect, loading }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const [isListening, setIsListening] = useState(false);

  const send = useEffectEvent(() => {
    const message: ToPreview = { type: "state", state };
    frame.current?.contentWindow?.postMessage(message, location.origin);
  });
  const onMessage = useEffectEvent((event: MessageEvent<ToEditor>) => {
    if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
    if (event.data?.type === "ready") send();
    if (event.data?.type === "select") onSelect?.();
  });

  // The iframe is created only once someone is listening, so its "ready" can't be missed.
  useEffect(() => {
    const listener = (event: MessageEvent<ToEditor>) => onMessage(event);
    window.addEventListener("message", listener);
    setIsListening(true);
    return () => window.removeEventListener("message", listener);
  }, []);

  // `state` is a new object on every render, so compare what is in it.
  useEffect(() => send(), [JSON.stringify(state)]);

  // Zooming in keeps the middle in view. Otherwise a small component would slide out of sight.
  useEffect(() => {
    const box = scroller.current;
    box?.scrollTo((box.scrollWidth - box.clientWidth) / 2, (box.scrollHeight - box.clientHeight) / 2);
  }, [width, zoom]);

  // Inline styles, because the sizes are calculated. The width is the iframe's own, so real breakpoints
  // apply, and zoom only scales the result. The size container sits outside the scrolling box, so a
  // scrollbar that comes with zooming in doesn't change the width.
  const size = { width: widths[width], height: "100cqh" };
  return (
    <VStack className="size-full" style={{ containerType: "size" }}>
      <VStack ref={scroller} className="size-full overflow-auto bg-muted">
        <VStack
          className="m-auto shrink-0 overflow-hidden"
          style={{ width: `calc(${size.width} * ${zoom})`, height: `calc(${size.height} * ${zoom})` }}
        >
          {isListening && (
            <iframe
              ref={frame}
              src="/preview"
              title={title}
              loading={loading}
              className="max-w-none shrink-0 origin-top-left"
              style={{ ...size, transform: `scale(${zoom})` }}
            />
          )}
        </VStack>
      </VStack>
    </VStack>
  );
}
