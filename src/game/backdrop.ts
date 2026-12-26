import * as THREE from 'three';

/**
 * Loads the Nano Banana 2D Prehistoric Valley Panorama (`/art/valley-panorama.jpg`)
 * onto a lightweight 1-draw-call curved horizon cylinder.
 * In Lite mode (low-RAM TVs), downscales the texture to max 1024px wide to cut
 * GPU texture memory by ~4x while keeping the horizon crisp.
 */
export function createValleyPanoramaBackdrop(lite = false): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(
    158,
    158,
    118,
    lite ? 20 : 36,
    1,
    true,
    Math.PI * 0.56,
    Math.PI * 0.88,
  );

  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.BackSide,
    transparent: true,
    fog: false,
    depthWrite: false,
  });

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const maxW = lite ? 1024 : 2048;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);

    // Gently fade the top 14% into transparency so the dynamic 3D sky blends cleanly
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 0, h);
    mask.addColorStop(0.0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.14, 'rgba(0,0,0,1)');
    mask.addColorStop(1.0, 'rgba(0,0,0,1)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = !lite;
    tex.minFilter = lite ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    mat.map = tex;
    mat.needsUpdate = true;
  };
  img.src = '/art/valley-panorama.jpg';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 44, -8);
  return mesh;
}
