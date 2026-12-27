import * as THREE from 'three';
import { LANE_WIDTH } from './engine';

// Paint the lane markers into one repeating tile instead of drawing 38 separate meshes.
export function terrainTile(road: boolean, width: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const light = ctx.createLinearGradient(0, 0, 512, 0);
  light.addColorStop(0, road ? '#bb7539' : '#53a352');
  light.addColorStop(0.16, road ? '#f3bb74' : '#79bb4f');
  light.addColorStop(0.5, road ? '#ffcf8a' : '#63b55d');
  light.addColorStop(0.84, road ? '#f3bb74' : '#84bf52');
  light.addColorStop(1, road ? '#bb7539' : '#53a352');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = Math.random() ** 3 * (road ? 7 : 12) + 1;
    ctx.fillStyle = i % 2 ? '#fff19850' : road ? '#a4532330' : '#14633f45';
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 0.38, road ? 0 : Math.sin(i), 0, Math.PI * 2);
    ctx.fill();
  }
  if (road) {
    ctx.fillStyle = '#fff3bcce';
    for (const side of [-1, 1]) {
      const x = 256 + (side * 256 * LANE_WIDTH) / width;
      ctx.fillRect(x - 4, 64, 8, 98);
      ctx.fillRect(x - 4, 320, 8, 98);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(road ? 1 : width / 13, 240 / 13);
  return map;
}
