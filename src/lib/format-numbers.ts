// Format database amounts without rounding them
// through JavaScript floating-point calculations.
export function formatDecimal(
  value: string | number,
  minimumDecimals = 0
) {
  const text = String(value);

  if (!/^-?\d+(?:\.\d+)?$/.test(text)) {
    return text;
  }

  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;

  const [whole, fraction = ""] = unsigned.split(".");

  const formattedWhole =
    BigInt(whole).toLocaleString("en-US");

  const decimals = fraction
    .replace(/0+$/, "")
    .padEnd(minimumDecimals, "0");

  return `${negative ? "-" : ""}${formattedWhole}${decimals ? `.${decimals}` : ""
    }`;
}

export function displayUnit(unit: string) {
  return unit === "l" ? "L" : unit;
}
