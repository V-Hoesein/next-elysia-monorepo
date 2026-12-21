"use client";

import { TanStackDevtools } from "@tanstack/react-devtools";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { tableDevtoolsPlugin } from "@tanstack/react-table-devtools";

const plugins = [tableDevtoolsPlugin()];
export default function Devtools() {
  return <><ReactQueryDevtools initialIsOpen={false} /><TanStackDevtools plugins={plugins} /></>;
}
