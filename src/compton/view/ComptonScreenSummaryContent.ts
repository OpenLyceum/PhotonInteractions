/**
 * ComptonScreenSummaryContent.ts
 *
 * Screen summary for the Compton screen. "Current details" states the incident
 * photon, the scattering angle, the shift, and what the electron carries off.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { formatDegrees, formatEnergy, formatWavelength } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { COMPTON_VIEW } from "../../PhotonInteractionsConstants.js";
import type { ComptonModel } from "../model/ComptonModel.js";

export class ComptonScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ComptonModel) {
    const a11y = StringManager.getInstance().getComptonA11yStrings();

    // At θ = 0 nothing is scattered: there is no recoil to give a direction for.
    const scatters = (): boolean => model.recoilKineticProperty.value > 0;
    const detailsPatternProperty = (): TReadOnlyProperty<string> =>
      scatters() ? a11y.currentDetailsPatternStringProperty : a11y.noScatteringDetailsPatternStringProperty;

    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.energyProperty,
        model.thetaProperty,
        model.scatteredEnergyProperty,
        model.recoilKineticProperty,
        model.recoilAngleProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.noScatteringDetailsPatternStringProperty,
      ],
      () =>
        StringUtils.fillIn(detailsPatternProperty().value, {
          energy: formatEnergy(model.energyProperty.value, COMPTON_VIEW.SUMMARY_ENERGY_DIGITS),
          wavelength: formatWavelength(model.wavelengthProperty.value, COMPTON_VIEW.SUMMARY_WAVELENGTH_DIGITS),
          angle: formatDegrees(model.thetaProperty.value, 0),
          shift: formatWavelength(model.shiftProperty.value, COMPTON_VIEW.SUMMARY_SHIFT_DIGITS),
          scatteredWavelength: formatWavelength(
            model.scatteredWavelengthProperty.value,
            COMPTON_VIEW.SUMMARY_WAVELENGTH_DIGITS,
          ),
          scatteredEnergy: formatEnergy(model.scatteredEnergyProperty.value, COMPTON_VIEW.SUMMARY_ENERGY_DIGITS),
          recoilAngle: formatDegrees(model.recoilAngleProperty.value, 0),
          kinetic: formatEnergy(model.recoilKineticProperty.value, COMPTON_VIEW.SUMMARY_ENERGY_DIGITS),
        }),
    );

    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const firingUtterance = new Utterance();
    const onFiringChange = (firing: boolean): void => {
      firingUtterance.alert = firing
        ? a11y.responses.firingStartedStringProperty
        : model.detectorFullProperty.value
          ? a11y.responses.detectorFullStringProperty
          : a11y.responses.firingStoppedStringProperty;
      this.addAccessibleContextResponse(firingUtterance);
    };
    model.firingProperty.lazyLink(onFiringChange);

    const scatteringUtterance = new Utterance();
    const onThetaChange = (): void => {
      scatteringUtterance.alert = StringUtils.fillIn(
        (scatters()
          ? a11y.responses.scatteringUpdatedPatternStringProperty
          : a11y.responses.noScatteringPatternStringProperty
        ).value,
        {
          angle: formatDegrees(model.thetaProperty.value, 0),
          shift: formatWavelength(model.shiftProperty.value, COMPTON_VIEW.SUMMARY_SHIFT_DIGITS),
          scatteredWavelength: formatWavelength(
            model.scatteredWavelengthProperty.value,
            COMPTON_VIEW.SUMMARY_WAVELENGTH_DIGITS,
          ),
          scatteredEnergy: formatEnergy(model.scatteredEnergyProperty.value, COMPTON_VIEW.SUMMARY_ENERGY_DIGITS),
        },
      );
      this.addAccessibleContextResponse(scatteringUtterance);
    };
    model.thetaProperty.lazyLink(onThetaChange);

    this.disposeEmitter.addListener(() => {
      model.firingProperty.unlink(onFiringChange);
      model.thetaProperty.unlink(onThetaChange);
      currentDetailsProperty.dispose();
    });
  }
}
