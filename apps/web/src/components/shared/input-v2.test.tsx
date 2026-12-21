import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { InputV2 } from "./input-v2";
import { ButtonV2 } from "./button-v2";
import { FormInput } from "../forms/form-input";
import { AuthForm } from "../forms/auth-form";

test("password input preserves attributes and offers a non-submit visibility control", () => {
  const html = renderToStaticMarkup(<InputV2 id="password" name="password" type="password" autoComplete="new-password" disabled aria-describedby="hint" icon={<svg data-testid="left-icon" />} />);
  for (const attribute of ['type="password"', 'name="password"', 'autoComplete="new-password"', 'aria-describedby="hint"', 'aria-controls="password"', 'type="button"', 'aria-pressed="false"', 'Tampilkan kata sandi', 'left-icon', 'disabled']) expect(html).toContain(attribute);
  expect(renderToStaticMarkup(<InputV2 type="email" />)).not.toContain("Tampilkan kata sandi");
});

test("form input associates label and errors while retaining caller descriptions", () => {
  const html = renderToStaticMarkup(<FormInput id="email" label="Email" error="Email invalid" aria-describedby="help" />);
  for (const attribute of ['for="email"', 'id="email"', 'aria-invalid="true"', 'aria-describedby="help email-error"', 'id="email-error"', 'role="alert"']) expect(html).toContain(attribute);
});

test("button v2 forwards form attributes and shadcn variants", () => {
  const html = renderToStaticMarkup(<ButtonV2 type="submit" name="action" value="save" form="details" variant="outline" disabled>Simpan</ButtonV2>);
  for (const attribute of ['type="submit"', 'name="action"', 'value="save"', 'form="details"', 'disabled', 'Simpan', 'border-border']) expect(html).toContain(attribute);
});

test("loading buttons lock interaction, show an indicator, and retain their label", () => {
  const html = renderToStaticMarkup(<ButtonV2 type="submit" loading>Menyimpan…</ButtonV2>);
  for (const attribute of ['disabled', 'aria-busy="true"', 'data-slot="button-loading"', 'aria-hidden="true"', 'Menyimpan…']) expect(html).toContain(attribute);
  expect(renderToStaticMarkup(<ButtonV2>Simpan</ButtonV2>)).not.toContain('data-slot="button-loading"');
});

test("submitting form disables descendants without changing input values", () => {
  const render = (submitting: boolean) => renderToStaticMarkup(<AuthForm submitting={submitting}><InputV2 name="email" defaultValue="user@example.test" /><InputV2 type="password" /><ButtonV2 type="submit">Simpan</ButtonV2></AuthForm>);
  const pending = render(true);
  expect(pending).toContain('aria-busy="true"');
  expect(pending).toContain('<fieldset disabled=""');
  expect(pending).toContain('value="user@example.test"');
  expect(pending).toContain('Tampilkan kata sandi');
  expect(render(false)).not.toContain('<fieldset disabled');
});
