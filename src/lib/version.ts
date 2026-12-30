export const APP_VERSION =
  typeof __SKEMA_VERSION__ === "string" && __SKEMA_VERSION__.trim()
    ? __SKEMA_VERSION__
    : "1.0.0";

export const APP_VERSION_TAG = `v${APP_VERSION} · Tech League`;
export const APP_BUILD_DATE =
  typeof __SKEMA_BUILD_DATE__ === "string" ? __SKEMA_BUILD_DATE__ : "2026-12-30";
