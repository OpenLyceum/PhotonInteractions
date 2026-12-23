/**
 * ComptonChartsNode.ts
 *
 * The three graphs of the Compton screen, one shown at a time:
 *
 *   shift          λ′ − λ against θ: one universal curve, whatever the source.
 *                  A second trace, E′/E, does depend on the source.
 *   spectrometer   what Compton measured at one angle: an unshifted line and a
 *                  shifted one that walks away as θ grows.
 *   detector       the energy a gamma-ray detector records: a Klein–Nishina
 *                  continuum ending at the Compton edge, and the photopeak.
 */

import { DerivedProperty, Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { LinePlot } from "scenerystack/bamboo";
import { Range, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { StringUtils } from "scenerystack/phetcommon";
import { Circle, Line, Node, Path, Text, VBox } from "scenerystack/scenery";
import { ChartFrameNode } from "../../common/view/ChartFrameNode.js";
import { formatEnergyParts } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import PhotonInteractionsColors from "../../PhotonInteractionsColors.js";
import { COMPTON, COMPTON_VIEW, FONTS } from "../../PhotonInteractionsConstants.js";
import type { ComptonModel } from "../model/ComptonModel.js";
import { comptonShift, scatteredEnergy, spectrometerIntensity } from "../model/compton.js";

const WIDTH: number = COMPTON_VIEW.CHART_WIDTH;
const HEIGHT: number = COMPTON_VIEW.CHART_HEIGHT;
const SAMPLES: number = COMPTON_VIEW.CHART_SAMPLES;

/** Top of the shift chart, pm: just above the 180° shift of 2h/mc = 4.85 pm. */
const SHIFT_AXIS_MAX_PM: number = COMPTON_VIEW.SHIFT_AXIS_MAX_PM;

type Paint = typeof PhotonInteractionsColors.textColorProperty;

const chartLabel = (content: TReadOnlyProperty<string> | string, fill: Paint): Text =>
  new Text(content, { font: FONTS.TICK_LABEL, fill, maxWidth: COMPTON_VIEW.CHART_LABEL_MAX_WIDTH });

const titled = (titleProperty: TReadOnlyProperty<string>, chart: Node): Node =>
  new VBox({
    align: "left",
    spacing: COMPTON_VIEW.TITLED_CHART_SPACING,
    children: [
      new Text(titleProperty, {
        font: FONTS.CHART_TITLE,
        fill: PhotonInteractionsColors.textColorProperty,
        maxWidth: WIDTH + COMPTON_VIEW.CHART_TITLE_WIDTH_PAD,
      }),
      chart,
    ],
  });

export class ComptonChartsNode extends Node {
  public constructor(model: ComptonModel) {
    super();
    const strings = StringManager.getInstance().getComptonStrings();

    // ── Shift against angle ─────────────────────────────────────────────────────
    const shiftChart = new ChartFrameNode({
      viewWidth: WIDTH,
      viewHeight: HEIGHT,
      xRange: new Range(0, COMPTON_VIEW.SHIFT_CHART_RANGE_MAX),
      yRange: new Range(0, SHIFT_AXIS_MAX_PM),
      xAxisLabelProperty: strings.shiftChartXStringProperty,
      yAxisLabelProperty: strings.shiftChartYStringProperty,
      targetDivisions: 6,
    });
    const shiftTransform = shiftChart.chartTransform;
    const shiftPoints: Vector2[] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const degrees = (180 * i) / SAMPLES;
      shiftPoints.push(new Vector2(degrees, comptonShift((degrees * Math.PI) / 180)));
    }
    const shiftCurve = new LinePlot(shiftTransform, shiftPoints, {
      stroke: PhotonInteractionsColors.scatteredPhotonColorProperty,
      lineWidth: COMPTON_VIEW.SHIFT_CURVE_LINE_WIDTH,
    });
    // E′/E shares the plot, scaled so that 1 is the top of the frame; its own axis is on the right.
    const ratioCurve = new LinePlot(shiftTransform, [], {
      stroke: PhotonInteractionsColors.electronColorProperty,
      lineWidth: COMPTON_VIEW.RATIO_CURVE_LINE_WIDTH,
      lineDash: [COMPTON_VIEW.RATIO_CURVE_DASH, COMPTON_VIEW.RATIO_CURVE_GAP],
    });
    shiftChart.plotLayer.children = [ratioCurve, shiftCurve];
    const shiftMarker = new Circle(COMPTON_VIEW.SHIFT_MARKER_RADIUS, {
      fill: PhotonInteractionsColors.scatteredPhotonColorProperty,
    });
    const ratioMarker = new Circle(COMPTON_VIEW.RATIO_MARKER_RADIUS, {
      fill: PhotonInteractionsColors.electronColorProperty,
    });
    const ratioTicks = [0, 0.5, 1].map((value) => {
      const tick = chartLabel(String(value), PhotonInteractionsColors.electronColorProperty);
      tick.left = WIDTH + COMPTON_VIEW.RATIO_TICKS_LEFT_GAP;
      tick.centerY = shiftTransform.modelToViewY(value * SHIFT_AXIS_MAX_PM);
      return tick;
    });
    const ratioAxisLabel = chartLabel(
      strings.energyRatioStringProperty,
      PhotonInteractionsColors.electronColorProperty,
    );
    ratioAxisLabel.rotation = -Math.PI / 2;
    const placeRatioAxisLabel = (): void => {
      ratioAxisLabel.left = WIDTH + COMPTON_VIEW.RATIO_AXIS_LABEL_LEFT_GAP;
      ratioAxisLabel.centerY = HEIGHT / 2;
    };
    ratioAxisLabel.localBoundsProperty.lazyLink(placeRatioAxisLabel);
    placeRatioAxisLabel();
    shiftChart.overlayLayer.children = [...ratioTicks, ratioAxisLabel, ratioMarker, shiftMarker];

    model.energyProperty.link((energy) => {
      const points: Vector2[] = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const degrees = (180 * i) / SAMPLES;
        points.push(
          new Vector2(degrees, (SHIFT_AXIS_MAX_PM * scatteredEnergy(energy, (degrees * Math.PI) / 180)) / energy),
        );
      }
      ratioCurve.setDataSet(points);
    });
    Multilink.multilink(
      [model.angleDegreesProperty, model.shiftProperty, model.energyProperty, model.scatteredEnergyProperty],
      (degrees, shift, energy, scattered) => {
        const x = shiftTransform.modelToViewX(degrees);
        shiftMarker.center = new Vector2(x, shiftTransform.modelToViewY(shift));
        ratioMarker.center = new Vector2(x, shiftTransform.modelToViewY((SHIFT_AXIS_MAX_PM * scattered) / energy));
      },
    );

    // ── Spectrometer ────────────────────────────────────────────────────────────
    const spectrometerChart = new ChartFrameNode({
      viewWidth: WIDTH,
      viewHeight: HEIGHT,
      xRange: new Range(COMPTON.SPECTROMETER_SHIFT_MIN_PM, COMPTON.SPECTROMETER_SHIFT_MAX_PM),
      yRange: new Range(0, COMPTON_VIEW.SPECTROMETER_CHART_RANGE_MAX),
      xAxisLabelProperty: strings.spectrometerXStringProperty,
      yAxisLabelProperty: strings.spectrometerYStringProperty,
      targetDivisions: 6,
    });
    const spectrometerTransform = spectrometerChart.chartTransform;
    const spectrometerCurve = new LinePlot(spectrometerTransform, [], {
      stroke: PhotonInteractionsColors.textColorProperty,
      lineWidth: COMPTON_VIEW.SPECTROMETER_CURVE_LINE_WIDTH,
    });
    const verticalLine = (stroke: Paint): Line =>
      new Line(0, 0, 0, HEIGHT, {
        stroke,
        lineDash: [COMPTON_VIEW.SPECTROMETER_PEAK_DASH, COMPTON_VIEW.SPECTROMETER_PEAK_DASH],
      });
    const unshiftedLine = verticalLine(PhotonInteractionsColors.photonColorProperty);
    unshiftedLine.x = spectrometerTransform.modelToViewX(0);
    const shiftedLine = verticalLine(PhotonInteractionsColors.scatteredPhotonColorProperty);
    spectrometerChart.plotLayer.children = [unshiftedLine, shiftedLine, spectrometerCurve];
    const unshiftedLabel = chartLabel(strings.unshiftedStringProperty, PhotonInteractionsColors.photonColorProperty);
    const shiftedLabel = chartLabel(
      strings.shiftedStringProperty,
      PhotonInteractionsColors.scatteredPhotonColorProperty,
    );
    spectrometerChart.overlayLayer.children = [unshiftedLabel, shiftedLabel];

    Multilink.multilink(
      [
        model.wavelengthProperty,
        model.thetaProperty,
        model.includeBoundProperty,
        unshiftedLabel.localBoundsProperty,
        shiftedLabel.localBoundsProperty,
      ],
      (wavelength, theta, includeBound) => {
        const points: Vector2[] = [];
        const span = COMPTON.SPECTROMETER_SHIFT_MAX_PM - COMPTON.SPECTROMETER_SHIFT_MIN_PM;
        const count = 2 * SAMPLES;
        for (let i = 0; i <= count; i++) {
          const shift = COMPTON.SPECTROMETER_SHIFT_MIN_PM + (span * i) / count;
          points.push(new Vector2(shift, spectrometerIntensity(shift, wavelength, theta, includeBound)));
        }
        spectrometerCurve.setDataSet(points);
        const shiftedX = spectrometerTransform.modelToViewX(comptonShift(theta));
        shiftedLine.x = shiftedX;
        unshiftedLine.visible = includeBound;
        unshiftedLabel.visible = includeBound;
        // Labels along the top of the frame, the shifted one a row lower when the two would collide.
        unshiftedLabel.centerX = unshiftedLine.x;
        unshiftedLabel.top = COMPTON_VIEW.SPECTROMETER_LABEL_TOP;
        shiftedLabel.centerX = Math.min(
          WIDTH - shiftedLabel.width / 2 - COMPTON_VIEW.SHIFTED_LABEL_CENTER_NUDGE,
          shiftedX,
        );
        const collide = includeBound && shiftedLabel.left < unshiftedLabel.right + 6;
        shiftedLabel.top = collide ? COMPTON_VIEW.SHIFTED_LABEL_TOP_COLLIDE : 3;
      },
    );

    // ── Detector spectrum ───────────────────────────────────────────────────────
    // The axis is in whichever unit suits the photon: eV, keV or MeV.
    const axisUnitProperty = new DerivedProperty([model.energyProperty], (energy) => formatEnergyParts(energy).unit);
    const detectorXLabelProperty = new DerivedProperty(
      [strings.detectorXPatternStringProperty, axisUnitProperty],
      (pattern, unit) => StringUtils.fillIn(pattern, { unit }),
    );
    const detectorChart = new ChartFrameNode({
      viewWidth: WIDTH,
      viewHeight: HEIGHT,
      xRange: new Range(0, 1),
      yRange: new Range(0, 1),
      xAxisLabelProperty: detectorXLabelProperty,
      yAxisLabelProperty: strings.detectorYStringProperty,
      targetDivisions: 6,
    });
    const detectorTransform = detectorChart.chartTransform;
    const bars = new Path(null, { fill: PhotonInteractionsColors.histogramColorProperty });
    const expectedCurve = new LinePlot(detectorTransform, [], {
      stroke: PhotonInteractionsColors.textColorProperty,
      lineWidth: COMPTON_VIEW.EXPECTED_CURVE_LINE_WIDTH,
    });
    const edgeLine = verticalLine(PhotonInteractionsColors.limitColorProperty);
    const peakLine = verticalLine(PhotonInteractionsColors.photonColorProperty);
    detectorChart.plotLayer.children = [bars, edgeLine, peakLine, expectedCurve];
    const edgeLabel = chartLabel(strings.comptonEdgeStringProperty, PhotonInteractionsColors.limitColorProperty);
    const peakLabel = chartLabel(strings.photopeakStringProperty, PhotonInteractionsColors.photonColorProperty);
    detectorChart.overlayLayer.children = [edgeLabel, peakLabel];

    const updateDetector = (): void => {
      const energy = model.energyProperty.value;
      const unitScale = energy / Number(formatEnergyParts(energy, COMPTON_VIEW.UNIT_SCALE_DIGITS).value);
      const xMax = (COMPTON.DETECTOR_RANGE_FACTOR * energy) / unitScale;
      const binWidth = xMax / COMPTON.DETECTOR_BINS;
      const fractions = model.expectedFractionsProperty.value;
      const events = model.eventCountProperty.value;
      // Before any photon is fired the expected shape is drawn as if 1000 had been.
      const scale = events > 0 ? events : 1000;
      const yMax = Math.max(5, 1.25 * scale * Math.max(...fractions), 1.1 * Math.max(...model.histogram));
      detectorChart.setRanges(new Range(0, xMax), new Range(0, yMax));

      expectedCurve.setDataSet(fractions.map((fraction, i) => new Vector2((i + 0.5) * binWidth, fraction * scale)));

      const shape = new Shape();
      const baseline = detectorTransform.modelToViewY(0);
      model.histogram.forEach((count, i) => {
        if (count > 0) {
          const left = detectorTransform.modelToViewX(i * binWidth);
          const right = detectorTransform.modelToViewX((i + 1) * binWidth);
          const top = detectorTransform.modelToViewY(count);
          shape.rect(left, top, right - left, baseline - top);
        }
      });
      bars.shape = shape;

      edgeLine.x = detectorTransform.modelToViewX(model.comptonEdgeProperty.value / unitScale);
      peakLine.x = detectorTransform.modelToViewX(energy / unitScale);
      peakLabel.right = Math.min(WIDTH - COMPTON_VIEW.PHOTOPEAK_LABEL_RIGHT_GAP, peakLine.x + peakLabel.width / 2);
      peakLabel.top = COMPTON_VIEW.SPECTROMETER_LABEL_TOP;
      edgeLabel.right = Math.min(peakLabel.left - COMPTON_VIEW.EDGE_LABEL_RIGHT_GAP, edgeLine.x + edgeLabel.width / 2);
      // At low energy the edge is close to zero, and the label must not cover the vertical axis.
      edgeLabel.left = Math.max(COMPTON_VIEW.EDGE_LABEL_MIN_LEFT, edgeLabel.left);
      edgeLabel.top = COMPTON_VIEW.SPECTROMETER_LABEL_TOP;
    };
    model.histogramChangedEmitter.addListener(updateDetector);
    model.expectedFractionsProperty.link(updateDetector);
    edgeLabel.localBoundsProperty.lazyLink(updateDetector);
    peakLabel.localBoundsProperty.lazyLink(updateDetector);

    const shiftNode = titled(strings.shiftChartTitleStringProperty, shiftChart);
    const spectrometerNode = titled(strings.spectrometerTitleStringProperty, spectrometerChart);
    const detectorNode = titled(strings.detectorTitleStringProperty, detectorChart);
    model.graphProperty.link((graph) => {
      shiftNode.visible = graph === "shift";
      spectrometerNode.visible = graph === "spectrometer";
      detectorNode.visible = graph === "detector";
    });
    this.children = [shiftNode, spectrometerNode, detectorNode];
  }
}
