import { expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { currentUserQuery } from "./queries";

mock.module("next/navigation", () => ({
  useRouter: () => ({ replace() {} }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));
const { ProtectedPage } = await import("./protected-page");

test("protected content stays hidden until a session is verified", () => {
  const client = new QueryClient();
  try {
    const render = () => renderToStaticMarkup(<QueryClientProvider client={client}><ProtectedPage><div>private dashboard</div></ProtectedPage></QueryClientProvider>);
    expect(render()).not.toContain("private dashboard");
    client.setQueryData(currentUserQuery().queryKey, null);
    expect(render()).not.toContain("private dashboard");
    client.setQueryData(currentUserQuery().queryKey, { id: "1", name: "User", email: "user@example.test" });
    expect(render()).not.toContain("private dashboard");
  } finally { client.clear(); }
});

test("verified sessions can render and session errors fail closed", () => {
  const client = new QueryClient({ defaultOptions: { queries: { refetchOnMount: false, retryOnMount: false } } });
  try {
    const options = currentUserQuery();
    client.setQueryData(options.queryKey, { id: "1", name: "User", email: "user@example.test" });
    const render = () => renderToStaticMarkup(<QueryClientProvider client={client}><ProtectedPage><div>private dashboard</div></ProtectedPage></QueryClientProvider>);
    expect(render()).toContain("private dashboard");
    client.getQueryCache().find({ queryKey: options.queryKey })!.setState({ status: "error", error: new Error("offline") });
    const html = render();
    expect(html).not.toContain("private dashboard");
    expect(html).toContain('role="alert"');
    expect(html).toContain("Coba lagi");
  } finally { client.clear(); }
});
