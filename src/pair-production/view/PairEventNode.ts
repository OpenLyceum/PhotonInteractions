/**
 * PairEventNode.ts
 *
 * One event, replayed: a photon arrives from the left; if a pair can be made, an
 * electron and a positron leave the nucleus. With the magnetic field on, the two
 * tracks curl in opposite directions and tighten as the particles lose energy,
 * the signature of pair production in a bubble-chamber photograph. The initial
 * radius of each track is to scale: r = p/(eB).
 *
 * If no pair can be made (too little energy, or no nucleus to take momentum),
 * the photon carries straight on.
 */

import { Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { Bounds2, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Circle, Node, Path, Rectangle, Text } from "scenerystack/scenery";
import type { FourMomentum } from "../../common/model/fourMomentum.js";
import { PhotonArrowNode } from "../../common/view/PhotonArrowNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import PhotonInteractionsColors from "../../PhotonInteractionsColors.js";
import { FONTS, PAIR, PAIR_VIEW } from "../../PhotonInteractionsConstants.js";
import type { PairProductionModel, PairStatus } from "../model/PairProductionModel.js";
import { trackRadiusMm } from "../model/pairProduction.js";

const EVENT_WIDTH: number = PAIR_VIEW.EVENT_WIDTH;
const EVENT_HEIGHT: number = PAIR_VIEW.EVENT_HEIGHT;

const VERTEX = new Vector2(PAIR_VIEW.VERTEX_X, PAIR_VIEW.VERTEX_Y);
const PHOTON_START_X: number = PAIR_VIEW.PHOTON_START_X;
/** Fraction of the animation the photon spends arriving. */
const ARRIVAL: number = PAIR_VIEW.ARRIVAL_FRACTION;
const PIXELS_PER_MM: number = PAIR_VIEW.PIXELS_PER_MM;
const STRAIGHT_TRACK_LENGTH: number = PAIR_VIEW.STRAIGHT_TRACK_LENGTH;
const MAX_TRACK_LENGTH: number = PAIR_VIEW.MAX_TRACK_LENGTH;
const TRACK_STEP: number = PAIR_VIEW.TRACK_STEP;
const PHOTON_WIGGLE_PX: number = PAIR_VIEW.PHOTON_WIGGLE_PX;
/** Where the particle labels may go: inside the frame, clear of the title row. */
const LABEL_BOUNDS = new Bounds2(
  PAIR_VIEW.TRACK_LABEL_SIDE_INSET,
  PAIR_VIEW.TRACK_LABEL_TOP_INSET,
  EVENT_WIDTH - PAIR_VIEW.TRACK_LABEL_SIDE_INSET,
  EVENT_HEIGHT - PAIR_VIEW.TRACK_LABEL_SIDE_INSET,
);

/**
 * A track leaving the vertex at `angle` (radians, counter-clockwise on screen being
 * negative because y points down). `curvature` is +1 or −1 for the sense of
 * rotation, 0 for a straight line. `radius` is the initial radius in pixels; it
 * shrinks linearly to a small fraction over two turns' worth of path.
 */
const trackShape = (angle: number, radius: number, curvature: number, length: number): Shape => {
  const shape = new Shape().moveToPoint(VERTEX);
  let x = VERTEX.x;
  let y = VERTEX.y;
  let heading = angle;
  const range = 4 * Math.PI * radius;
  for (let s = 0; s < length; s += TRACK_STEP) {
    x += TRACK_STEP * Math.cos(heading);
    y += TRACK_STEP * Math.sin(heading);
    shape.lineTo(x, y);
    if (curvature !== 0) {
      const r = radius * Math.max(0.06, 1 - s / range);
      heading += (curvature * TRACK_STEP) / r;
    }
  }
  return shape;
};

export class PairEventNode extends Node {
  public constructor(model: PairProductionModel) {
    super();
    const strings = StringManager.getInstance().getPairProductionStrings();

    const frame = new Rectangle(0, 0, EVENT_WIDTH, EVENT_HEIGHT, {
      fill: PhotonInteractionsColors.chartBackgroundColorProperty,
      stroke: PhotonInteractionsColors.panelBorderColorProperty,
      cornerRadius: PAIR_VIEW.EVENT_FRAME_CORNER_RADIUS,
    });
    const title = new Text(strings.eventTitleStringProperty, {
      font: FONTS.CHART_TITLE,
      fill: PhotonInteractionsColors.textColorProperty,
      maxWidth: PAIR_VIEW.TITLE_MAX_WIDTH,
      left: PAIR_VIEW.TITLE_LEFT,
      top: PAIR_VIEW.TITLE_TOP,
    });
    const statusText = new Text("", {
      font: FONTS.CHART_TITLE,
      maxWidth: EVENT_WIDTH - PAIR_VIEW.STATUS_WIDTH_INSET,
    });
    const statusStrings: Record<PairStatus, TReadOnlyProperty<string>> = {
      below: strings.status.belowStringProperty,
      allowed: strings.status.allowedStringProperty,
      forbidden: strings.status.forbiddenStringProperty,
    };
    Multilink.multilink(
      [
        model.statusProperty,
        strings.status.belowStringProperty,
        strings.status.allowedStringProperty,
        strings.status.forbiddenStringProperty,
      ],
      (status) => {
        statusText.string = statusStrings[status].value;
        statusText.fill =
          status === "allowed"
            ? PhotonInteractionsColors.restEnergyColorProperty
            : PhotonInteractionsColors.limitColorProperty;
        statusText.right = EVENT_WIDTH - PAIR_VIEW.STATUS_RIGHT_INSET;
        statusText.top = PAIR_VIEW.STATUS_TOP;
      },
    );

    const nucleus = new Circle(PAIR_VIEW.NUCLEUS_RADIUS, {
      fill: PhotonInteractionsColors.nucleusColorProperty,
      center: VERTEX,
    });
    const nucleusLabel = new Text("", {
      font: FONTS.PARTICLE_LABEL,
      fill: PhotonInteractionsColors.nucleusColorProperty,
    });
    model.surroundingsProperty.link((surroundings) => {
      nucleus.visible = surroundings !== "vacuum";
      nucleusLabel.visible = nucleus.visible;
      nucleusLabel.string = surroundings === "lead" ? "Pb" : "C";
      nucleusLabel.right = VERTEX.x - 13;
      nucleusLabel.top = VERTEX.y + PAIR_VIEW.NUCLEUS_LABEL_TOP_GAP;
    });

    const fieldLabel = new Text(strings.fieldLabelStringProperty, {
      font: FONTS.TICK_LABEL,
      fill: PhotonInteractionsColors.secondaryTextColorProperty,
      maxWidth: PAIR_VIEW.FIELD_LABEL_MAX_WIDTH,
      visibleProperty: model.fieldOnProperty,
    });
    const fieldSymbol = new Text("⊙", {
      font: FONTS.BIG_LABEL,
      fill: PhotonInteractionsColors.secondaryTextColorProperty,
      visibleProperty: model.fieldOnProperty,
      left: PAIR_VIEW.FIELD_SYMBOL_LEFT,
      bottom: EVENT_HEIGHT - PAIR_VIEW.FIELD_SYMBOL_BOTTOM_GAP,
    });
    const placeFieldLabel = (): void => {
      fieldLabel.left = fieldSymbol.right + PAIR_VIEW.FIELD_LABEL_LEFT_GAP;
      fieldLabel.centerY = fieldSymbol.centerY;
    };
    fieldLabel.localBoundsProperty.lazyLink(placeFieldLabel);
    placeFieldLabel();

    const photon = new PhotonArrowNode(PhotonInteractionsColors.photonColorProperty);
    const photonLabel = new Text("γ", { font: FONTS.BIG_LABEL, fill: PhotonInteractionsColors.photonColorProperty });
    photonLabel.centerX = PAIR_VIEW.FIELD_SYMBOL_CENTER_NUDGE;
    photonLabel.bottom = VERTEX.y - PAIR_VIEW.PHOTON_LABEL_BOTTOM_GAP;
    const track = (stroke: typeof PhotonInteractionsColors.electronColorProperty): Path =>
      new Path(null, { stroke, lineWidth: PAIR_VIEW.TRACK_LINE_WIDTH, lineCap: "round" });
    const electronTrack = track(PhotonInteractionsColors.electronColorProperty);
    const positronTrack = track(PhotonInteractionsColors.positronColorProperty);
    const particleLabel = (text: string, fill: typeof PhotonInteractionsColors.electronColorProperty): Text =>
      new Text(text, { font: FONTS.BIG_LABEL, fill });
    const electronLabel = particleLabel("e⁻", PhotonInteractionsColors.electronColorProperty);
    const positronLabel = particleLabel("e⁺", PhotonInteractionsColors.positronColorProperty);

    Multilink.multilink([model.phaseProperty, model.eventProperty, model.fieldOnProperty], (phase, event, fieldOn) => {
      const arriving = phase < ARRIVAL;
      const progress = arriving ? 0 : (phase - ARRIVAL) / (1 - ARRIVAL);
      // The photon: on its way in, then (if nothing happens to it) on its way out.
      const tail = new Vector2(PHOTON_START_X, VERTEX.y);
      photonLabel.visible = true;
      if (arriving) {
        const reach = PHOTON_START_X + (VERTEX.x - 14 - PHOTON_START_X) * (phase / ARRIVAL);
        photon.setArrow(tail, new Vector2(reach, VERTEX.y), PHOTON_WIGGLE_PX);
        photon.visible = true;
      } else if (event) {
        photon.visible = false;
        photonLabel.visible = false;
      } else {
        const reach = VERTEX.x - 14 + (EVENT_WIDTH - 20 - VERTEX.x) * Math.min(1, 1.4 * progress);
        photon.setArrow(tail, new Vector2(reach, VERTEX.y), PHOTON_WIGGLE_PX);
        photon.visible = true;
      }

      const showTracks = event !== null && !arriving;
      electronTrack.visible = showTracks;
      positronTrack.visible = showTracks;
      electronLabel.visible = showTracks;
      positronLabel.visible = showTracks;
      if (event && showTracks) {
        const draw = (path: Path, label: Text, particle: FourMomentum, sense: number): void => {
          // Screen y points down: a momentum above the axis is drawn at a negative angle.
          const angle = -particle.angle;
          const radius = Math.max(1.5, PIXELS_PER_MM * trackRadiusMm(particle.momentumMagnitude, PAIR.FIELD_T));
          const fullLength = fieldOn ? Math.min(MAX_TRACK_LENGTH, 0.85 * 4 * Math.PI * radius) : STRAIGHT_TRACK_LENGTH;
          path.shape = trackShape(angle, radius, fieldOn ? sense : 0, fullLength * Math.min(1, 1.6 * progress));
          if (fieldOn) {
            // To the right of the coil, level with its centre.
            const centre = VERTEX.plus(Vector2.createPolar(radius, angle + (sense * Math.PI) / 2));
            label.center = centre.plusXY(Math.min(radius, 150) + 16, 0);
          } else {
            label.center = VERTEX.plus(Vector2.createPolar(70, angle + sense * 0.3));
          }
          // A fast particle's track leaves the frame; its label stays inside.
          label.center = LABEL_BOUNDS.eroded(Math.max(label.width, label.height) / 2).closestPointTo(label.center);
        };
        // B out of the screen: the positron (below the axis) curls further down, the electron up.
        draw(electronTrack, electronLabel, event.electron, -1);
        draw(positronTrack, positronLabel, event.positron, 1);
      }
    });

    this.children = [
      frame,
      photon,
      electronTrack,
      positronTrack,
      nucleus,
      nucleusLabel,
      photonLabel,
      electronLabel,
      positronLabel,
      fieldSymbol,
      fieldLabel,
      title,
      statusText,
    ];
    this.clipArea = Shape.roundRect(
      0,
      0,
      EVENT_WIDTH,
      EVENT_HEIGHT,
      PAIR_VIEW.EVENT_CLIP_CORNER_X,
      PAIR_VIEW.EVENT_CLIP_CORNER_Y,
    );
  }
}
