import type { ReactNode } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { cn } from "@/lib/utils.ts";
import { NavigationToggle } from "./navigation.tsx";
import { ThemeSwitcher } from "../theme/theme-switcher.tsx";

// A page beside the sidebar: a slim bar with its title and what goes beside it, and its content.
// With `fill` it's exactly as tall as the window, for content that scrolls by itself.
export function Page({
  title,
  actions,
  fill = false,
  children,
}: {
  title: string;
  actions?: ReactNode;
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      className={cn("flex min-w-0 flex-1 flex-col text-sm", fill && "h-dvh")}
    >
      <header className="flex h-12 shrink-0 items-center gap-2 pr-3 pl-2 md:h-10">
        <NavigationToggle />
        <h1 className="font-semibold">{title}</h1>
        <div className="ml-auto text-xs text-muted-foreground">{actions}</div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3">
        {children}
      </div>
    </main>
  );
}

// A part of a page, on a card. With `fill` it takes up the height a `fill` page has left.
export function PageSection({
  title,
  fill = false,
  children,
}: {
  title?: string;
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    // Cards cut off what runs past them, and a chart's hover cards may.
    <Card
      size="sm"
      className={cn("overflow-visible", fill && "min-h-0 flex-1")}
    >
      {title && (
        <CardHeader>
          <CardTitle>
            <h2>{title}</h2>
          </CardTitle>
        </CardHeader>
      )}
      <CardContent
        className={cn("flex flex-col gap-4", fill && "min-h-0 flex-1")}
      >
        {children}
      </CardContent>
    </Card>
  );
}

// A page that is one small card in the middle of the window.
export function CardPage({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{title}</h1>
          </CardTitle>
          <CardAction>
            <ThemeSwitcher />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
        {footer && (
          <CardFooter className="justify-between gap-2">{footer}</CardFooter>
        )}
      </Card>
    </main>
  );
}
