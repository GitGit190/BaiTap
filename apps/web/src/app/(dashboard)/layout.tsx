import "@/layouts/workspace.css";
import "@/features/tasks/tasks.css";
export default function DashboardLayout({
  children,
  modal = null,
}: {
  children: React.ReactNode;
  modal?: React.ReactNode;
}) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
