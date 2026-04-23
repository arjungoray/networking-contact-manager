"use client";

import Header from "@/components/Header";
import { PeopleIndexScreen } from "@/components/people/PeopleIndexScreen";

export default function PeoplePage() {
  return (
    <main className="min-h-screen pb-16">
      <Header />
      <div className="container max-w-6xl py-8 sm:py-12">
        <PeopleIndexScreen />
      </div>
    </main>
  );
}
