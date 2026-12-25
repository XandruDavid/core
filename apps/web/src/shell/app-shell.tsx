import { Outlet } from "@tanstack/react-router";
import { SidebarProvider } from "@/components/ui/sidebar.tsx";
import { TooltipProvider } from "@/components/ui/tooltip.tsx";
import { AppSidebar } from "./app-sidebar.tsx";

// Narrower than shadcn's own.
const sidebarWidth: Record<`--${string}`, string> = {
  "--sidebar-width": "11rem",
};

// The sidebar beside the current page. SidebarProvider notes in a cookie whether it's collapsed.
export function AppShell() {
  return (
    <TooltipProvider>
      <SidebarProvider
        defaultOpen={!document.cookie.includes("sidebar_state=false")}
        style={sidebarWidth}
      >
        <AppSidebar />
        <Outlet />
      </SidebarProvider>
    </TooltipProvider>
  );
}
