import Header from "@/components/Header";
import Notes from "@/components/notes/Notes";

export default function Home() {
  return (
    <main className="min-h-screen pb-16">
      <Header />
      <Notes />
    </main>
  );
}
