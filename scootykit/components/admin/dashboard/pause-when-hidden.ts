type VisibilitySource = Pick<Document, "hidden" | "addEventListener" | "removeEventListener">;

/**
 * Marks `el` with data-paused="true" while the browser tab is hidden, so CSS can pause its animations
 * (`[data-paused] { animation-play-state: paused }`). Returns a function that stops listening.
 */
export function pauseWhenHidden(doc: VisibilitySource, el: { dataset: DOMStringMap }): () => void {
  const sync = () => {
    if (doc.hidden) el.dataset.paused = "true";
    else delete el.dataset.paused;
  };
  sync();
  doc.addEventListener("visibilitychange", sync);
  return () => doc.removeEventListener("visibilitychange", sync);
}
