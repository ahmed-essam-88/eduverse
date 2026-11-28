"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: React.ReactNode };

export function SideNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {items.map((item) => {
        const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href + "/"));
        return (
          <Link key={item.href} href={item.href} className={cn("nav-link whitespace-nowrap", active && "nav-link-active")}>
            <span className="[&>svg]:h-4 [&>svg]:w-4">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
