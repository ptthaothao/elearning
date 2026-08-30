"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

const MotionButton = motion.create(Button);

function Card({ children }: { children: React.ReactNode }) {
  return (
    <section className="w-full rounded-xl bg-white p-4 md:p-6">
      {children}
    </section>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs text-muted-foreground">{children}</p>;
}

export default function DesignDemoPage() {
  const [progress, setProgress] = useState(30);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-8 md:px-6">
      <Card>
        <h1 className="font-display text-3xl font-bold text-brand">
          Xem yếu — Ôn luyện đều đặn mỗi ngày
        </h1>
        <p className="mt-3 font-sans text-base text-foreground">
          Đây là font body (Be Vietnam Pro): dấu tiếng Việt như &ldquo;ệ&rdquo;,
          &ldquo;ỡ&rdquo;, &ldquo;ẫn&rdquo;, &ldquo;ướng&rdquo; cần hiển thị rõ
          nét, không vỡ dấu.
        </p>
        <p className="mt-2 font-display text-xl font-semibold">
          Font display (Baloo 2): Điểm số 9.5 — Chuỗi 12 ngày liên tiếp!
        </p>
      </Card>

      <Card>
        <div className="flex items-center gap-4">
          {/* shadcn Button thật (variant mặc định = --primary = --brand qua
              override ở globals.css) bọc motion.create để có whileTap —
              KHÔNG viết <button> thô, tránh mất class padding/height mặc định
              của shadcn. */}
          <MotionButton whileTap={{ scale: 0.95 }}>Ôn ngay</MotionButton>
          <Button variant="outline">Outline</Button>
        </div>
        <Label>
          shadcn Button — variant mặc định (trái, có whileTap animation) và
          variant=&quot;outline&quot; (phải)
        </Label>
      </Card>

      <Card>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-streak px-3 py-1.5 font-display text-sm font-semibold text-black">
          🔥 12 ngày streak
        </span>
        <Label>Badge gamification — dùng --streak, rounded-full</Label>
      </Card>

      <Card>
        <div className="h-3 w-full overflow-hidden rounded-base bg-black/10">
          <motion.div
            className="h-full rounded-base bg-brand"
            animate={{ width: `${progress}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>
        <div className="mt-4">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setProgress((p) => (p >= 90 ? 30 : p + 20))}
          >
            Tăng progress
          </Button>
          <Label>
            Progress mastery ({progress}%) — dùng --brand, KHÔNG dùng --success
            (--success chỉ dành cho feedback trả lời đúng)
          </Label>
        </div>
      </Card>

      <Card>
        <p className="rounded-base border border-error/30 bg-error/10 px-3 py-2 font-sans text-sm text-error">
          &ldquo;Sai rồi, đáp án đúng là...&rdquo;
        </p>
        <Label>Feedback error — dùng --error</Label>
      </Card>
    </main>
  );
}
