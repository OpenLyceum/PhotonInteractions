/**
 * What the views show and say, checked against the models: captions, summaries,
 * chart positions, and which controls are enabled.
 */
import { BooleanProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Line, type Node, RichText, Text } from "scenerystack/scenery";
import { NumberControl } from "scenerystack/scenery-phet";
import { Checkbox, RectangularPushButton } from "scenerystack/sun";
import { describe, expect, it } from "vitest";
import { AnnihilationModel } from "../src/annihilation/model/AnnihilationModel.js";
import { AnnihilationEventNode } from "../src/annihilation/view/AnnihilationEventNode.js";
import { AnnihilationScreenSummaryContent } from "../src/annihilation/view/AnnihilationScreenSummaryContent.js";
import { AnnihilationScreenView } from "../src/annihilation/view/AnnihilationScreenView.js";
import { formatEnergy } from "../src/common/view/chartUtils.js";
import { ComptonModel } from "../src/compton/model/ComptonModel.js";
import { ComptonChartsNode } from "../src/compton/view/ComptonChartsNode.js";
import { ComptonScreenSummaryContent } from "../src/compton/view/ComptonScreenSummaryContent.js";
import { ComptonScreenView } from "../src/compton/view/ComptonScreenView.js";
import { StringManager } from "../src/i18n/StringManager.js";
import { COMPTON, PAIR_VIEW, XRAY, XRAY_VIEW } from "../src/PhotonInteractionsConstants.js";
import { PairProductionModel } from "../src/pair-production/model/PairProductionModel.js";
import { PairBudgetNode } from "../src/pair-production/view/PairBudgetNode.js";
import { PairEventNode } from "../src/pair-production/view/PairEventNode.js";
import { PairProductionScreenView } from "../src/pair-production/view/PairProductionScreenView.js";
import { XRayTubeModel } from "../src/xray-tube/model/XRayTubeModel.js";
import { XRAY_TARGETS } from "../src/xray-tube/model/xrayTargets.js";
import { XRaySpectrumChartNode } from "../src/xray-tube/view/XRaySpectrumChartNode.js";

const showEquationsProperty = new BooleanProperty(true);
const strings = StringManager.getInstance();

const descendants = (root: Node): Node[] => [root, ...root.children.flatMap((child) => descendants(child))];

const textNode = (root: Node, matches: (text: string) => boolean): Text => {
  const found = descendants(root).find((node): node is Text => node instanceof Text && matches(node.string));
  if (!found) {
    throw new Error("No matching Text");
  }
  return found;
};

const allText = (root: Node): string[] =>
  descendants(root).flatMap((node) => (node instanceof Text ? [node.string] : []));

const checkbox = (root: Node, name: TReadOnlyProperty<string>): Checkbox => {
  const found = descendants(root).find((node) => node instanceof Checkbox && allText(node).includes(name.value));
  if (!(found instanceof Checkbox)) {
    throw new Error(`No checkbox "${name.value}"`);
  }
  return found;
};

const pressButton = (root: Node, label: string): void => {
  const found = descendants(root).find(
    (node) => node instanceof RectangularPushButton && allText(node).includes(label),
  );
  if (!(found instanceof RectangularPushButton)) {
    throw new Error(`No button "${label}"`);
  }
  found.pdomClick();
};

/** All the paragraphs of a screen summary. */
const summaryText = (summary: Node): string =>
  descendants(summary)
    .map((node) => node.innerContent ?? "")
    .join(" ");

describe("Pair Production", () => {
  it("captions the momentum budget with the least recoil and the recoil in the Products panel", () => {
    const model = new PairProductionModel();
    const budget = new PairBudgetNode(model);
    for (const energy of [1.5, 2.5, 3, 10]) {
      model.energyMeVProperty.value = energy;
      const recoil = model.eventProperty.value?.nucleusMomentum ?? 0;
      const least = formatEnergy(model.shortfallProperty.value, 3, "/c");
      const actual = formatEnergy(recoil, PAIR_VIEW.NUCLEUS_MOMENTUM_DIGITS, "/c");
      expect(recoil).toBeGreaterThan(model.shortfallProperty.value);
      expect(allText(budget)).toContain(`The nucleus takes at least ${least} (here ${actual}).`);
    }
    model.surroundingsProperty.value = "vacuum";
    expect(allText(budget).join()).toContain("Nothing is there to take the missing 52.4 keV/c.");
  });

  it("sets each preset button's own label", () => {
    const model = new PairProductionModel();
    const view = new PairProductionScreenView(model, showEquationsProperty);
    const presets = strings.getPairProductionStrings().presets;
    for (const label of [
      presets.aboveThresholdStringProperty,
      presets.problemStringProperty,
      presets.workedExampleStringProperty,
    ]) {
      pressButton(view, label.value);
      expect(model.energyMeVProperty.value).toBe(Number.parseFloat(label.value));
      expect(model.statusProperty.value).toBe("allowed");
    }
  });

  it("keeps the particle labels inside the frame", () => {
    const model = new PairProductionModel();
    const node = new PairEventNode(model);
    model.phaseProperty.value = 0.9;
    for (const fieldOn of [false, true]) {
      model.fieldOnProperty.value = fieldOn;
      for (const energy of [1.03, 3, 6, 10]) {
        model.energyMeVProperty.value = energy;
        for (const share of [5, 50, 80, 95]) {
          model.sharePercentProperty.value = share;
          for (const symbol of ["e⁻", "e⁺"]) {
            const { bounds } = textNode(node, (text) => text === symbol);
            expect(bounds.minX).toBeGreaterThanOrEqual(0);
            expect(bounds.minY).toBeGreaterThanOrEqual(0);
            expect(bounds.maxX).toBeLessThanOrEqual(PAIR_VIEW.EVENT_WIDTH);
            expect(bounds.maxY).toBeLessThanOrEqual(PAIR_VIEW.EVENT_HEIGHT);
          }
        }
      }
    }
  });
});

describe("X-ray spectrum chart", () => {
  /** x of the cutoff line and of each labelled line, in chart pixels. */
  const positions = (chart: Node): { cutoff: number; lines: Map<string, number> } => {
    const cutoff = descendants(chart).find((node) => node instanceof Line && node.lineDash.length > 0);
    const lines = new Map<string, number>();
    for (const node of descendants(chart)) {
      if (node instanceof Text && node.visible && /^[KL][αβγ]/.test(node.string)) {
        lines.set(node.string, node.centerX);
      }
    }
    return { cutoff: cutoff?.x ?? Number.NaN, lines };
  };

  for (const axis of ["wavelength", "energy"] as const) {
    it(`moves the cutoff and never the lines, against ${axis}`, () => {
      const model = new XRayTubeModel();
      const chart = new XRaySpectrumChartNode(model);
      model.axisProperty.value = axis;
      for (const target of XRAY_TARGETS) {
        model.targetIdProperty.value = target.id;
        const seen = new Map<string, number>();
        let previous: number | null = null;
        for (let voltage = XRAY.VOLTAGE_MIN_KV; voltage <= XRAY.VOLTAGE_MAX_KV; voltage += 5) {
          model.voltageProperty.value = voltage;
          const { cutoff, lines } = positions(chart);
          // The cutoff is on the chart, with some of the spectrum beyond it, at every voltage.
          expect(cutoff).toBeGreaterThan(5);
          expect(cutoff).toBeLessThan(XRAY_VIEW.SPECTRUM_WIDTH - 5);
          if (previous !== null) {
            expect(axis === "energy" ? cutoff - previous : previous - cutoff).toBeGreaterThan(0);
          }
          previous = cutoff;
          for (const [label, x] of lines) {
            expect(x).toBeCloseTo(seen.get(label) ?? x, 6);
            seen.set(label, x);
          }
        }
        expect(seen.size).toBe(target.lines.length);
      }
    });
  }

  it("keeps the limit's label inside the frame", () => {
    const model = new XRayTubeModel();
    const chart = new XRaySpectrumChartNode(model);
    for (const axis of ["wavelength", "energy"] as const) {
      model.axisProperty.value = axis;
      for (const voltage of [5, 6, 20, 80, 150]) {
        model.voltageProperty.value = voltage;
        const label = descendants(chart).find((node) => node instanceof RichText && /hc\/eV|= eV/.test(node.string));
        expect(label?.right).toBeLessThanOrEqual(XRAY_VIEW.SPECTRUM_WIDTH);
        expect(label?.left).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("Annihilation", () => {
  it("describes the single photon, not two, in single-photon mode", () => {
    const model = new AnnihilationModel();
    const summary = new AnnihilationScreenSummaryContent(model);
    expect(summaryText(summary)).toContain("Photon 1 carries 511 keV at 90°");
    model.onePhotonProperty.value = true;
    const text = summaryText(summary);
    expect(text).toContain("carry 1.022 MeV/c of momentum, but the pair brings only 0 keV/c");
    expect(text).not.toContain("Photon 1");
  });

  it("never gives an angle of -0°", () => {
    const model = new AnnihilationModel();
    const summary = new AnnihilationScreenSummaryContent(model);
    model.cmAngleDegreesProperty.value = 180;
    expect(summaryText(summary)).toContain("photon 2 carries 511 keV at 0°");
  });

  it("blanks the two-photon readouts and disables the angle control in single-photon mode", () => {
    const model = new AnnihilationModel();
    const view = new AnnihilationScreenView(model, showEquationsProperty);
    const angleControl = descendants(view).find(
      (node) =>
        node instanceof NumberControl &&
        allText(node).includes(strings.getAnnihilationStrings().cmAngleStringProperty.value),
    );
    expect(angleControl?.enabled).toBe(true);
    expect(allText(view)).not.toContain("—");
    model.onePhotonProperty.value = true;
    expect(angleControl?.enabled).toBe(false);
    expect(allText(view).filter((text) => text === "—")).toHaveLength(7);
    model.reset();
    expect(angleControl?.enabled).toBe(true);
  });

  it("keeps the particle labels off the photons of an annihilation at rest", () => {
    const model = new AnnihilationModel();
    const node = new AnnihilationEventNode(model);
    const vertex = { x: 190, y: 128 };
    for (let degrees = 0; degrees <= 180; degrees += 5) {
      model.cmAngleDegreesProperty.value = degrees;
      const angle = (degrees * Math.PI) / 180;
      for (const symbol of ["e⁻", "e⁺"]) {
        const { center } = textNode(node, (text) => text === symbol);
        // Distance from the label's centre to the line both photons lie on.
        const distance = Math.abs((center.x - vertex.x) * Math.sin(angle) + (center.y - vertex.y) * Math.cos(angle));
        expect(distance).toBeGreaterThan(15);
      }
    }
  });
});

describe("Compton", () => {
  it("gives no recoil direction when nothing is scattered", () => {
    const model = new ComptonModel();
    const summary = new ComptonScreenSummaryContent(model);
    const view = new ComptonScreenView(model, showEquationsProperty);
    expect(summaryText(summary)).toContain("The electron recoils at");
    expect(allText(view)).not.toContain("—");
    model.angleDegreesProperty.value = 0;
    expect(summaryText(summary)).toContain("the electron does not recoil");
    expect(summaryText(summary)).not.toContain("recoils at");
    expect(allText(view)).toContain("—");
  });

  it("enables the bound-electron checkbox only with the spectrometer", () => {
    const model = new ComptonModel();
    const view = new ComptonScreenView(model, showEquationsProperty);
    const bound = checkbox(view, strings.getComptonStrings().includeBoundStringProperty);
    expect(bound.enabled).toBe(false);
    model.graphProperty.value = "spectrometer";
    expect(bound.enabled).toBe(true);
    model.graphProperty.value = "detector";
    expect(bound.enabled).toBe(false);
  });

  it("disables firing at the cap, says why, and allows it again after Clear", () => {
    const model = new ComptonModel();
    const view = new ComptonScreenView(model, showEquationsProperty);
    const fire = checkbox(view, strings.getComptonStrings().firePhotonsStringProperty);
    model.graphProperty.value = "detector";
    model.firePhotons(COMPTON.MAX_EVENTS);
    expect(fire.enabled).toBe(false);
    expect(allText(view)).toContain(`Detector full at ${COMPTON.MAX_EVENTS} photons: press Clear`);
    model.clearHistogram();
    expect(fire.enabled).toBe(true);
  });

  it("keeps the Compton edge label off the vertical axis at every energy", () => {
    const model = new ComptonModel();
    const charts = new ComptonChartsNode(model);
    model.graphProperty.value = "detector";
    for (let log = COMPTON.LOG_ENERGY_MIN; log <= COMPTON.LOG_ENERGY_MAX; log += 0.25) {
      model.logEnergyProperty.value = log;
      expect(textNode(charts, (text) => text === "Compton edge").left).toBeGreaterThan(0);
    }
  });
});
