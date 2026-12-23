/**
 * PairProductionScreenView.ts
 *
 * Layout for the Pair Production screen:
 *
 *   left     the event, replayed; below it, the energy and momentum budgets
 *   middle   what the products carry, and the equation
 *   right    photon energy, surroundings, energy sharing and field; Reset All
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { betaOfKineticEnergy } from "../../common/model/fourMomentum.js";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/PhotonInteractionsButtonOptions.js";
import { PhotonInteractionsPanel } from "../../common/PhotonInteractionsPanel.js";
import { formatEnergy, formatSignificant } from "../../common/view/chartUtils.js";
import {
  createCheckbox,
  createNumberControl,
  createPlayPauseButton,
  createPushButton,
  createRadioButtonGroup,
  createReadoutRow,
  createSectionHeader,
} from "../../common/view/controlHelpers.js";
import { EquationNode } from "../../common/view/EquationNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import PhotonInteractionsColors from "../../PhotonInteractionsColors.js";
import {
  CONTROL_WIDTH,
  CONTROLS,
  PAIR,
  PAIR_VIEW,
  PHYSICS,
  SCREEN_VIEW_MARGIN,
} from "../../PhotonInteractionsConstants.js";
import type { PairProductionModel } from "../model/PairProductionModel.js";
import { PAIR_REST_ENERGY_KEV, type PairEvent } from "../model/pairProduction.js";
import { PairBudgetNode } from "./PairBudgetNode.js";
import { PairEventNode } from "./PairEventNode.js";
import { PairProductionScreenSummaryContent } from "./PairProductionScreenSummaryContent.js";

export type PairProductionScreenViewOptions = ScreenViewOptions;

const MIDDLE_WIDTH: number = PAIR_VIEW.MIDDLE_WIDTH;
const READOUT_WIDTH = MIDDLE_WIDTH - 24;
const PRESET_BUTTON_TEXT_WIDTH: number = PAIR_VIEW.PRESET_BUTTON_TEXT_WIDTH;
const NO_VALUE = "—";

export class PairProductionScreenView extends ScreenView {
  public constructor(
    model: PairProductionModel,
    showEquationsProperty: TReadOnlyProperty<boolean>,
    providedOptions?: PairProductionScreenViewOptions,
  ) {
    const options = optionize<PairProductionScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new PairProductionScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);

    const bounds = this.layoutBounds;
    const sm = StringManager.getInstance();
    const strings = sm.getPairProductionStrings();
    const common = sm.getCommonStrings();
    const a11y = sm.getPairProductionA11yStrings().controls;

    // ── Left: event and budgets ─────────────────────────────────────────────────
    const eventNode = new PairEventNode(model);
    eventNode.left = bounds.minX + SCREEN_VIEW_MARGIN;
    eventNode.top = bounds.minY + SCREEN_VIEW_MARGIN;

    const playPauseButton = createPlayPauseButton(model.isPlayingProperty);
    playPauseButton.right = eventNode.right - CONTROLS.PLAY_PAUSE_BUTTON_INSET;
    playPauseButton.bottom = eventNode.bottom - CONTROLS.PLAY_PAUSE_BUTTON_INSET;

    const budget = new PairBudgetNode(model);
    budget.left = eventNode.left;
    budget.top = eventNode.bottom + PAIR_VIEW.BUDGET_TOP_GAP;

    // ── Middle: products and equation ───────────────────────────────────────────
    const fromEvent = (format: (event: PairEvent) => string): TReadOnlyProperty<string> =>
      new DerivedProperty([model.eventProperty], (event) => (event ? format(event) : NO_VALUE));
    const speed = (kinetic: (event: PairEvent) => number): TReadOnlyProperty<string> =>
      new DerivedProperty([model.eventProperty, common.speedPatternStringProperty], (event, pattern) =>
        event
          ? StringUtils.fillIn(pattern, {
              value: formatSignificant(
                betaOfKineticEnergy(PHYSICS.ELECTRON_REST_ENERGY_KEV, kinetic(event)),
                PAIR_VIEW.SPEED_DIGITS,
              ),
            })
          : NO_VALUE,
      );
    const readouts = new PhotonInteractionsPanel(
      new VBox({
        align: "left",
        spacing: PAIR_VIEW.READOUTS_SPACING,
        children: [
          createSectionHeader(strings.readoutsHeadingStringProperty),
          createReadoutRow(
            strings.electronEnergyStringProperty,
            fromEvent((event) => formatEnergy(event.electronKinetic, PAIR_VIEW.ELECTRON_KINETIC_DIGITS)),
            PhotonInteractionsColors.electronColorProperty,
            READOUT_WIDTH,
          ),
          createReadoutRow(
            strings.positronEnergyStringProperty,
            fromEvent((event) => formatEnergy(event.positronKinetic, PAIR_VIEW.POSITRON_KINETIC_DIGITS)),
            PhotonInteractionsColors.positronColorProperty,
            READOUT_WIDTH,
          ),
          createReadoutRow(
            strings.electronSpeedStringProperty,
            speed((event) => event.electronKinetic),
            PhotonInteractionsColors.electronColorProperty,
            READOUT_WIDTH,
          ),
          createReadoutRow(
            strings.positronSpeedStringProperty,
            speed((event) => event.positronKinetic),
            PhotonInteractionsColors.positronColorProperty,
            READOUT_WIDTH,
          ),
          createReadoutRow(
            strings.nucleusMomentumStringProperty,
            fromEvent((event) => formatEnergy(event.nucleusMomentum, PAIR_VIEW.NUCLEUS_MOMENTUM_DIGITS, "/c")),
            PhotonInteractionsColors.nucleusColorProperty,
            READOUT_WIDTH,
          ),
          createReadoutRow(
            strings.nucleusKineticStringProperty,
            fromEvent((event) => formatEnergy(event.nucleusKinetic, PAIR_VIEW.NUCLEUS_KINETIC_DIGITS)),
            PhotonInteractionsColors.nucleusColorProperty,
            READOUT_WIDTH,
          ),
          createReadoutRow(
            strings.shortfallStringProperty,
            new DerivedProperty([model.energyProperty, model.shortfallProperty], (energy, shortfall) =>
              energy > PAIR_REST_ENERGY_KEV ? formatEnergy(shortfall, PAIR_VIEW.SHORTFALL_DIGITS, "/c") : NO_VALUE,
            ),
            PhotonInteractionsColors.limitColorProperty,
            READOUT_WIDTH,
          ),
        ],
      }),
      { minWidth: MIDDLE_WIDTH },
    );
    readouts.left = eventNode.right + PAIR_VIEW.READOUTS_LEFT_GAP;
    readouts.top = eventNode.top;

    const equations = new VBox({
      align: "left",
      spacing: PAIR_VIEW.EQUATIONS_SPACING,
      children: [
        new EquationNode("E<sub>γ</sub> = 2mₑc² + K₋ + K₊", showEquationsProperty, MIDDLE_WIDTH),
        new EquationNode("2mₑc² = 1.022 MeV", showEquationsProperty, MIDDLE_WIDTH),
        new EquationNode("r = p / eB", showEquationsProperty, MIDDLE_WIDTH),
      ],
    });
    equations.left = readouts.left;
    equations.top = readouts.bottom + 14;

    // ── Right: controls ─────────────────────────────────────────────────────────
    const energyControl = createNumberControl(
      model.energyMeVProperty,
      new Range(PAIR.ENERGY_MIN_MEV, PAIR.ENERGY_MAX_MEV),
      {
        titleProperty: strings.energyStringProperty,
        valuePatternProperty: common.megaelectronvoltsPatternStringProperty,
        accessibleName: a11y.energyStringProperty,
        accessibleHelpText: a11y.energyHelpStringProperty,
        decimalPlaces: PAIR_VIEW.ENERGY_CONTROL_DECIMAL_PLACES,
        delta: PAIR_VIEW.ENERGY_CONTROL_DELTA,
      },
    );
    const preset = (labelProperty: TReadOnlyProperty<string>, energyMeV: number) =>
      createPushButton(labelProperty, {
        accessibleName: labelProperty,
        accessibleHelpText: a11y.presetHelpStringProperty,
        listener: () => {
          model.energyMeVProperty.value = energyMeV;
        },
        maxTextWidth: PRESET_BUTTON_TEXT_WIDTH,
      });
    const presetButtons = [
      preset(strings.presets.aboveThresholdStringProperty, PAIR.ABOVE_THRESHOLD_PRESET_MEV),
      preset(strings.presets.problemStringProperty, PAIR.PROBLEM_PRESET_MEV),
      preset(strings.presets.workedExampleStringProperty, PAIR.WORKED_EXAMPLE_PRESET_MEV),
    ];
    const photonPanel = new PhotonInteractionsPanel(
      new VBox({
        align: "left",
        spacing: PAIR_VIEW.PHOTON_PANEL_SPACING,
        children: [
          createSectionHeader(strings.photonHeadingStringProperty),
          energyControl,
          new HBox({
            spacing: PAIR_VIEW.PHOTON_PRESET_SPACING,
            children: presetButtons,
          }),
        ],
      }),
      { minWidth: CONTROL_WIDTH + PAIR_VIEW.PHOTON_PANEL_WIDTH_PAD },
    );

    const surroundingsRadio = createRadioButtonGroup(
      model.surroundingsProperty,
      [
        {
          value: "lead" as const,
          labelProperty: strings.surroundings.leadStringProperty,
          accessibleName: strings.surroundings.leadStringProperty,
        },
        {
          value: "carbon" as const,
          labelProperty: strings.surroundings.carbonStringProperty,
          accessibleName: strings.surroundings.carbonStringProperty,
        },
        {
          value: "vacuum" as const,
          labelProperty: strings.surroundings.vacuumStringProperty,
          accessibleName: strings.surroundings.vacuumStringProperty,
        },
      ],
      { accessibleName: a11y.surroundingsStringProperty, accessibleHelpText: a11y.surroundingsHelpStringProperty },
    );
    const surroundingsPanel = new PhotonInteractionsPanel(
      new VBox({
        align: "left",
        spacing: PAIR_VIEW.SURROUNDINGS_PANEL_SPACING,
        children: [createSectionHeader(strings.surroundingsHeadingStringProperty), surroundingsRadio],
      }),
      { minWidth: CONTROL_WIDTH + PAIR_VIEW.SURROUNDINGS_PANEL_WIDTH_PAD },
    );

    const shareControl = createNumberControl(
      model.sharePercentProperty,
      new Range(100 * PAIR.SHARE_MIN, 100 * PAIR.SHARE_MAX),
      {
        titleProperty: strings.shareStringProperty,
        valuePatternProperty: common.percentPatternStringProperty,
        accessibleName: a11y.shareStringProperty,
        accessibleHelpText: a11y.shareHelpStringProperty,
        decimalPlaces: 0,
        delta: 1,
      },
    );
    const fieldCheckbox = createCheckbox(
      model.fieldOnProperty,
      strings.magneticFieldStringProperty,
      a11y.magneticFieldStringProperty,
    );
    const pairPanel = new PhotonInteractionsPanel(
      new VBox({
        align: "left",
        spacing: PAIR_VIEW.PAIR_PANEL_SPACING,
        children: [createSectionHeader(strings.pairHeadingStringProperty), shareControl, fieldCheckbox],
      }),
      { minWidth: CONTROL_WIDTH + PAIR_VIEW.PAIR_PANEL_WIDTH_PAD },
    );

    const rightColumn = new VBox({
      spacing: PAIR_VIEW.RIGHT_COLUMN_SPACING,
      align: "right",
      children: [photonPanel, surroundingsPanel, pairPanel],
    });
    rightColumn.right = bounds.maxX - SCREEN_VIEW_MARGIN;
    rightColumn.top = bounds.minY + SCREEN_VIEW_MARGIN;

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        this.interruptSubtreeInput();
        model.reset();
      },
      right: bounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: bounds.maxY - SCREEN_VIEW_MARGIN,
    });

    this.children = [
      eventNode,
      playPauseButton,
      budget,
      readouts,
      equations,
      rightColumn,
      resetAllButton,
      new Node({
        pdomOrder: [
          energyControl,
          ...presetButtons,
          surroundingsRadio,
          shareControl,
          fieldCheckbox,
          playPauseButton,
          resetAllButton,
        ],
      }),
    ];
  }
}
