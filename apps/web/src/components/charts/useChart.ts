import { useEffect, useRef } from "react";
import type { EChartsCoreOption } from "echarts/core";

/** Resolves a `--color-*` design token for the current theme. */
export type ChartColor = (token: string) => string;

/**
 * Draws an ECharts option into the returned element and keeps it in step with
 * the element size and theme. The library loads on first use, so pages without
 * a visible chart never download it. Memoize `buildOption`: a new function
 * recreates the chart.
 */
export function useChart(
  buildOption: (color: ChartColor) => EChartsCoreOption,
) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    void import("./echarts").then(({ init }) => {
      if (cancelled) return;
      const chart = init(element, undefined, { renderer: "svg" });
      const draw = () => {
        const styles = getComputedStyle(element);
        const color: ChartColor = (token) =>
          styles.getPropertyValue("--color-" + token).trim();
        chart.setOption({ animation: false, ...buildOption(color) }, true);
      };
      draw();
      const resize = new ResizeObserver(() => chart.resize());
      const theme = new MutationObserver(draw);
      const media = matchMedia("(prefers-color-scheme: dark)");
      resize.observe(element);
      theme.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
      media.addEventListener("change", draw);
      cleanup = () => {
        resize.disconnect();
        theme.disconnect();
        media.removeEventListener("change", draw);
        chart.dispose();
      };
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [buildOption]);
  return ref;
}
