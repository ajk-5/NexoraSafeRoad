import french from "./fr.json";
import { language } from "./language";

const translations: Readonly<Record<string, string>> = french;

/** Only authored interface messages are translated. Values may contain names, IDs or user input. */
export function t(english: string, ...values: unknown[]): string {
  const message = language === "fr" && Object.hasOwn(translations, english) ? translations[english]! : english;
  return values.length ? message.replace(/\{(\d+)\}/g, (_, index: string) => String(values[Number(index)])) : message;
}
