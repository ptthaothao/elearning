interface ExampleBlockProps {
  content: Record<string, unknown>;
}

export function ExampleBlock({ content }: ExampleBlockProps) {
  const text = typeof content.text === "string" ? content.text : "";
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <p className="font-sans text-base leading-relaxed text-foreground">{text}</p>
    </div>
  );
}
