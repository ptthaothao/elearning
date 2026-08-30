interface DemoBlockProps {
  content: Record<string, unknown>;
}

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".ogg", ".ogv", ".mov"];

// S2-041 fix — content.mediaUrl đã có trong allowlist API (curriculum.ts) từ
// lâu nhưng component chưa từng đọc field này, chỉ render text. Chỉ chấp
// nhận http(s) URL — chặn giá trị bất thường kiểu javascript:/data: lọt vào
// src (dù trình duyệt không thực thi được qua <video>/<img> src, vẫn không
// có lý do hợp lệ nào để asset demo là URL khác http(s)).
function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isVideoUrl(url: string): boolean {
  const pathname = url.split(/[?#]/)[0].toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => pathname.endsWith(ext));
}

// Chưa có spec riêng cho demo block trong system-design.md ngoài việc tồn
// tại trong check constraint — render text/media nếu content có, không thì
// để trống (không phải lỗi, chỉ là chưa có nội dung demo nào seed).
export function DemoBlock({ content }: DemoBlockProps) {
  const text = typeof content.text === "string" ? content.text : null;
  const mediaUrl =
    typeof content.mediaUrl === "string" && isSafeHttpUrl(content.mediaUrl)
      ? content.mediaUrl
      : null;

  if (!text && !mediaUrl) return null;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4">
      {mediaUrl &&
        (isVideoUrl(mediaUrl) ? (
          <video
            src={mediaUrl}
            controls
            className="w-full max-w-full rounded-lg"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- URL động từ CMS, không phải asset build-time nên next/image không áp dụng ở đây
          <img src={mediaUrl} alt="" className="w-full max-w-full rounded-lg" />
        ))}
      {text && (
        <p className="font-sans text-base leading-relaxed text-foreground">{text}</p>
      )}
    </div>
  );
}
