interface NoteBlockProps {
  content: Record<string, unknown>;
}

export function NoteBlock({ content }: NoteBlockProps) {
  const text = typeof content.text === "string" ? content.text : "";
  return (
    <p className="rounded-xl border-2 border-brand/20 bg-brand/5 px-4 py-3 font-sans text-sm text-foreground">
      {text}
    </p>
  );
}
