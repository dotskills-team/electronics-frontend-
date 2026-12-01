/**
 * Shelf ("bin") codes: RACK-SHELF-BIN, e.g. "A-2-3" = "A র‍্যাক, ২য় তাক, ৩য় খোপ".
 * Rack is one letter A-Z; shelf and bin are 1-99.
 *
 * Mirror of the backend's bin-code.util.ts (which is the authority) so the
 * form can validate and describe the code while the user types. Input is
 * forgiving — "a - 01 - 3" or Bangla digits "A-১-৩" become "A-1-3".
 */
export interface ParsedBinCode {
  code: string;
  rack: string;
  shelf: number;
  bin: number;
}

const BIN_CODE_PATTERN = /^\s*([A-Za-z])\s*-\s*(\d{1,2})\s*-\s*(\d{1,2})\s*$/;

function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

export function parseBinCode(input: string): ParsedBinCode | null {
  const match = BIN_CODE_PATTERN.exec(toAsciiDigits(input));
  if (!match) return null;
  const rack = match[1].toUpperCase();
  const shelf = Number(match[2]);
  const bin = Number(match[3]);
  if (shelf < 1 || bin < 1) return null;
  return { code: `${rack}-${shelf}-${bin}`, rack, shelf, bin };
}

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
const toBanglaDigits = (n: number) => String(n).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)]);

/** Bangla ordinal: ১ম, ২য়, ৩য়, ৪র্থ, ৫ম, ৬ষ্ঠ, ৭ম … ১০ম, then ১১তম, ১২তম … */
export function banglaOrdinal(n: number): string {
  const suffix: Record<number, string> = {
    1: "ম",
    2: "য়",
    3: "য়",
    4: "র্থ",
    5: "ম",
    6: "ষ্ঠ",
    7: "ম",
    8: "ম",
    9: "ম",
    10: "ম",
  };
  return toBanglaDigits(n) + (suffix[n] ?? "তম");
}

function englishOrdinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

/** "A র‍্যাক, ২য় তাক, ৩য় খোপ" / "Rack A, 2nd shelf, 3rd bin". */
export function describeBinCode(parsed: ParsedBinCode, locale: string): string {
  if (locale.startsWith("bn")) {
    return `${parsed.rack} র‍্যাক, ${banglaOrdinal(parsed.shelf)} তাক, ${banglaOrdinal(parsed.bin)} খোপ`;
  }
  return `Rack ${parsed.rack}, ${englishOrdinal(parsed.shelf)} shelf, ${englishOrdinal(parsed.bin)} bin`;
}
