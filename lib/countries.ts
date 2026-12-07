import { countries as codes } from "country-flag-icons";

const names = new Intl.DisplayNames(["en"], { type: "region" });

export const COUNTRIES: { code: string; name: string }[] = codes
  .filter((code) => /^[A-Z]{2}$/.test(code))
  .map((code) => ({ code, name: names.of(code) ?? code }))
  .filter((c) => c.name !== c.code)
  .sort((a, b) => a.name.localeCompare(b.name));

export function countryName(value: unknown) {
  if (typeof value !== "string") return null;
  return COUNTRIES.find((c) => c.name === value.trim())?.name ?? null;
}
