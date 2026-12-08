export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: new URL('./stub-three.mjs', import.meta.url).href, shortCircuit: true };
  if (spec.startsWith('three/addons/')) return { url: new URL('./stub-addon.mjs', import.meta.url).href, shortCircuit: true };
  return next(spec, ctx);
}
