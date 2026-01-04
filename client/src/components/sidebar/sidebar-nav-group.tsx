import { Link } from "wouter";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import type { NavGroup } from "./sidebar-nav-items";

interface SidebarNavGroupProps {
  group: NavGroup;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isGroupActive: boolean;
  isAdmin: boolean;
  isActive: (path: string) => boolean;
}

export function SidebarNavGroup({
  group,
  isOpen,
  onOpenChange,
  isGroupActive,
  isAdmin,
  isActive,
}: SidebarNavGroupProps) {
  const Icon = group.icon;

  return (
    <Collapsible 
      open={isOpen} 
      onOpenChange={onOpenChange}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton 
            isActive={isGroupActive}
            data-testid={group.testId}
          >
            <Icon className="h-4 w-4" />
            <span>{group.title}</span>
            <ChevronDown className="ml-auto h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {group.items.map(item => {
              if (item.adminOnly && !isAdmin) return null;
              const ItemIcon = item.icon;
              return (
                <SidebarMenuSubItem key={item.href}>
                  <SidebarMenuSubButton 
                    asChild
                    isActive={isActive(item.href)}
                    data-testid={item.testId}
                  >
                    <Link href={item.href}>
                      <ItemIcon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              );
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}
