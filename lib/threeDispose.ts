import * as THREE from "three";

function disposeMaterial(material: THREE.Material) {
  const rec = material as unknown as Record<string, unknown>;
  for (const val of Object.values(rec)) {
    if (val instanceof THREE.Texture) {
      val.dispose();
    }
  }
  material.dispose();
}

/**
 * Recursively disposes geometries, materials, and attached textures under a Three.js Object3D.
 */
export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(mesh.material);
      }
    }
  });
}

/**
 * Frees Three.js GPU geometries, materials, textures, and environment maps
 * on component unmount to prevent WebGL context eviction across route transitions.
 */
export function disposeSceneResources(scene: THREE.Scene) {
  disposeObject3D(scene);

  if (scene.environment) {
    scene.environment.dispose();
    scene.environment = null;
  }
  if (scene.background instanceof THREE.Texture) {
    scene.background.dispose();
    scene.background = null;
  }
  scene.clear();
}
