import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Toast, ToastProvider, ToastViewport } from "./toast";

test("toast viewport and stack are anchored to the top", () => {
  const html = renderToStaticMarkup(<ToastProvider><ToastViewport><Toast toast={{ id: "login-result", title: "Berhasil masuk", type: "success" }} /></ToastViewport></ToastProvider>);
  expect(html).toContain("top-4");
  expect(html).toContain("top-0");
  expect(html).toContain("origin-top");
  expect(html).not.toContain("bottom-4");
});
