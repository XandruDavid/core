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
import { ThemeSwitcher } from "../theme/theme-switcher.tsx";

// A page: its title, the links or buttons beside it, and its content. With `fill` it's exactly as
// tall as the window, for content that scrolls by itself.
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
    <main className={cn("flex flex-col gap-5 p-6 text-sm", fill && "h-dvh")}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <ThemeSwitcher />
        </div>
      </header>
      {children}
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
    <Card className={cn("overflow-visible", fill && "min-h-0 flex-1")}>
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
