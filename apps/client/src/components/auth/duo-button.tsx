"use client";

import { motion } from "framer-motion";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// Omit các event handler HTML trùng tên nhưng khác signature với
// HTMLMotionProps (onDrag/onDragEnd/onDragStart/onAnimation*) — xung đột
// type kinh điển khi bọc motion quanh 1 element HTML chuẩn.
type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | "onDrag"
  | "onDragEnd"
  | "onDragStart"
  | "onAnimationStart"
  | "onAnimationEnd"
  | "onAnimationIteration"
>;

interface DuoButtonProps extends NativeButtonProps {
  variant?: "primary" | "secondary";
}

// Nút CTA chính kiểu Duolingo: viền dưới dày mô phỏng độ dày vật lý, khi
// bấm "lún" xuống (borderBottomWidth -> 0 + dịch xuống đúng bằng độ dày
// viền) tạo cảm giác bấm nút thật — dùng --brand/--brand-dark, KHÔNG phải
// màu mới ngoài token đã chốt.
export function DuoButton({
  variant = "primary",
  className,
  disabled,
  ...props
}: DuoButtonProps) {
  const isPrimary = variant === "primary";

  return (
    <motion.button
      whileTap={disabled ? undefined : { y: 4, borderBottomWidth: 0 }}
      transition={{ duration: 0.1 }}
      disabled={disabled}
      className={cn(
        "w-full rounded-2xl border-b-4 px-4 py-3 font-display text-base font-bold uppercase tracking-wide transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
        isPrimary
          ? "border-brand-dark bg-brand text-white"
          : "border-border bg-white text-brand",
        className,
      )}
      {...props}
    />
  );
}
