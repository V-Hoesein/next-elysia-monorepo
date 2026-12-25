"use client"

import * as React from "react"

import { Nav } from "@/components/layouts/nav"
import { navigation } from "@/components/layouts/nav.config"
import { NavUser } from "@/components/layouts/nav-user"
import { TeamSwitcher } from "@/components/layouts/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { GalleryVerticalEndIcon, AudioLinesIcon, TerminalIcon } from "lucide-react"

// This is sample data.
const data = {
  teams: [
    {
      name: "Acme Inc",
      logo: <GalleryVerticalEndIcon />,
      plan: "Enterprise",
    },
    {
      name: "Acme Corp.",
      logo: <AudioLinesIcon />,
      plan: "Startup",
    },
    {
      name: "Evil Corp.",
      logo: <TerminalIcon />,
      plan: "Free",
    },
  ],
}

export function AppSidebar({ user, onLogout, isSigningOut, ...props }: React.ComponentProps<typeof Sidebar> & {
  user?: { name: string; email: string } | null
  onLogout: () => void
  isSigningOut: boolean
}) {

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <Nav groups={navigation} />
      </SidebarContent>
      <SidebarFooter>
        {user && <NavUser user={user} onLogout={onLogout} isSigningOut={isSigningOut} />}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
