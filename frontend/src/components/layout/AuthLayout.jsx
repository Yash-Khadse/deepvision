import { Outlet } from "react-router-dom";

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-void bg-grid-pattern bg-grid flex items-center justify-center p-4">
      {/* Ambient glows */}
      <div className="fixed top-1/4 left-1/4 w-96 h-96 bg-cyan/5 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-1/4 right-1/4 w-64 h-64 bg-cyan/3 rounded-full blur-3xl pointer-events-none" />
      <Outlet />
    </div>
  );
}
