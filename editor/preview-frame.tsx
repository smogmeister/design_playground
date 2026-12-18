import { VStack } from "@astryxdesign/core/Layout";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { PreviewSize, PreviewState, ToEditor, ToPreview } from "../lib/schema";

type Props = {
  title: string;
  state: PreviewState;
  zoom: number;
  /** The preview was clicked or focused. */
  onSelect?: () => void;
  onSize?: (size: PreviewSize) => void;
  loading?: "lazy";
};

/** One preview in an iframe. It always fills its parent, and scrolls when you zoom in. */
export function PreviewFrame({ title, state, zoom, onSelect, onSize, loading }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const [isListening, setIsListening] = useState(false);
  // Hidden until the first size comes, so a frame fades in with its component instead of popping in empty.
  const [hasSize, setHasSize] = useState(false);

  const send = useEffectEvent(() => {
    const message: ToPreview = { type: "state", state };
    frame.current?.contentWindow?.postMessage(message, location.origin);
  });
  const onMessage = useEffectEvent((event: MessageEvent<ToEditor>) => {
    if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
    if (event.data?.type === "ready") send();
    if (event.data?.type === "select") onSelect?.();
    if (event.data?.type === "size") {
      setHasSize(true);
      onSize?.(event.data.size);
    }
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

  // Keeps the middle in view when you zoom in or the space changes, as it does once a tile's size is known.
  // Otherwise a small component would slide out of sight.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    // Also runs right away.
    const observer = new ResizeObserver(() =>
      box.scrollTo((box.scrollWidth - box.clientWidth) / 2, (box.scrollHeight - box.clientHeight) / 2),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [zoom]);

  // Inline styles, because the sizes are calculated. The width is the iframe's own, so real breakpoints
  // apply. Zooming in only scales the result. Zooming out gives the page more room, so it still fills
  // the space. cqw and cqh measure the size container, which sits outside the scrolling box, so a
  // scrollbar that comes with zooming in doesn't change the width.
  const page = Math.min(1, zoom);
  const box = Math.max(1, zoom);
  return (
    <VStack className="size-full" style={{ containerType: "size" }}>
      <VStack ref={scroller} className="size-full overflow-auto">
        <VStack
          className="m-auto shrink-0 overflow-hidden"
          style={{ width: `calc(100cqw * ${box})`, height: `calc(100cqh * ${box})` }}
        >
          {isListening && (
            <iframe
              ref={frame}
              src="/preview"
              title={title}
              loading={loading}
              className={`max-w-none shrink-0 origin-top-left transition-opacity duration-(--duration-fast-max) ${hasSize ? "" : "opacity-0"}`}
              style={{ width: `calc(100cqw / ${page})`, height: `calc(100cqh / ${page})`, transform: `scale(${zoom})` }}
            />
          )}
        </VStack>
      </VStack>
    </VStack>
  );
}
