(function () {
  'use strict';

  window.Models = window.Models || {};

  const defaults = {
    teamColor: { type: 'color', value: '#485954', label: '阵营主色' }
  };
  window.Models.assassinParams = defaults;

  const template = `
    const THREE = window.THREE;
    const teamColor = {{teamColor}};
    const model = new THREE.Group();
    model.name = 'assassin-model';

    function addPart(parent, geometry, color, position, rotation = [0, 0, 0], metalness = 0.18) {
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.66 })
      );
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function addProfile(parent, points, depth, color, position, rotation = [0, 0, 0], metalness = 0.18) {
      const shape = new THREE.Shape();
      shape.moveTo(...points[0]);
      for (const point of points.slice(1)) {
        shape.lineTo(...point);
      }
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      geometry.translate(0, 0, -depth / 2);
      return addPart(parent, geometry, color, position, rotation, metalness);
    }

    function addEmptyGroup(parent, name) {
      const child = new THREE.Group();
      child.name = name;
      parent.add(child);
      return child;
    }

    for (const side of [-1, 1]) {
      const leg = addEmptyGroup(model, side < 0 ? 'left-leg' : 'right-leg');
      const knee = addEmptyGroup(leg, side < 0 ? 'left-knee' : 'right-knee');
      const foot = addEmptyGroup(knee, side < 0 ? 'left-foot' : 'right-foot');
      addProfile(leg, [[-0.065, 0.23], [-0.075, 0.42], [0.075, 0.42], [0.065, 0.23]], 0.15, '#353e3c', [side * 0.12, 0, 0]);
      addProfile(knee, [[-0.055, 0.12], [-0.065, 0.25], [0.065, 0.25], [0.055, 0.12]], 0.14, '#353e3c', [side * 0.12, 0, 0]);
      addProfile(foot, [[-0.075, 0.09], [-0.07, 0.16], [0.07, 0.16], [0.075, 0.09]], 0.23, '#353e3c', [side * 0.12, 0, 0.06]);
    }

    const torso = addEmptyGroup(model, 'torso');
    torso.position.y = 0.08;
    const arms = {};
    for (const side of [-1, 1]) {
      const name = side < 0 ? 'left' : 'right';
      const shoulder = addEmptyGroup(torso, name + '-arm');
      const elbow = addEmptyGroup(shoulder, name + '-elbow');
      const hand = addEmptyGroup(elbow, name + '-hand');
      addPart(shoulder, new THREE.CylinderGeometry(0.075, 0.065, 0.14, 5), teamColor, [side * 0.245, 0.53, 0], [0, 0, side * 0.4]);
      addPart(elbow, new THREE.CylinderGeometry(0.065, 0.055, 0.14, 5), teamColor, [side * 0.295, 0.41, 0], [0, 0, side * 0.4]);
      addPart(hand, new THREE.IcosahedronGeometry(0.065, 0), teamColor, [side * 0.32, 0.35, 0.02]);
      arms[name] = { shoulder, hand };
    }

    addProfile(torso, [[-0.22, 0.3], [-0.19, 0.57], [-0.1, 0.65], [0.1, 0.65], [0.19, 0.57], [0.22, 0.3], [0, 0.37]], 0.25, teamColor, [0, 0, 0]);
    addProfile(torso, [[-0.18, 0.5], [0.13, 0.35], [0.18, 0.41], [-0.13, 0.56]], 0.035, '#728b81', [0, 0, 0.14]);
    for (const side of [-1, 1]) {
      addPart(arms[side < 0 ? 'left' : 'right'].shoulder, new THREE.IcosahedronGeometry(0.115, 0), teamColor, [side * 0.195, 0.57, 0]).scale.set(1, 0.9, 1);
    }

    const head = addEmptyGroup(torso, 'head');
    addPart(head, new THREE.IcosahedronGeometry(0.21, 0), teamColor, [0, 0.79, 0]).scale.set(1, 1.05, 0.95);
    addPart(head, new THREE.ConeGeometry(0.2, 0.28, 5), teamColor, [0, 0.94, -0.025], [0, 0.3, 0]);
    addProfile(head, [[-0.11, 0.78], [-0.08, 0.86], [0, 0.89], [0.08, 0.86], [0.11, 0.78], [0, 0.73]], 0.025, '#c7b99d', [0, 0, 0.17]);
    for (const side of [-1, 1]) {
      const hand = arms[side < 0 ? 'left' : 'right'].hand;
      addProfile(hand, [[-0.045, 0.33], [-0.055, 0.48], [0, 0.68], [0.055, 0.48], [0.045, 0.33]], 0.045, '#a7b3a5', [side * 0.32, 0, 0.04], [0, 0, -side * 0.18], 0.65);
      addPart(hand, new THREE.CylinderGeometry(0.025, 0.035, 0.13, 5), '#728b81', [side * 0.37, 0.27, 0.04], [0, 0, -side * 0.18]);
    }
    return model;
  `;
  window.Models.assassinTemplate = template;

  const build = new Function('p', template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const property = JSON.stringify(key);
    return `(p[${property}]?.value ?? p[${property}] ?? ${JSON.stringify(defaults[key].value)})`;
  }));
  window.Models.createAssassin = function (params = {}) {
    return build(params || {});
  };
})();
