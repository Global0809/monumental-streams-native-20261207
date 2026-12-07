import { makePhase3Player } from './archive-engine.js';
window.createPhase3Player = async function (records, backend) {
  const alternate = backend === 'webgl' ? (await import('./webgl.js')).ArchiveGL : undefined;
  const player = makePhase3Player(records, alternate);
  if (alternate) {
    // Use the real tracker with the same camera, cassette matrices, reticle and timing.
    player.drawTracker = delta => {
      const mode = player.isDragging && player.pressDistance >= 6 ? 'drag' : player.hasLink ? 'hover' : 'idle';
      player.tracker.update({
        camera: { position: player.camera, viewProjection: player.viewProjection },
        cursor: mode, delta, getMatrix: player.tower.getWorldMatrix,
        isFocused: Boolean(player.focused), isHovering: Boolean(player.hover),
        pointer: player.isPointerInside && !player.isTouch && !player.isOverInterface
          ? { x: (player.pointerTarget.x + 1) * 0.5 * innerWidth,
              y: (1 - player.pointerTarget.y) * 0.5 * innerHeight } : undefined,
      });
    };
  }
  return player;
};
