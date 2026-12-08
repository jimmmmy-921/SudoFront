import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';

type Point3 = [number, number, number];

export function addPart(
  group: Group,
  geometry: BufferGeometry,
  color: string,
  position: Point3,
  rotation: Point3 = [0, 0, 0],
  metalness = 0.18,
): Mesh {
  const material = new MeshStandardMaterial({
    color,
    metalness,
    roughness: 0.66,
  });
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function addBase(group: Group, color: string): void {
  addPart(
    group,
    new CylinderGeometry(0.35, 0.38, 0.09, 20),
    '#333c3b',
    [0, 0.09, 0],
    [0, 0, 0],
    0.55,
  );
  addPart(
    group,
    new TorusGeometry(0.34, 0.018, 6, 24),
    color,
    [0, 0.14, 0],
    [Math.PI / 2, 0, 0],
    0.42,
  );
}

export function disposeMaterial(material: Material | Material[]): void {
  for (const item of Array.isArray(material) ? material : [material]) {
    item.dispose();
  }
}
