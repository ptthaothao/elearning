"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface EducationLevel {
  id: string;
  code: string;
  label: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [selectedLevelId, setSelectedLevelId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/education-levels")
      .then((res) => res.json())
      .then((body) => {
        setLevels(body.levels ?? []);
        if (body.levels?.[0]) setSelectedLevelId(body.levels[0].id);
      });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ educationLevelId: selectedLevelId }),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      const body = await res.json();
      setError(body.message ?? "Có lỗi xảy ra");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main style={{ maxWidth: 360, margin: "48px auto" }}>
      <h1>Bạn đang học lớp mấy?</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Cấp/lớp học
          <select
            value={selectedLevelId}
            onChange={(e) => setSelectedLevelId(e.target.value)}
            required
          >
            {levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.label}
              </option>
            ))}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={isSubmitting || !selectedLevelId}>
          {isSubmitting ? "Đang xử lý..." : "Tiếp tục"}
        </button>
      </form>
    </main>
  );
}
