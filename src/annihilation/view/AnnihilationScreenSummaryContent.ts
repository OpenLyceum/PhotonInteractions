/**
 * AnnihilationScreenSummaryContent.ts
 *
 * Screen summary for the Annihilation screen. "Current details" gives the
 * positron's kinetic energy and each photon's energy and direction, or, with "try a
 * single photon" on, the momentum that photon would need and what the pair has.
 */

import { DerivedProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { formatDegrees, formatEnergy } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { ANNIHILATION_VIEW } from "../../PhotonInteractionsConstants.js";
import type { AnnihilationModel } from "../model/AnnihilationModel.js";

export class AnnihilationScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: AnnihilationModel) {
    const a11y = StringManager.getInstance().getAnnihilationA11yStrings();

    const currentDetailsProperty = new DerivedProperty(
      [
        model.kineticProperty,
        model.photonsProperty,
        model.openingAngleProperty,
        model.onePhotonProperty,
        model.totalProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.onePhotonDetailsPatternStringProperty,
      ],
      (kinetic, [first, second], opening, onePhoton, total, pattern, onePhotonPattern) =>
        StringUtils.fillIn(onePhoton ? onePhotonPattern : pattern, {
          kinetic: formatEnergy(kinetic, ANNIHILATION_VIEW.SUMMARY_KINETIC_DIGITS),
          energy1: formatEnergy(first.energy, ANNIHILATION_VIEW.SUMMARY_PHOTON_DIGITS),
          angle1: formatDegrees(first.angle, 0),
          energy2: formatEnergy(second.energy, ANNIHILATION_VIEW.SUMMARY_PHOTON_DIGITS),
          angle2: formatDegrees(second.angle, 0),
          opening: formatDegrees(opening, 0),
          // One photon would carry the pair's whole energy, and so momentum E/c.
          needed: formatEnergy(total.energy, ANNIHILATION_VIEW.EVENT_ENERGY_DIGITS, "/c"),
          available: formatEnergy(total.px, ANNIHILATION_VIEW.EVENT_PX_DIGITS, "/c"),
        }),
    );

    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });

    const modeUtterance = new Utterance();
    const onOnePhotonChange = (onePhoton: boolean): void => {
      modeUtterance.alert = onePhoton
        ? a11y.responses.onePhotonForbiddenStringProperty
        : a11y.responses.twoPhotonAllowedStringProperty;
      this.addAccessibleContextResponse(modeUtterance);
    };
    model.onePhotonProperty.lazyLink(onOnePhotonChange);

    const recordingUtterance = new Utterance();
    const onRecordingChange = (recording: boolean): void => {
      recordingUtterance.alert = recording
        ? a11y.responses.recordingStartedStringProperty
        : a11y.responses.recordingStoppedStringProperty;
      this.addAccessibleContextResponse(recordingUtterance);
    };
    model.recordingProperty.lazyLink(onRecordingChange);

    this.disposeEmitter.addListener(() => {
      model.onePhotonProperty.unlink(onOnePhotonChange);
      model.recordingProperty.unlink(onRecordingChange);
      currentDetailsProperty.dispose();
    });
  }
}
