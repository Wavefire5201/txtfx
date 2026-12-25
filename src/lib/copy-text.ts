/**
 * Copies text, also on plain-HTTP pages (a dev server opened from a phone, a
 * self-hosted copy), where browsers don't provide navigator.clipboard.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

function legacyCopy(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true; // keeps the phone keyboard closed
  field.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}
