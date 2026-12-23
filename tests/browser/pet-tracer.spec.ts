import { expect, test } from "@playwright/test";

test("the PET tracer is named, moves with the keyboard, and says where it is", async ({ page }) => {
  await page.goto("/?ea&screens=4");
  const tracer = page.getByRole("application", { name: "Tracer", exact: true });
  await tracer.focus();
  await expect(tracer).toBeFocused();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("ArrowLeft", { delay: 60 });
  }
  await expect(
    page.getByText(/Tracer \d+ centimetres left and 8 centimetres up from the centre/).first(),
  ).toBeAttached();
});
