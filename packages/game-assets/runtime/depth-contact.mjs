export function createDepthContact(
  THREE,
  { scene, caster, kit, renderer, size = 256, fadeHeight = 0.6, strength = 0.8, groundY = 0 },
) {
  const source = kit.getObjectByName('contact_shadow_a');
  if (!source?.isMesh) throw new Error('kit has no contact_shadow_a');
  const target = new THREE.WebGLRenderTarget(size, size);
  target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedShortType);
  const depthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      depthMap: { value: target.depthTexture },
      texel: { value: 1 / size },
      strength: { value: strength },
    },
    vertexShader: `varying vec2 shadowUv;
      void main() {
        shadowUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec2 shadowUv;
      uniform sampler2D depthMap;
      uniform float texel;
      uniform float strength;
      float sampleShadow(vec2 uv) {
        return 1.0 - texture2D(depthMap, uv).x;
      }
      void main() {
        float sum = 0.0;
        for (int x = -2; x <= 2; x++) {
          for (int y = -2; y <= 2; y++) {
            sum += sampleShadow(shadowUv + vec2(float(x), float(y)) * texel * 2.0);
          }
        }
        gl_FragColor = vec4(0.0, 0.0, 0.0, strength * sum / 25.0);
      }`,
  });
  const shadow = new THREE.Mesh(source.geometry.clone(), material);
  shadow.renderOrder = 1;
  const camera = new THREE.OrthographicCamera();
  camera.up.set(0, 0, 1);
  const bounds = new THREE.Box3();
  const center = new THREE.Vector3();
  const extent = new THREE.Vector3();
  return {
    shadow,
    camera,
    update() {
      caster.updateWorldMatrix(true, true);
      bounds.setFromObject(caster);
      if (bounds.isEmpty()) return;
      bounds.getCenter(center);
      bounds.getSize(extent);
      const width = Math.max(extent.x, extent.z, 0.1) * 1.4;
      shadow.position.set(center.x, groundY + 0.012, center.z);
      shadow.scale.set(width, 1, width);
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = width / 2;
      camera.bottom = -width / 2;
      camera.near = 0;
      camera.far = fadeHeight;
      camera.position.set(center.x, groundY, center.z);
      camera.lookAt(center.x, groundY + 1, center.z);
      camera.updateProjectionMatrix();
      const previousTarget = renderer.getRenderTarget();
      const previousMaterial = scene.overrideMaterial;
      const previousFace = renderer.getActiveCubeFace();
      const previousLevel = renderer.getActiveMipmapLevel();
      const hidden = [];
      scene.traverse((object) => {
        if (!object.isMesh) return;
        let ancestor = object;
        while (ancestor && ancestor !== caster) ancestor = ancestor.parent;
        if (!ancestor) hidden.push([object, object.visible]);
      });
      try {
        for (const [object] of hidden) object.visible = false;
        scene.overrideMaterial = depthMaterial;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(previousTarget, previousFace, previousLevel);
        scene.overrideMaterial = previousMaterial;
        for (const [object, visible] of hidden) object.visible = visible;
      }
    },
    dispose() {
      shadow.removeFromParent();
      shadow.geometry.dispose();
      material.dispose();
      depthMaterial.dispose();
      target.dispose();
    },
  };
}
