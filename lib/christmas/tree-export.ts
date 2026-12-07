const CSS_VAR_FALLBACKS_LIGHT: Record<string, string> = {
  "--wl-page": "#F8FBFF",
  "--wl-card": "#FFFFFF",
  "--wl-surface": "#DCEAF5",
  "--wl-ink": "#19334D",
  "--wl-accent": "#34658A",
  "--wl-pine": "#21543D",
  "--wl-primary": "#A12635",
  "--wl-snow": "#9BC0DD",
};

const CSS_VAR_FALLBACKS_DARK: Record<string, string> = {
  "--wl-page": "#10271F",
  "--wl-card": "#1C4033",
  "--wl-surface": "#163329",
  "--wl-ink": "#FFF4DF",
  "--wl-accent": "#FFD2B8",
  "--wl-pine": "#2B6B4F",
  "--wl-primary": "#6F191E",
  "--wl-snow": "#ACCCB6",
};

function resolveCssVarsForStandaloneSvg(
  markup: string,
  theme: "light" | "dark",
): string {
  const map = theme === "dark" ? CSS_VAR_FALLBACKS_DARK : CSS_VAR_FALLBACKS_LIGHT;
  return markup.replace(/var\((--wl-[a-z0-9-]+)\)/gi, (full, varName) => {
    return map[varName] ?? full;
  });
}

export interface ExportTreePngResult {
  ok: boolean;
  dataUrl?: string;
}

export async function exportTreeSvgToPng(
  svgElement: SVGSVGElement | null,
  options: {
    theme: "light" | "dark";
    filename?: string;
    width?: number;
    height?: number;
  },
): Promise<ExportTreePngResult> {
  if (!svgElement || typeof document === "undefined") {
    return { ok: false };
  }

  const width = options.width ?? 800;
  const height = options.height ?? 1000;
  const filename = options.filename ?? "vnu-is-winter-lights-tree.png";

  try {
    const clone = svgElement.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    clone.removeAttribute("class");

    const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bgRect.setAttribute("x", "0");
    bgRect.setAttribute("y", "0");
    bgRect.setAttribute("width", "400");
    bgRect.setAttribute("height", "500");
    bgRect.setAttribute(
      "fill",
      options.theme === "dark" ? "#10271F" : "#F8FBFF",
    );
    clone.insertBefore(bgRect, clone.firstChild);

    const rawMarkup = new XMLSerializer().serializeToString(clone);
    const resolvedMarkup = resolveCssVarsForStandaloneSvg(
      rawMarkup,
      options.theme,
    );

    const svgBlob = new Blob([resolvedMarkup], {
      type: "image/svg+xml;charset=utf-8",
    });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("SVG image load failed"));
        image.src = svgUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return { ok: false };
      }

      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/png");

      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      return { ok: true, dataUrl };
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  } catch {
    return { ok: false };
  }
}
