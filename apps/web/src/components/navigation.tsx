import { createLink } from "@tanstack/react-router";
import { MenuIcon, PanelLeftIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button.tsx";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar.tsx";

// The sidebar with the app's pages. It collapses to icons, and on a phone it slides in over the
// page instead.
export function Navigation({
  title,
  footer,
  children,
}: {
  title: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <Sidebar collapsible="icon" className="group-data-[side=left]:border-0">
      <SidebarHeader className="h-10 justify-center px-5 text-sm font-semibold group-data-[collapsible=icon]:invisible">
        {title}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="pt-0">
          <SidebarMenu>{children}</SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>{footer}</SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

interface ItemProps {
  icon: ReactNode;
  label: string;
  // Something waiting on the page. Collapsed, only a dot is left of it.
  count?: number;
  countLabel?: string;
}

function NavigationItem({
  icon,
  label,
  count = 0,
  countLabel,
  ...props
}: ItemProps &
  Pick<
    ComponentProps<typeof SidebarMenuButton>,
    "render" | "isActive" | "onClick"
  >) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={label}
        className="text-muted-foreground max-md:h-10"
        {...props}
      >
        {icon}
        <span>{label}</span>
      </SidebarMenuButton>
      {count > 0 && (
        <>
          <SidebarMenuBadge className="right-2 text-muted-foreground max-md:top-2.5!">
            {count} <span className="sr-only">{countLabel}</span>
          </SidebarMenuBadge>
          <span className="pointer-events-none absolute top-1 right-1 hidden size-1.5 rounded-full bg-sidebar-primary group-data-[collapsible=icon]:block" />
        </>
      )}
    </SidebarMenuItem>
  );
}

export function NavigationButton(props: ItemProps & { onClick: () => void }) {
  return <NavigationItem {...props} />;
}

// A page's item, marked while it's open.
export const NavigationLink = createLink(function NavigationLink({
  icon,
  label,
  count,
  countLabel,
  onClick,
  // The router passes these on as undefined, which would replace the icon and label.
  children: _children,
  ...link
}: Omit<ComponentProps<"a">, keyof ItemProps> & ItemProps) {
  const { setOpenMobile } = useSidebar();
  return (
    <NavigationItem
      icon={icon}
      label={label}
      {...(count !== undefined && { count })}
      {...(countLabel !== undefined && { countLabel })}
      isActive={link["aria-current"] === "page"}
      render={
        <a
          {...link}
          onClick={(event) => {
            onClick?.(event);
            setOpenMobile(false);
          }}
        />
      }
    />
  );
});

// Collapses or expands the sidebar, or opens it on a phone.
export function NavigationToggle() {
  const { toggleSidebar } = useSidebar();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground max-md:size-10"
      aria-label="Toggle the sidebar"
      onClick={toggleSidebar}
    >
      <PanelLeftIcon className="max-md:hidden" />
      <MenuIcon className="md:hidden" />
    </Button>
  );
}
