import type { ReactNode } from "react"

type NavLink = {
  title: string
  url: string
}

type NavItem = NavLink & {
  icon?: ReactNode
}

export type NavGroup = {
  label: string
} & (
  | {
      kind: "collapsible"
      items: (NavItem & { isActive?: boolean; items: NavLink[] })[]
    }
  | {
      kind: "projects"
      items: NavItem[]
    }
)
