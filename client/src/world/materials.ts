import * as THREE from 'three';

/**
 * Palette rétro-futuriste à vapeur : laiton, cuivre, fonte, vert-de-gris, ambre.
 * `flatShading` donne l'aspect facetté (« low poly ») qui définit le style du monde.
 */
export const palette = {
  brass: 0xc9973f,
  copper: 0xb3653a,
  iron: 0x2e2b2f,
  darkIron: 0x1c1a1d,
  wood: 0x5b3a24,
  stone: 0x6d6158,
  verdigris: 0x4f9a87,
  amber: 0xffb347,
  cyan: 0x6fe6ff,
  fog: 0x7a4f38,
} as const;

const standard = (color: number, metalness: number, roughness: number) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true });

export const materials = {
  brass: standard(palette.brass, 0.85, 0.35),
  copper: standard(palette.copper, 0.8, 0.4),
  iron: standard(palette.iron, 0.6, 0.55),
  darkIron: standard(palette.darkIron, 0.5, 0.7),
  wood: standard(palette.wood, 0.0, 0.8),
  stone: standard(palette.stone, 0.0, 0.95),
  verdigris: standard(palette.verdigris, 0.5, 0.6),
  amberGlow: new THREE.MeshStandardMaterial({
    color: 0xffe2a8,
    emissive: palette.amber,
    emissiveIntensity: 2.2,
  }),
  cyanGlow: new THREE.MeshStandardMaterial({
    color: 0xc8f6ff,
    emissive: palette.cyan,
    emissiveIntensity: 2.5,
  }),
};

/** Active l'ombre portée et reçue sur tous les maillages d'un objet. */
export function enableShadows(object: THREE.Object3D, cast = true, receive = true): void {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}
