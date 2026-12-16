/**
 * PairProductionScreenSummaryContent.ts
 *
 * Screen summary for the Pair Production screen. "Current details" states the
 * photon energy and surroundings, the verdict, and (when a pair is made) how the
 * energy and momentum are shared.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { formatEnergy } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { PAIR_VIEW } from "../../PhotonInteractionsConstants.js";
import type { PairProductionModel, PairStatus, Surroundings } from "../model/PairProductionModel.js";

export class PairProductionScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: PairProductionModel) {
    const sm = StringManager.getInstance();
    const a11y = sm.getPairProductionA11yStrings();
    const strings = sm.getPairProductionStrings();
    const surroundingsNames: Record<Surroundings, TReadOnlyProperty<string>> = {
      lead: strings.surroundings.leadStringProperty,
      carbon: strings.surroundings.carbonStringProperty,
      vacuum: strings.surroundings.vacuumStringProperty,
    };
    const statusNames: Record<PairStatus, TReadOnlyProperty<string>> = {
      below: strings.status.belowStringProperty,
      allowed: strings.status.allowedStringProperty,
      forbidden: strings.status.forbiddenStringProperty,
    };

    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.energyProperty,
        model.surroundingsProperty,
        model.statusProperty,
        model.eventProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.productsPatternStringProperty,
        ...Object.values(surroundingsNames),
        ...Object.values(statusNames),
      ],
      () => {
        const event = model.eventProperty.value;
        const summary = StringUtils.fillIn(a11y.currentDetailsPatternStringProperty.value, {
          energy: formatEnergy(model.energyProperty.value, PAIR_VIEW.SUMMARY_PHOTON_DIGITS),
          surroundings: surroundingsNames[model.surroundingsProperty.value].value.toLowerCase(),
          status: statusNames[model.statusProperty.value].value,
        });
        return event
          ? `${summary} ${StringUtils.fillIn(a11y.productsPatternStringProperty.value, {
              electronKinetic: formatEnergy(event.electronKinetic, PAIR_VIEW.SUMMARY_ELECTRON_DIGITS),
              positronKinetic: formatEnergy(event.positronKinetic, PAIR_VIEW.SUMMARY_POSITRON_DIGITS),
              nucleusMomentum: formatEnergy(event.nucleusMomentum, PAIR_VIEW.SUMMARY_NUCLEUS_MOMENTUM_DIGITS, "/c"),
              nucleusKinetic: formatEnergy(event.nucleusKinetic, PAIR_VIEW.SUMMARY_NUCLEUS_KINETIC_DIGITS),
            })}`
          : summary;
      },
    );

    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const statusUtterance = new Utterance();
    const announceStatus = (): void => {
      statusUtterance.alert = StringUtils.fillIn(a11y.responses.statusChangedPatternStringProperty.value, {
        status: statusNames[model.statusProperty.value].value,
        energy: formatEnergy(model.energyProperty.value, PAIR_VIEW.SUMMARY_PHOTON_DIGITS),
        surroundings: surroundingsNames[model.surroundingsProperty.value].value.toLowerCase(),
      });
      this.addAccessibleContextResponse(statusUtterance);
    };
    model.statusProperty.lazyLink(announceStatus);
    model.surroundingsProperty.lazyLink(announceStatus);

    this.disposeEmitter.addListener(() => {
      model.statusProperty.unlink(announceStatus);
      model.surroundingsProperty.unlink(announceStatus);
      currentDetailsProperty.dispose();
    });
  }
}
