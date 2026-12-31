import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

export function OverflowText({ text }: { text: string }) {
  const viewport = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);

  useEffect(() => {
    const element = viewport.current;
    const inner = content.current;
    if (!element || !inner) return;
    const measure = () =>
      setOverflow(Math.max(0, inner.scrollWidth - element.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [text]);

  return (
    <span
      ref={viewport}
      className="overflow-text"
      data-overflow={overflow > 0 || undefined}
      title={overflow ? text : undefined}
      style={
        {
          "--overflow-offset": `${-overflow}px`,
          "--overflow-duration": `${Math.max(2, overflow / 30)}s`,
        } as CSSProperties
      }
    >
      <span ref={content}>{text}</span>
    </span>
  );
}
