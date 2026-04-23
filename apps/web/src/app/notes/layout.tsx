import WorkspaceBootstrap from "@/components/WorkspaceBootstrap";

export default function NotesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WorkspaceBootstrap />
      {children}
    </>
  );
}
