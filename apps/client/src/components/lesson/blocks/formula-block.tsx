import katex from "katex";

interface FormulaBlockProps {
  content: Record<string, unknown>;
}

// Sprint 2 #9 — render KaTeX server-side (renderToString hoạt động cả server
// lẫn client, không cần load JS runtime katex ở client để tính toán lại).
export function FormulaBlock({ content }: FormulaBlockProps) {
  const latex = typeof content.latex === "string" ? content.latex : "";
  const html = katex.renderToString(latex, {
    throwOnError: false,
    displayMode: true,
  });

  return (
    <div
      className="overflow-x-auto rounded-xl bg-secondary/40 p-4 text-center"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
