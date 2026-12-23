/** Number formatting shared by the readouts and the spoken descriptions. */
import { describe, expect, it } from "vitest";
import {
  formatDegrees,
  formatEnergy,
  formatSignificant,
  formatTickValue,
  formatWavelength,
} from "../src/common/view/chartUtils.js";

describe("formatSignificant", () => {
  it("drops trailing zeros and keeps ordinary values as decimals", () => {
    expect(formatSignificant(0.01213, 3)).toBe("0.0121");
    expect(formatSignificant(0.001, 3)).toBe("0.001");
    expect(formatSignificant(2.5, 4)).toBe("2.5");
    expect(formatSignificant(0, 3)).toBe("0");
    expect(formatSignificant(-0, 3)).toBe("0");
    expect(formatSignificant(Number.NaN)).toBe("—");
  });

  it("writes very small values as a power of ten", () => {
    expect(formatSignificant(2.022e-6, 3)).toBe("2.02 × 10⁻⁶");
    expect(formatSignificant(-9.78e-7, 3)).toBe("-9.78 × 10⁻⁷");
    expect(formatSignificant(1e-10, 3)).toBe("1 × 10⁻¹⁰");
  });
});

describe("formatEnergy", () => {
  it("picks eV, keV, MeV or GeV", () => {
    expect(formatEnergy(0.002, 4)).toBe("2 eV");
    expect(formatEnergy(511, 3)).toBe("511 keV");
    expect(formatEnergy(1022, 4, "/c")).toBe("1.022 MeV/c");
    expect(formatEnergy(2e6, 3)).toBe("2 GeV");
    expect(formatEnergy(0, 4, "/c")).toBe("0 keV/c");
    expect(formatEnergy(9.785e-10, 4)).toBe("9.785 × 10⁻⁷ eV");
  });
});

describe("formatWavelength", () => {
  it("picks fm, pm, nm or µm", () => {
    expect(formatWavelength(0.0005, 3)).toBe("0.5 fm");
    expect(formatWavelength(2.4263, 4)).toBe("2.426 pm");
    expect(formatWavelength(600000, 4)).toBe("600 nm");
    expect(formatWavelength(1.24e6, 3)).toBe("1.24 µm");
  });
});

describe("formatDegrees and formatTickValue", () => {
  it("never writes a negative zero", () => {
    expect(formatDegrees(-1e-16, 0)).toBe("0°");
    expect(formatDegrees(-1e-16)).toBe("0.0°");
    expect(formatTickValue(-0.4, 0)).toBe("0");
    expect(formatTickValue(-0, 2)).toBe("0.00");
    expect(formatDegrees(-Math.PI / 2, 0)).toBe("-90°");
  });
});
