// SPDX-License-Identifier: Apache-2.0
import { HUD_VR_DEPTH_MIN_RADIUS_M } from "./hud-placement-policy.js";

/** The title-bar plane a window's vrZ is measured from (matches the VR depth-drag runtime). */
const HUD_VR_BASE_Z = 0.002;
/** Hidden windows are parked far above the layout (see HudWindowModel.setHidden). */
const HUD_HIDDEN_Y_BELOW = -1000;
/** How far in front of the nearest panel a focused scene object sits, in meters. */
const XR_FOCUS_MARGIN_M = 0.5;
/** The nearest a focused scene object comes, in meters. */
const XR_FOCUS_MIN_M = 0.75;

/**
 * Purpose: keep the headset HUD on its own sphere, in front of the world.
 *
 * The HUD is not part of the world scene. While presenting, its materials do not test scene depth
 * (they still write none), so a nearer world mesh cannot hide a panel; leaving the headset restores
 * any material that had its own depth test. A controller ray that hits a panel belongs to that panel.
 * `setXrSceneRayTest` stays callable for apps that already register a scene query, and that query is
 * not used to take the ray. `getXrFocusDistance` is a distance in front of every shown panel, for
 * placing scene content; it does not put the world in front of the HUD. On the desktop nothing about
 * drawing or hit testing changes: the HUD draws over the scene and the desktop window stack applies.
 *
 * @param {object} deps
 * @param {object} deps.hud HUD state (root, ui.order, ui.windows).
 * @param {{ xr?: { isPresenting?: boolean } }} deps.renderer Renderer whose XR presentation gates the depth sync.
 * @param {number} deps.vrDistance Default HUD distance in meters (a window's distance is vrDistance - vrZ).
 * @param {number} [deps.vrDepthMinRadius] The nearest a window can be pushed, in meters.
 * @param {() => ({ x: number, y: number, z: number } | null)} [deps.getHeadPosition] The viewer's head in world space.
 * @returns {{
 *   setXrSceneRayTest: (test: ((origin: object, direction: object) => number | null) | null) => void,
 *   sceneIsNearerAlongRay: (origin: object, direction: object, hudDistance: number) => boolean,
 *   getXrFocusDistance: (options?: { from?: { x: number, y: number, z: number }, margin?: number, min?: number }) => number,
 *   syncHudDepth: () => void,
 * }}
 */
export function createHudXrSceneDepthRuntime({ hud, renderer, vrDistance, vrDepthMinRadius, getHeadPosition = () => null } = {}) {
  const minRadius = Number.isFinite(Number(vrDepthMinRadius)) ? Number(vrDepthMinRadius) : HUD_VR_DEPTH_MIN_RADIUS_M;
  let depthApplied = false;

  function presenting() {
    return !!renderer?.xr?.isPresenting;
  }

  /**
   * Accept a scene-ray query so existing callers keep working. The query is not stored and not
   * consulted: a HUD hit wins whenever the ray hits the HUD at all.
   */
  function setXrSceneRayTest(test) {
    if (test != null && typeof test !== "function") throw new TypeError("setXrSceneRayTest: expected a function or null");
  }

  /**
   * Always false. World geometry does not take a ray that reaches a panel, in a headset or on
   * the desktop. `hudDistance` is the panel hit; it is not compared with a scene hit.
   */
  function sceneIsNearerAlongRay(_origin, _direction, _hudDistance) {
    return false;
  }

  /**
   * A distance, in meters, from `from` (default: the viewer's head) that is in front of every shown HUD panel.
   * Panels are measured where they are drawn (their hit surfaces); one not drawn yet, from its configured depth.
   * Placing scene content at this distance does not cover the HUD.
   */
  function getXrFocusDistance({ from = null, margin = XR_FOCUS_MARGIN_M, min = XR_FOCUS_MIN_M } = {}) {
    const origin = from ?? getHeadPosition();
    let nearest = Infinity;
    for (const key of hud?.ui?.order ?? []) {
      const win = hud.ui.windows?.[key];
      if (!win || Number(win.y) < HUD_HIDDEN_Y_BELOW) continue;
      const hit = hud.objects?.windows?.[key]?.hit;
      if (origin && hit?.getWorldPosition) {
        const p = hit.getWorldPosition(new hit.position.constructor());
        nearest = Math.min(nearest, Math.hypot(p.x - origin.x, p.y - origin.y, p.z - origin.z));
        continue;
      }
      const vrZ = Number(win.vrZ ?? 0);
      const radius = Number(vrDistance) - (Number.isFinite(vrZ) ? vrZ : 0) - HUD_VR_BASE_Z;
      if (Number.isFinite(radius)) nearest = Math.min(nearest, Math.max(radius, minRadius));
    }
    if (!Number.isFinite(nearest)) nearest = Number(vrDistance);
    return Math.max(min, nearest - margin);
  }

  function setMaterialDepth(material, onTop) {
    if (!material) return;
    const data = material.userData ?? (material.userData = {});
    if (onTop) {
      if (data.haloXrBaseDepthTest === undefined) data.haloXrBaseDepthTest = material.depthTest;
      if (material.depthTest !== false) {
        material.depthTest = false;
        material.needsUpdate = true;
      }
    } else if (data.haloXrBaseDepthTest !== undefined) {
      if (material.depthTest !== data.haloXrBaseDepthTest) {
        material.depthTest = data.haloXrBaseDepthTest;
        material.needsUpdate = true;
      }
      delete data.haloXrBaseDepthTest;
    }
  }

  /**
   * Per frame: while presenting, every HUD material skips the depth test (new windows and rebuilt
   * meshes included), so the world cannot hide the sphere; when presentation ends, each material
   * gets its own setting back.
   */
  function syncHudDepth() {
    const on = presenting();
    if (!on && !depthApplied) return;
    depthApplied = on;
    hud?.root?.traverse?.((object) => {
      const material = object.material;
      if (Array.isArray(material)) for (const m of material) setMaterialDepth(m, on);
      else setMaterialDepth(material, on);
    });
  }

  return { setXrSceneRayTest, sceneIsNearerAlongRay, getXrFocusDistance, syncHudDepth };
}
