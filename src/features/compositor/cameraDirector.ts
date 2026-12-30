/**
 * Modular Camera Director & Causal Beat Planner facade for Skema's Video Compositor.
 * Centralizes deterministic beat-to-element ownership, bound-element coupling,
 * per-pin local artwork crop geometry, and safe-margin 9:16 / 16:9 camera framing.
 */
export {
  buildVideoBeatPlan,
  computeCaptionPages,
  computeDirectorCameraForBeat,
  computeIntroItemTimings,
  computeWordTimings,
  expandWithBoundElements,
  pickSupportedVideoMimeType,
  resolveFocusBoundsFromLayout,
  resolvePinGeometry,
  resolveVideoDimensions,
  splitElementsForTwoPass,
  type BoundElementRefLike,
  type CaptionPageSpec,
  type CaptionWordTiming,
  type DirectorCameraState,
  type ExcalidrawBoundLike,
  type IntroItemScheduleInput,
  type IntroItemTimingSlot,
  type ResolvedPinGeometry,
  type VideoAspectRatio,
  type VideoBeatSpec,
  type VideoLandscapeResolution,
} from "./videoPlan";
