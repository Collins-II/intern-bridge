export function tpinNumber(form: FormData) {
  const value = form.get("tpin");
  if (typeof value !== "string") return null;
  const digits = value.replace(/[\s-]/g, "");
  return /^\d{10}$/.test(digits) ? digits : null;
}

