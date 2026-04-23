"use client";

import Header from "@/components/Header";
import { MergeDupesScreen } from "@/components/people/MergeDupesScreen";

export default function MergeDupesPage() {
  return (
    <main className="min-h-screen pb-16">
      <Header />
      <div className="container max-w-6xl py-8 sm:py-12">
        <MergeDupesScreen />
      </div>
    </main>
  );
}
