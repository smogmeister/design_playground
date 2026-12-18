"use client";

import { Component, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { PreviewSize, PreviewState, ToEditor, ToPreview } from "../../../lib/schema";
import { components } from "../../../lib/settings";

type PreviewComponent = ComponentType<Record<string, unknown>>;

const loaders = import.meta.glob<PreviewComponent>("../../../components/*/index.tsx", { import: "default" });

/** What to show. A new object for every message, so an error is tried again on the next change. */
type Shown = { state: PreviewState; Content: PreviewComponent } | { error: unknown };

export default function PreviewPage() {
  const [shown, setShown] = useState<Shown>();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let latest: PreviewState;
    const onMessage = async (event: MessageEvent<ToPreview>) => {
      if (event.source !== window.parent || event.origin !== location.origin || event.data?.type !== "state") return;
      const { state } = event.data;
      latest = state;
      let next: Shown;
      try {
        next = { state, Content: await load(state.component) };
      } catch (error) {
        next = { error };
      }
      // A newer message may have arrived while the component was loading.
      if (latest === state) applyWithoutTransitions(state, () => setShown(next));
    };
    const onSelect = () => send({ type: "select" });
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a, area")) event.preventDefault();
    };
    const onSubmit = (event: SubmitEvent) => event.preventDefault();

    // Capturing, so a component that stops an event can't get in the way.
    window.addEventListener("message", onMessage);
    window.addEventListener("pointerdown", onSelect, true);
    window.addEventListener("focusin", onSelect, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("auxclick", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    send({ type: "ready" });
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pointerdown", onSelect, true);
      window.removeEventListener("focusin", onSelect, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("auxclick", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
    };
    // A component folder added or removed while the app runs replaces `loaders`. Listening again then asks
    // the editor for the state once more, so the new component shows up without a reload.
  }, [loaders]);

  // The first call comes right away, later ones when a font arrives or the frame changes size.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => send({ type: "size", size: measure(element) }));
    observer.observe(element);
    return () => observer.disconnect();
  }, [shown]);

  if (!shown) return null;
  // In the box too, so the editor gets a size and shows the frame.
  if ("error" in shown) {
    return (
      <div ref={box}>
        <ErrorMessage error={shown.error} />
      </div>
    );
  }

  const { Content, state } = shown;
  const content = (
    <ErrorBoundary attempt={shown}>
      <Content key={state.component} {...state.settings} variant={state.variant} state={state.state} />
    </ErrorBoundary>
  );
  // An organism is a page section, so it gets the full width. Smaller components sit in the middle.
  const isOrganism = components[state.component]?.group === "organism";
  return (
    <div ref={box} className={isOrganism ? undefined : "grid min-h-dvh grid-cols-1 place-items-center p-6"}>
      {content}
    </div>
  );
}

function send(message: ToEditor) {
  window.parent.postMessage(message, location.origin);
}

/** Lets go of the frame's size for a moment. Nothing is painted in between. */
function measure(element: HTMLElement): PreviewSize {
  const { scrollX, scrollY } = window;
  element.style.minHeight = "0";
  const currentHeight = Math.ceil(element.getBoundingClientRect().height);
  element.style.width = "max-content";
  const { width, height } = element.getBoundingClientRect();
  element.style.minHeight = element.style.width = "";
  window.scrollTo(scrollX, scrollY); // a page that gets shorter loses its scroll position
  return { width: Math.ceil(width), height: Math.ceil(height), currentHeight };
}

async function load(component: string): Promise<PreviewComponent> {
  const loader = loaders[`../../../components/${component}/index.tsx`];
  if (!loader) throw new Error(`There is no components/${component}/index.tsx.`);
  return loader();
}

/** Without this, everything with a hover transition would fade to its new colours while the rest jumps. */
function applyWithoutTransitions(state: PreviewState, render: () => void) {
  const root = document.documentElement;
  root.toggleAttribute("data-applying", true);
  root.style.cssText = "";
  root.style.colorScheme = state.mode;
  for (const [name, value] of Object.entries(state.vars)) root.style.setProperty(name, value);
  flushSync(render);
  getComputedStyle(root).opacity; // makes the browser apply the new values now
  root.toggleAttribute("data-applying", false);
}

type BoundaryProps = { attempt: Shown; children: ReactNode };
type BoundaryState = { attempt?: Shown; error?: unknown };

/** Shows a crash instead of the component, and tries again on the next change. */
class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = {};

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error };
  }

  static getDerivedStateFromProps({ attempt }: BoundaryProps, state: BoundaryState): BoundaryState | null {
    return attempt === state.attempt ? null : { attempt, error: undefined };
  }

  render() {
    return this.state.error === undefined ? this.props.children : <ErrorMessage error={this.state.error} />;
  }
}

function ErrorMessage({ error }: { error: unknown }) {
  return (
    <p role="alert" className="p-6 font-body text-sm wrap-anywhere text-error">
      This component could not be shown. {error instanceof Error ? error.message : String(error)}
    </p>
  );
}
