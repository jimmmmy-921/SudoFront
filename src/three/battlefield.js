(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { AmbientLight, AnimationMixer, BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, IcosahedronGeometry, LoopOnce, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Raycaster, RingGeometry, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } = globalThis.THREE;
const { BOARD_SIZE, BOX_SIZE, calculateCounterBonuses, checkPlacement, createDefeatClip, createSeededTerrainNoise, createUnitModel, disposeModel } = SudoFront;

const BOARD_COLOR = '#e9ebec';
const CELL_SIZE = 5;
const TILE_SIZE = 0.94 * CELL_SIZE;
const TERRAIN_STEP = 1;
const TERRAIN_SIZE = 48 * CELL_SIZE;
const FLAT_TERRAIN_HALF_SIZE = BOARD_SIZE * CELL_SIZE / 2;
const terrainNoise = createSeededTerrainNoise(1);
const MIN_PITCH = 15 * Math.PI / 180;
const MAX_PITCH = 75 * Math.PI / 180;
const PITCH_PER_PIXEL = Math.PI / 1800;

function terrainHeight(x, z) {
    const edgeDistance = Math.max(Math.abs(x), Math.abs(z));
    const distance = Math.max(0, edgeDistance - FLAT_TERRAIN_HALF_SIZE);
    const t = Math.min(1, distance / (TERRAIN_SIZE / 2 - FLAT_TERRAIN_HALF_SIZE));
    const baseHeight = 20 * t * t * (3 - 2 * t);
    const transition = Math.min(1, distance / (2 * CELL_SIZE));
    const amplitude = 0.2 + 0.8 * transition * transition * (3 - 2 * transition);
    return baseHeight + amplitude * terrainNoise(x / CELL_SIZE, z / CELL_SIZE);
}

function terrainSurfaceHeight(x, z) {
    const x0 = Math.floor(x / TERRAIN_STEP) * TERRAIN_STEP;
    const z0 = Math.floor(z / TERRAIN_STEP) * TERRAIN_STEP;
    const dx = (x - x0) / TERRAIN_STEP;
    const dz = (z - z0) / TERRAIN_STEP;
    const a = terrainHeight(x0, z0);
    const b = terrainHeight(x0, z0 + TERRAIN_STEP);
    const d = terrainHeight(x0 + TERRAIN_STEP, z0);
    if (dx + dz <= 1)
        return a + dx * (d - a) + dz * (b - a);
    const c = terrainHeight(x0 + TERRAIN_STEP, z0 + TERRAIN_STEP);
    return c + (1 - dx) * (b - c) + (1 - dz) * (d - c);
}

function conformToTerrain(geometry, x, z, offset) {
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
        positions.setY(i, terrainSurfaceHeight(x + positions.getX(i), z + positions.getZ(i)) + offset);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
}

function createLandscape() {
    const landscape = new Group();
    const groundMaterial = new MeshStandardMaterial({ color: '#aeb8a1', roughness: 1, flatShading: true });
    const ground = new Mesh(new PlaneGeometry(2000 * CELL_SIZE, 2000 * CELL_SIZE), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1 - 0.01 * CELL_SIZE;
    ground.receiveShadow = true;
    landscape.add(ground);

    const terrainSegments = TERRAIN_SIZE / TERRAIN_STEP;
    const terrainGeometry = new PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, terrainSegments, terrainSegments);
    terrainGeometry.rotateX(-Math.PI / 2);
    const positions = terrainGeometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
        positions.setY(i, terrainHeight(positions.getX(i), positions.getZ(i)));
    }
    positions.needsUpdate = true;
    terrainGeometry.computeVertexNormals();
    const terrain = new Mesh(terrainGeometry, new MeshStandardMaterial({ color: '#aeb8a1', roughness: 1, flatShading: true }));
    terrain.receiveShadow = true;
    landscape.add(terrain);

    const trees = [
        [-4.4, -3.2, 0.95], [-5.8, -1.2, 1.15], [-3.8, 4.6, 1.05],
        [-5.4, 5.2, 1.25], [-1.1, -5.8, 1.15], [2, -5.1, 0.95],
        [4.3, -4, 1.15], [5.9, -2.6, 1.25], [5.2, 2.1, 1.05],
        [4.3, 4.5, 1.15], [1.1, 5.8, 1.2], [-2, 5.2, 0.9],
    ];
    for (const [x, z, height] of trees) {
        const tree = new Group();
        tree.position.set(x * CELL_SIZE, terrainSurfaceHeight(x * CELL_SIZE, z * CELL_SIZE), z * CELL_SIZE);
        tree.scale.setScalar(CELL_SIZE);
        const trunk = new Mesh(new CylinderGeometry(0.06, 0.09, height * 0.42, 5), new MeshStandardMaterial({ color: '#756553', roughness: 1 }));
        trunk.position.y = height * 0.21;
        const crown = new Mesh(new ConeGeometry(height * 0.28, height * 0.72, 6), new MeshStandardMaterial({ color: '#687e68', roughness: 1, flatShading: true }));
        crown.position.y = height * 0.64;
        trunk.castShadow = true;
        crown.castShadow = true;
        tree.add(trunk, crown);
        landscape.add(tree);
    }

    const rocks = [
        [-3.2, -2.8, 0.33], [-3.8, 2.4, 0.27], [-2.4, 3.7, 0.38],
        [2.9, 3.3, 0.31], [3.6, -2.3, 0.37], [2.6, -3.7, 0.25],
        [-4.6, -4.4, 0.42], [5.1, 3.9, 0.35],
    ];
    for (const [x, z, size] of rocks) {
        const rock = new Mesh(new IcosahedronGeometry(size, 0), new MeshStandardMaterial({ color: '#899087', roughness: 1, flatShading: true }));
        rock.position.set(x * CELL_SIZE, terrainSurfaceHeight(x * CELL_SIZE, z * CELL_SIZE) + size * 0.22 * CELL_SIZE, z * CELL_SIZE);
        rock.scale.set(1.25 * CELL_SIZE, 0.65 * CELL_SIZE, CELL_SIZE);
        rock.castShadow = true;
        rock.receiveShadow = true;
        landscape.add(rock);
    }

    const mountains = [
        [-16, -12, 4.4, 3.5], [-8, -16, 5.2, 4.2], [1, -17, 4.1, 3.2],
        [10, -15, 5.5, 4], [17, -8, 4.6, 3.4], [17, 2, 5.1, 3.8],
        [14, 12, 5.4, 4.3], [5, 17, 4.7, 3.6], [-5, 17, 5.3, 4],
        [-14, 13, 4.8, 3.7], [-18, 3, 4.9, 3.8],
    ];
    for (const [x, z, radius, height] of mountains) {
        const mountain = new Mesh(new ConeGeometry(radius, height, 5), new MeshStandardMaterial({ color: '#99a59b', roughness: 1, flatShading: true }));
        mountain.position.set(x * CELL_SIZE, terrainSurfaceHeight(x * CELL_SIZE, z * CELL_SIZE) + height * 0.4 * CELL_SIZE, z * CELL_SIZE);
        mountain.scale.setScalar(CELL_SIZE);
        mountain.rotation.y = 0.3;
        landscape.add(mountain);
    }
    return { landscape, terrain };
}

function createBattlefield(container, onCellActivate, onCellHover, portraitCanvas) {
    const scene = new Scene();
    scene.background = new Color(BOARD_COLOR);
    const camera = new PerspectiveCamera(35, 1, 0.1, 2000);
    const targetHeight = 0.35 * CELL_SIZE;
    const cameraDistance = 11 * CELL_SIZE;
    let azimuth = Math.atan2(5.2, 6.2);
    let pitch = Math.PI / 4;
    camera.up.set(0, 0, 1);
    function updateCamera() {
        const horizontalDistance = cameraDistance * Math.cos(pitch);
        camera.position.set(
            horizontalDistance * Math.sin(azimuth),
            -horizontalDistance * Math.cos(azimuth),
            targetHeight + cameraDistance * Math.sin(pitch)
        );
        camera.lookAt(0, 0, targetHeight);
    }
    updateCamera();
    const renderer = new WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.domElement.className = 'battlefield-canvas';
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('role', 'application');
    renderer.domElement.setAttribute('aria-label', '4 乘 4 战斗场地。水平拖动旋转视角，滚动鼠标滚轮调整俯仰角（15 到 75 度），点击格子放置单位；也可使用方向键移动格子，按回车放置。');
    renderer.domElement.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Enter');
    container.replaceChildren(renderer.domElement);
    const statBadgeLayer = document.createElement('div');
    statBadgeLayer.className = 'unit-stat-layer';
    container.append(statBadgeLayer);
    scene.add(new AmbientLight('#ffffff', 1.1));
    const sun = new DirectionalLight('#ffffff', 2);
    sun.position.set(-4 * CELL_SIZE, -5 * CELL_SIZE, 8 * CELL_SIZE);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -5 * CELL_SIZE;
    sun.shadow.camera.right = 5 * CELL_SIZE;
    sun.shadow.camera.top = 5 * CELL_SIZE;
    sun.shadow.camera.bottom = -5 * CELL_SIZE;
    scene.add(sun);
    const boardRoot = new Group();
    const unitLayer = new Group();
    const indicatorLayer = new Group();
    const world = new Group();
    world.rotation.x = Math.PI / 2;
    world.add(boardRoot, unitLayer, indicatorLayer);
    scene.add(world);
    const { landscape, terrain } = createLandscape();
    boardRoot.add(landscape);
    const highlights = [];
    const indicators = [];
    for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) {
            const x = (col - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
            const z = (row - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
            const highlightGeometry = new PlaneGeometry(TILE_SIZE, TILE_SIZE, 32, 32);
            conformToTerrain(highlightGeometry, x, z, 0.004 * CELL_SIZE);
            const highlight = new Mesh(highlightGeometry, new MeshBasicMaterial({
                color: '#286a9c',
                transparent: true,
                opacity: 0,
                depthWrite: false,
            }));
            highlight.position.set(x, 0, z);
            highlight.visible = false;
            highlight.userData.position = { row, col };
            highlights.push(highlight);
            indicatorLayer.add(highlight);
            const indicatorGeometry = new RingGeometry(0, 0.19 * CELL_SIZE, 20, 5);
            conformToTerrain(indicatorGeometry, x, z, 0.008 * CELL_SIZE);
            const indicator = new Mesh(indicatorGeometry, new MeshBasicMaterial({
                color: '#71808a',
                transparent: true,
                opacity: 0.72,
                depthWrite: false,
            }));
            indicator.position.set(x, 0, z);
            indicator.visible = false;
            indicators.push(indicator);
            indicatorLayer.add(indicator);
        }
    }
    const invalidMarker = new Group();
    for (const angle of [-Math.PI / 4, Math.PI / 4]) {
        const bar = new Mesh(
            new BoxGeometry(0.44 * CELL_SIZE, 0.015 * CELL_SIZE, 0.055 * CELL_SIZE, 16, 1, 2),
            new MeshBasicMaterial({ color: '#a64242' })
        );
        bar.rotation.y = angle;
        bar.updateMatrix();
        bar.userData.basePositions = bar.geometry.attributes.position.array.slice();
        invalidMarker.add(bar);
    }
    invalidMarker.visible = false;
    indicatorLayer.add(invalidMarker);
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const portraitScene = new Scene();
    portraitScene.add(new AmbientLight('#ffffff', 1.5));
    const portraitLight = new DirectionalLight('#ffffff', 2);
    portraitLight.position.set(-3, 5, 4);
    portraitScene.add(portraitLight);
    const portraitCamera = new PerspectiveCamera(35, 1, 0.1, 100);
    portraitCamera.position.set(2.7, 2.3, 4);
    portraitCamera.lookAt(0, 0.58, 0);
    let portraitRenderer = null;
    let portraitModel = null;
    let morale = 1;
    let board = Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => null));
    let selection = 'warrior';
    let focusedCell = { row: 0, col: 0 };
    let hoveredCell = null;
    let selectedCell = null;
    let winningCells = new Set();
    const unitStatBadges = [];
    function refreshTiles() {
        highlights.forEach((highlight, index) => {
            const { row, col } = highlight.userData.position;
            const unit = board[row][col];
            const result = checkPlacement(board, selection, { row, col });
            const isHovered = hoveredCell && (
                hoveredCell.row === row ||
                hoveredCell.col === col ||
                Math.floor(hoveredCell.row / BOX_SIZE) === Math.floor(row / BOX_SIZE) &&
                Math.floor(hoveredCell.col / BOX_SIZE) === Math.floor(col / BOX_SIZE)
            );
            const isSelected = selectedCell && selectedCell.row === row && selectedCell.col === col;
            const isFocused = focusedCell.row === row && focusedCell.col === col &&
                document.activeElement === renderer.domElement;
            const isWinning = winningCells.has(`${row}:${col}`);
            highlight.visible = Boolean(isWinning || isHovered || isSelected || isFocused);
            highlight.material.color.set(isWinning ? '#e5b72f' : '#286a9c');
            highlight.material.opacity = isWinning ? 0.6 : (isSelected ? 0.4 : (isHovered ? 0.3 : 0.24));
            indicators[index].visible = !unit && result.valid;
        });
        positionUnitStatBadges();
        renderer.render(scene, camera);
    }
    function clearLayer(layer) {
        for (const child of [...layer.children]) {
            disposeModel(child);
            layer.remove(child);
        }
    }
    function updateBoard(nextBoard) {
        board = nextBoard;
        winningCells.clear();
        invalidMarker.visible = false;
        clearLayer(unitLayer);
        clearUnitStatBadges();
        board.forEach((line, row) => {
            line.forEach((unit, col) => {
                if (unit)
                    addUnit(unit, { row, col });
            });
        });
        refreshUnitStatBadges();
        refreshTiles();
    }
    function addUnit(unit, position) {
        const model = createUnitModel(unit.profession);
        colorModel(model, unit.faction);
        const scale = (unit.profession === 'hero' && unit.faction === 'player' ? 0.525 : 0.5) * CELL_SIZE;
        const x = (position.col - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
        const z = (position.row - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
        model.position.set(x, 0, z);
        model.scale.setScalar(scale);
        if (unit.faction === 'enemy')
            model.rotation.y = Math.PI;
        model.updateMatrixWorld(true);
        const vertex = new Vector3();
        let groundOffset = -Infinity;
        model.traverse((object) => {
            if (!object.isMesh)
                return;
            const positions = object.geometry.getAttribute('position');
            for (let i = 0; i < positions.count; i++) {
                vertex.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
                groundOffset = Math.max(groundOffset, terrainSurfaceHeight(vertex.x, vertex.z) - vertex.y);
            }
        });
        if (!Number.isFinite(groundOffset))
            throw new Error(`Unit ${unit.id ?? ''} has no model vertices.`);
        model.position.y = groundOffset;
        model.userData.position = position;
        unitLayer.add(model);
        addUnitStatBadge(unit, model);
    }
    function addUnitStatBadge(unit, model) {
        const value = unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power;
        if (!Number.isFinite(value))
            throw new Error(`Unit ${unit.id ?? ''} has no valid ${unit.faction === 'enemy' ? 'threat' : 'power'} value.`);
        const badge = document.createElement('span');
        badge.className = `unit-stat-badge ${unit.faction === 'enemy' ? 'unit-stat-badge-enemy' : 'unit-stat-badge-player'}`;
        badge.textContent = String(value);
        const display = document.createElement('span');
        display.className = 'unit-stat-display';
        const multiply = document.createElement('span');
        multiply.className = 'unit-stat-multiply';
        multiply.textContent = '×';
        const moraleBadge = document.createElement('span');
        moraleBadge.className = 'unit-morale';
        display.append(badge, multiply, moraleBadge);
        statBadgeLayer.append(display);
        unitStatBadges.push({ display, badge, multiply, moraleBadge, model, unit });
    }
    function positionUnitStatBadges() {
        camera.updateMatrixWorld(true);
        scene.updateMatrixWorld(true);
        const cameraRight = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const rect = renderer.domElement.getBoundingClientRect();
        unitStatBadges.forEach(({ display, model, unit }) => {
            model.updateWorldMatrix(true, false);
            const anchor = model.localToWorld(new Vector3(0, 1.1, 0));
            anchor.addScaledVector(cameraRight, 0.2 * CELL_SIZE).project(camera);
            const visible = anchor.z >= -1 && anchor.z <= 1 &&
                anchor.x >= -1 && anchor.x <= 1 &&
                anchor.y >= -1 && anchor.y <= 1;
            display.hidden = !visible;
            if (!visible)
                return;
            display.style.left = `${(anchor.x + 1) * rect.width / 2}px`;
            display.style.top = `${(1 - anchor.y) * rect.height / 2}px`;
        });
    }
    function clearUnitStatBadges() {
        unitStatBadges.forEach(({ display }) => display.remove());
        unitStatBadges.length = 0;
    }
    function refreshUnitStatBadges() {
        const counterBonuses = calculateCounterBonuses(board);
        unitStatBadges.forEach(({ badge, multiply, moraleBadge, unit, model }) => {
            const value = unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power;
            if (!Number.isFinite(value))
                throw new Error(`Unit ${unit.id ?? ''} has no valid ${unit.faction === 'enemy' ? 'threat' : 'power'} value.`);
            const { row, col } = model.userData.position;
            const counterBonus = unit.faction === 'player' ? counterBonuses[row][col] : 0;
            badge.textContent = `${value}${counterBonus ? `+${counterBonus}` : ''}`;
            moraleBadge.hidden = unit.faction !== 'player' || morale === 1;
            moraleBadge.textContent = String(morale);
            multiply.hidden = moraleBadge.hidden;
        });
        positionUnitStatBadges();
    }
    function setMorale(value) {
        if (!Number.isFinite(value) || value < 1)
            throw new Error('Morale must be a finite value of at least 1.');
        morale = value;
        refreshUnitStatBadges();
    }
    function animateFrames(duration, update) {
        return new Promise((resolve, reject) => {
            let start = null;
            let previous = null;
            function frame(time) {
                if (start === null) {
                    start = time;
                    previous = time;
                }
                const elapsed = Math.min((time - start) / 1000, duration);
                const delta = Math.min((time - previous) / 1000, duration);
                previous = time;
                try {
                    update(delta);
                    positionUnitStatBadges();
                    renderer.render(scene, camera);
                }
                catch (error) {
                    reject(error);
                    return;
                }
                if (elapsed < duration)
                    requestAnimationFrame(frame);
                else
                    resolve();
            }
            requestAnimationFrame(frame);
        });
    }
    async function animateSettlement(rounds) {
        const displayedBoard = board.map((row) => row.slice());
        const clip = createDefeatClip();
        for (const round of rounds) {
            winningCells = new Set(round.regions.flat().map(({ row, col }) => `${row}:${col}`));
            refreshTiles();
            await animateFrames(0.5, () => {});
            winningCells.clear();
            refreshTiles();
            const defeated = new Set(round.defeated.map(({ row, col }) => `${row}:${col}`));
            const models = unitLayer.children.filter((model) => {
                const { row, col } = model.userData.position;
                return defeated.has(`${row}:${col}`);
            });
            if (models.length !== defeated.size)
                throw new Error('Settlement animation could not find every defeated unit.');
            const mixers = models.map((model) => {
                const mixer = new AnimationMixer(model);
                const action = mixer.clipAction(createDefeatClip(model));
                action.setLoop(LoopOnce, 1);
                action.clampWhenFinished = true;
                action.play();
                return mixer;
            });
            await animateFrames(clip.duration, (delta) => mixers.forEach((mixer) => mixer.update(delta)));
            mixers.forEach((mixer, index) => {
                mixer.stopAllAction();
                mixer.uncacheRoot(models[index]);
            });
            round.defeated.forEach(({ row, col }) => {
                displayedBoard[row][col] = null;
            });
            updateBoard(displayedBoard);
            setMorale(round.morale);
        }
    }
    function colorModel(model, faction) {
        model.traverse((object) => {
            if (!(object instanceof Mesh))
                return;
            for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
                material.color.set(faction === 'enemy' ? '#802d35' : '#2469a6');
                material.metalness = 0;
                material.roughness = 0.85;
            }
        });
    }
    function renderPortrait(profession, faction) {
        if (!portraitRenderer)
            portraitRenderer = new WebGLRenderer({ canvas: portraitCanvas, antialias: true, alpha: true });
        const { width, height } = portraitCanvas.getBoundingClientRect();
        if (!width || !height)
            return;
        portraitRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        portraitRenderer.setSize(width, height, false);
        if (portraitModel) {
            disposeModel(portraitModel);
            portraitScene.remove(portraitModel);
        }
        portraitModel = createUnitModel(profession);
        colorModel(portraitModel, faction);
        portraitModel.rotation.y = faction === 'enemy' ? Math.PI : 0;
        portraitScene.add(portraitModel);
        portraitRenderer.render(portraitScene, portraitCamera);
    }
    function cellFromPointer(event) {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0 ||
            event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom)
            return null;
        pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const intersection = raycaster.intersectObject(terrain, false)[0];
        if (!intersection)
            return null;
        const hit = intersection.point;
        world.worldToLocal(hit);
        const col = Math.floor(hit.x / CELL_SIZE + BOARD_SIZE / 2);
        const row = Math.floor(hit.z / CELL_SIZE + BOARD_SIZE / 2);
        if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE ||
            Math.abs(hit.x - (col - (BOARD_SIZE - 1) / 2) * CELL_SIZE) > TILE_SIZE / 2 ||
            Math.abs(hit.z - (row - (BOARD_SIZE - 1) / 2) * CELL_SIZE) > TILE_SIZE / 2)
            return null;
        return { row, col };
    }
    let activePointer = null;

    function handlePointerMove(event) {
        if (activePointer) {
            if (event.pointerId !== activePointer.id)
                return;
            const distance = Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY);
            if (distance > 5)
                activePointer.dragged = true;
            if (activePointer.dragged) {
                hoveredCell = null;
                azimuth -= (event.clientX - activePointer.lastX) * 0.008;
                updateCamera();
                invalidMarker.visible = false;
                onCellHover(null, event);
                refreshTiles();
            }
            activePointer.lastX = event.clientX;
            return;
        }
        const position = cellFromPointer(event);
        if (!position) {
            if (hoveredCell) {
                hoveredCell = null;
                onCellHover(null, event);
                refreshTiles();
            }
            return;
        }
        if (position.row !== focusedCell.row || position.col !== focusedCell.col)
            invalidMarker.visible = false;
        hoveredCell = position;
        focusedCell = position;
        onCellHover(position, event);
        refreshTiles();
    }
    function handlePointerDown(event) {
        if (event.button !== 0 || activePointer)
            return;
        activePointer = {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            dragged: false,
        };
        renderer.domElement.setPointerCapture(event.pointerId);
    }
    function handlePointerUp(event) {
        if (!activePointer || event.pointerId !== activePointer.id)
            return;
        const dragged = activePointer.dragged ||
            Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY) > 5;
        activePointer = null;
        if (renderer.domElement.hasPointerCapture(event.pointerId))
            renderer.domElement.releasePointerCapture(event.pointerId);
        if (dragged)
            return;
        const position = cellFromPointer(event);
        if (!position)
            return;
        invalidMarker.visible = false;
        focusedCell = position;
        hoveredCell = position;
        refreshTiles();
        onCellActivate(position);
        onCellHover(position, event);
    }
    function handlePointerCancel(event) {
        if (activePointer && event.pointerId === activePointer.id) {
            activePointer = null;
            hoveredCell = null;
            onCellHover(null, event);
            refreshTiles();
        }
    }
    function handlePointerLeave(event) {
        if (event.relatedTarget instanceof Element && event.relatedTarget.closest('.unit-tooltip'))
            return;
        hoveredCell = null;
        onCellHover(null, event);
        refreshTiles();
    }
    function handleWheel(event) {
        event.preventDefault();
        const deltaMultiplier = event.deltaMode === 1 ? 16 :
            event.deltaMode === 2 ? renderer.domElement.clientHeight : 1;
        pitch = Math.max(MIN_PITCH, Math.min(
            MAX_PITCH,
            pitch + event.deltaY * deltaMultiplier * PITCH_PER_PIXEL
        ));
        updateCamera();
        positionUnitStatBadges();
        renderer.render(scene, camera);
    }
    function handleKeyDown(event) {
        const offsets = {
            ArrowUp: { row: -1, col: 0 },
            ArrowDown: { row: 1, col: 0 },
            ArrowLeft: { row: 0, col: -1 },
            ArrowRight: { row: 0, col: 1 },
        };
        const offset = offsets[event.key];
        if (offset) {
            event.preventDefault();
            invalidMarker.visible = false;
            focusedCell = {
                row: Math.max(0, Math.min(BOARD_SIZE - 1, focusedCell.row + offset.row)),
                col: Math.max(0, Math.min(BOARD_SIZE - 1, focusedCell.col + offset.col)),
            };
            renderer.domElement.setAttribute('aria-label', `第 ${focusedCell.row + 1} 行第 ${focusedCell.col + 1} 列。水平拖动旋转视角，滚动鼠标滚轮调整俯仰角（15 到 75 度）；使用方向键移动格子，按回车放置选中的单位。`);
            refreshTiles();
        }
        else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onCellActivate(focusedCell);
        }
    }
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerCancel);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    renderer.domElement.addEventListener('keydown', handleKeyDown);
    function resize() {
        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        positionUnitStatBadges();
        renderer.render(scene, camera);
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();
    return {
        updateBoard,
        refreshUnitStatBadges,
        setMorale,
        animateSettlement,
        setSelectedCell(position) {
            selectedCell = position;
            refreshTiles();
        },
        renderPortrait,
        setSelection(profession) {
            selection = profession;
            invalidMarker.visible = false;
            refreshTiles();
        },
        showInvalidCell(position) {
            const x = (position.col - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
            const z = (position.row - (BOARD_SIZE - 1) / 2) * CELL_SIZE;
            const height = terrainSurfaceHeight(x, z);
            invalidMarker.position.set(x, height + 0.025 * CELL_SIZE, z);
            const vertex = new Vector3();
            invalidMarker.children.forEach((bar) => {
                const positions = bar.geometry.attributes.position;
                const original = bar.userData.basePositions;
                for (let i = 0; i < positions.count; i++) {
                    vertex.fromArray(original, i * 3).applyMatrix4(bar.matrix);
                    positions.setY(i, original[i * 3 + 1] + terrainSurfaceHeight(x + vertex.x, z + vertex.z) - height);
                }
                positions.needsUpdate = true;
                bar.geometry.computeVertexNormals();
            });
            invalidMarker.visible = true;
            renderer.render(scene, camera);
        },
        setFocusedCell(position) {
            focusedCell = position;
            refreshTiles();
        },
        dispose() {
            resizeObserver.disconnect();
            renderer.domElement.removeEventListener('pointermove', handlePointerMove);
            renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
            renderer.domElement.removeEventListener('pointerup', handlePointerUp);
            renderer.domElement.removeEventListener('pointercancel', handlePointerCancel);
            renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
            renderer.domElement.removeEventListener('wheel', handleWheel);
            renderer.domElement.removeEventListener('keydown', handleKeyDown);
            if (portraitModel) {
                disposeModel(portraitModel);
            }
            portraitRenderer?.dispose();
            clearLayer(unitLayer);
            clearUnitStatBadges();
            clearLayer(boardRoot);
            clearLayer(indicatorLayer);
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

Object.assign(SudoFront, { createBattlefield, createLandscape, terrainSurfaceHeight });
})();
