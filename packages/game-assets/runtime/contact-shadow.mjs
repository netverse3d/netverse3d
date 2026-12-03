export function createContactShadowMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { opacity: { value: 0.6 } },
    vertexShader: `varying vec2 shadowUv;
      void main() {
        shadowUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec2 shadowUv;
      uniform float opacity;
      void main() {
        float distanceFromCenter = length((shadowUv - 0.5) * 2.0);
        float alpha = (1.0 - smoothstep(0.15, 1.0, distanceFromCenter)) * opacity;
        gl_FragColor = vec4(0.0, 0.0, 0.0, alpha);
      }`,
  });
}

export function createContactShadow(THREE, kit, { width = 1, depth = 1 } = {}) {
  const source = kit.getObjectByName('contact_shadow_a');
  if (!source?.isMesh) throw new Error('kit has no contact_shadow_a');
  const shadow = new THREE.Mesh(source.geometry.clone(), createContactShadowMaterial(THREE));
  shadow.scale.set(width, 1, depth);
  shadow.position.y = 0.012;
  shadow.renderOrder = 1;
  return shadow;
}
