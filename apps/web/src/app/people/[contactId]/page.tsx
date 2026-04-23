"use client";

import Header from "@/components/Header";
import { PersonProfileScreen } from "@/components/people/PersonProfileScreen";

export default function PersonProfilePage() {
  return (
    <main className="min-h-screen pb-16">
      <Header />
      <div className="container max-w-6xl py-8 sm:py-12">
        <PersonProfileScreen />
      </div>
    </main>
  );
}
