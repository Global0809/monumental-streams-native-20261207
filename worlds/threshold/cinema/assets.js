// Resolve authored material paths inside this phase, including when embedded under a parent folder.
window.monumentalSceneAsset = function sceneAsset(value) {
  if (/^(?:blob:|data:)/.test(value)) return value;
  const path = value.replace(/^\.?\//, '');
  if (path.startsWith('models/') || (path.startsWith('datas/') && !path.endsWith('liquideParticle.v2.json'))) {
    return new URL('../stage/' + path, document.baseURI).href;
  }
  return new URL('./media/' + path, document.baseURI).href;
};
