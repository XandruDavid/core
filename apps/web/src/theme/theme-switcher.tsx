import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";

// Until this is clicked the theme follows the system. index.html applies it when the page loads.
function switchTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("theme", dark ? "dark" : "light");
}

export function ThemeSwitcher() {
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label="Switch between light and dark"
      onClick={switchTheme}
    >
      <SunIcon className="dark:hidden" />
      <MoonIcon className="hidden dark:block" />
    </Button>
  );
}
