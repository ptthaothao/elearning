interface TheoryBlockProps {
  content: Record<string, unknown>;
}

export function TheoryBlock({ content }: TheoryBlockProps) {
  const text = typeof content.text === "string" ? content.text : "";
  return <p className="font-sans text-base leading-relaxed text-foreground">{text}</p>;
}
