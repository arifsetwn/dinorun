// Only strip trailing animation data from these self-contained GLB files.
// Raka uses SkaterAnimator. Pteranodon needs its authored Fly cycle.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

for (const name of ['kid-skater', 'pteranodon', 'brachiosaurus', 'stegosaurus', 'triceratops']) {
  const file = join('dist', 'models', name + '.glb');
  const input = readFileSync(file);
  const jsonEnd = 20 + input.readUInt32LE(12);
  const doc = JSON.parse(input.toString('utf8', 20, jsonEnd));
  if (!doc.animations?.length) continue;
  const animationIds = new Set(
    doc.animations.flatMap((a) => a.samplers.flatMap((s) => [s.input, s.output])),
  );
  const flight = name === 'pteranodon' ? doc.animations.find(a => a.name === 'Fly') : null;
  if (name === 'pteranodon' && !flight) throw new Error('Missing Fly clip');
  const first = Math.min(...animationIds);
  const views = doc.bufferViews;
  const firstView = doc.accessors[first].bufferView;
  const end = views[firstView].byteOffset;
  const geometryIds = doc.meshes.flatMap((m) =>
    m.primitives.flatMap((p) => [
      p.indices,
      ...Object.values(p.attributes),
      ...(p.targets ?? []).flatMap((t) => Object.values(t)),
    ]),
  );
  const used = [...geometryIds, ...doc.skins.map((s) => s.inverseBindMatrices)];
  // Fail closed on a different exporter layout. Never truncate shared geometry.
  if (
    doc.buffers.length !== 1 ||
    doc.images ||
    doc.extensionsUsed ||
    !end ||
    end % 4 ||
    used.some((id) => id >= first) ||
    animationIds.size !== doc.accessors.length - first ||
    doc.accessors.slice(0, first).some((a) => a.sparse || a.bufferView >= firstView) ||
    views.slice(0, firstView).some((v) => (v.byteOffset ?? 0) + v.byteLength > end)
  ) {
    throw new Error('Unexpected GLB layout: ' + file);
  }
  const source = input.subarray(jsonEnd + 8);
  const chunks = [source.subarray(0, end)];
  let byteLength = end;
  const accessors = doc.accessors.slice(0, first);
  doc.bufferViews = views.slice(0, firstView);
  if (flight) {
    // Copy just the Fly sampler data, preserving indices shared between tracks.
    const remap = new Map();
    for (const sampler of flight.samplers) {
      for (const key of ['input', 'output']) {
        const id = sampler[key];
        if (!remap.has(id)) {
          const accessor = doc.accessors[id];
          const view = views[accessor.bufferView];
          if (accessor.sparse || view.byteLength % 4) throw new Error('Unexpected Fly data');
          remap.set(id, accessors.length);
          accessors.push({ ...accessor, bufferView: doc.bufferViews.length });
          doc.bufferViews.push({ ...view, byteOffset: byteLength });
          chunks.push(source.subarray(view.byteOffset, view.byteOffset + view.byteLength));
          byteLength += view.byteLength;
        }
        sampler[key] = remap.get(id);
      }
    }
    doc.animations = [flight];
  } else delete doc.animations;
  doc.accessors = accessors;
  doc.buffers[0].byteLength = byteLength;

  const json = Buffer.from(JSON.stringify(doc));
  const header = Buffer.from(input.subarray(0, 20));
  const length = (json.length + 3) & ~3;
  header.writeUInt32LE(28 + length + byteLength, 8);
  header.writeUInt32LE(length, 12);
  const bin = Buffer.from(input.subarray(jsonEnd, jsonEnd + 8));
  bin.writeUInt32LE(byteLength, 0);
  const data = Buffer.concat(chunks);
  if (data.length !== byteLength) throw new Error('Incomplete GLB: ' + file);
  writeFileSync(
    file,
    Buffer.concat([header, json, Buffer.alloc(length - json.length, 32), bin, data]),
  );
}
