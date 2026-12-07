import { worlds } from '../worlds.js';

export const heroBase = '/monumental-overworld-20261207/';
export const heroChannel = 'aicanfeel.monumental.native-hero';
export const heroBridgeVersion = 1;

const previewPaths = [
  '../worlds/threshold/stage/plates/threshold.webp',
  '../worlds/one-thread/monumental/media/splicer-one-thread.webp',
  '../worlds/energy/art-direction/echo-plateau.webp',
  '../worlds/threshold/atlas-art/myweb.webp',
  './jobs-rail.jpg',
];

const phases = worlds.map((world, index) => Object.freeze({
  id: world.id,
  number: world.number,
  title: world.title,
  preview: new URL(previewPaths[index], import.meta.url).href,
}));

// Keys identify slots in the supplied scene. They stay stable so its native
// hit targets, arrow navigation, camera and route transitions can run as authored.
const slots = Object.freeze({
  alekon: phases[4],
  multiversus: phases[4],
  'star-wars-survivor': phases[2],
  'omega-strikers': phases[0],
  palia: phases[1],
  'retail-mage': phases[3],
  'seekers-of-skyveil': phases[2],
  'to-a-t': phases[1],
  towers: phases[0],
  unrooted: phases[3],
});

export function gateForSlug(slug) {
  return Object.hasOwn(slots, slug) ? slots[slug] : undefined;
}
