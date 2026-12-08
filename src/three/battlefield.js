(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { AmbientLight, BoxGeometry, CircleGeometry, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFSoftShadowMap, Raycaster, Scene, SRGBColorSpace, Vector2, WebGLRenderer } = globalThis.THREE;
const { getProfession, BOARD_SIZE, BOX_SIZE, checkPlacement, createUnitModel, disposeMaterial } = SudoFront;

const BOARD_COLOR = '#202d32';
const TILE_SIZE = 0.94;
const BOARD_TOP = 0.25;
function createBattlefield(container, onCellActivate) {
    const scene = new Scene();
    scene.background = new Color(BOARD_COLOR);
    const camera = new OrthographicCamera(-3.8, 3.8, 3.8, -3.8, 0.1, 50);
    camera.position.set(5.2, 7.8, 6.2);
    camera.lookAt(0, 0.35, 0);
    const renderer = new WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.domElement.className = 'battlefield-canvas';
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('role', 'application');
    renderer.domElement.setAttribute('aria-label', '4 乘 4 战斗场地。使用方向键移动格子，按回车放置选中的单位。');
    renderer.domElement.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Enter');
    container.replaceChildren(renderer.domElement);
    scene.add(new AmbientLight('#d5d0bd', 1.65));
    const sun = new DirectionalLight('#fff0d6', 3.1);
    sun.position.set(-4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -5;
    sun.shadow.camera.right = 5;
    sun.shadow.camera.top = 5;
    sun.shadow.camera.bottom = -5;
    scene.add(sun);
    const boardRoot = new Group();
    const unitLayer = new Group();
    const indicatorLayer = new Group();
    scene.add(boardRoot, unitLayer, indicatorLayer);
    const base = new Mesh(new BoxGeometry(4.72, 0.16, 4.72), new MeshStandardMaterial({ color: '#354448', roughness: 0.74, metalness: 0.3 }));
    base.position.y = 0.07;
    base.receiveShadow = true;
    base.castShadow = true;
    boardRoot.add(base);
    const tileMeshes = [];
    const indicators = [];
    for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) {
            const tile = new Mesh(new BoxGeometry(TILE_SIZE, 0.1, TILE_SIZE), new MeshStandardMaterial({
                color: (Math.floor(row / BOX_SIZE) + Math.floor(col / BOX_SIZE)) % 2 === 0
                    ? '#59635d'
                    : '#505b56',
                roughness: 0.82,
                metalness: 0.08,
                emissive: '#000000',
            }));
            tile.position.set(col - 1.5, 0.2, row - 1.5);
            tile.castShadow = true;
            tile.receiveShadow = true;
            tile.userData.position = { row, col };
            tileMeshes.push(tile);
            boardRoot.add(tile);
            const indicator = new Mesh(new CircleGeometry(0.19, 20), new MeshBasicMaterial({
                color: '#c4aa69',
                transparent: true,
                opacity: 0.72,
                depthWrite: false,
            }));
            indicator.rotation.x = -Math.PI / 2;
            indicator.position.set(col - 1.5, BOARD_TOP + 0.006, row - 1.5);
            indicator.visible = false;
            indicators.push(indicator);
            indicatorLayer.add(indicator);
        }
    }
    const dividerMaterial = new MeshStandardMaterial({
        color: '#a77845',
        roughness: 0.42,
        metalness: 0.66,
    });
    const verticalDivider = new Mesh(new BoxGeometry(0.035, 0.018, 4.02), dividerMaterial);
    verticalDivider.position.set(0, BOARD_TOP + 0.008, 0);
    const horizontalDivider = new Mesh(new BoxGeometry(4.02, 0.018, 0.035), dividerMaterial);
    horizontalDivider.position.set(0, BOARD_TOP + 0.008, 0);
    boardRoot.add(verticalDivider, horizontalDivider);
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    let board = Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => null));
    let selection = 'warrior';
    let focusedCell = { row: 0, col: 0 };
    function refreshTiles() {
        const accent = getProfession(selection).color;
        tileMeshes.forEach((tile, index) => {
            const { row, col } = tile.userData.position;
            const unit = board[row][col];
            const material = tile.material;
            const result = checkPlacement(board, selection, { row, col });
            if (unit) {
                material.color.set(unit.faction === 'enemy' ? '#71574b' : '#47736d');
                material.emissive.set('#000000');
                indicators[index].visible = false;
                return;
            }
            const isFocused = focusedCell.row === row && focusedCell.col === col;
            material.color.set(result.valid ? '#626c62' : '#505b56');
            material.emissive.set(isFocused ? accent : '#000000');
            material.emissiveIntensity = isFocused ? 0.17 : 0;
            indicators[index].visible = result.valid;
            indicators[index].material.color.set(accent);
        });
        renderer.render(scene, camera);
    }
    function clearLayer(layer) {
        for (const child of [...layer.children]) {
            child.traverse((object) => {
                if (!(object instanceof Mesh))
                    return;
                object.geometry.dispose();
                disposeMaterial(object.material);
            });
            layer.remove(child);
        }
    }
    function updateBoard(nextBoard) {
        board = nextBoard;
        clearLayer(unitLayer);
        board.forEach((line, row) => {
            line.forEach((unit, col) => {
                if (unit)
                    addUnit(unit, { row, col });
            });
        });
        refreshTiles();
    }
    function addUnit(unit, position) {
        const model = createUnitModel(unit.profession);
        model.position.set(position.col - 1.5, BOARD_TOP - 0.045, position.row - 1.5);
        if (unit.faction === 'enemy') {
            model.rotation.y = Math.PI;
        }
        if (unit.profession === 'hero' && unit.faction === 'player') {
            model.scale.setScalar(1.05);
        }
        unitLayer.add(model);
    }
    function cellFromPointer(event) {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0)
            return null;
        pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(tileMeshes, false)[0];
        return hit?.object.userData.position ?? null;
    }
    function handlePointerMove(event) {
        const position = cellFromPointer(event);
        if (!position)
            return;
        focusedCell = position;
        refreshTiles();
    }
    function handlePointerDown(event) {
        if (event.button !== 0)
            return;
        const position = cellFromPointer(event);
        if (!position)
            return;
        focusedCell = position;
        refreshTiles();
        onCellActivate(position);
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
            focusedCell = {
                row: Math.max(0, Math.min(BOARD_SIZE - 1, focusedCell.row + offset.row)),
                col: Math.max(0, Math.min(BOARD_SIZE - 1, focusedCell.col + offset.col)),
            };
            renderer.domElement.setAttribute('aria-label', `第 ${focusedCell.row + 1} 行第 ${focusedCell.col + 1} 列。使用方向键移动格子，按回车放置选中的单位。`);
            refreshTiles();
        }
        else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onCellActivate(focusedCell);
        }
    }
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('keydown', handleKeyDown);
    function resize() {
        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);
        const halfHeight = 3.55;
        const halfWidth = halfHeight * (width / height);
        camera.left = -halfWidth;
        camera.right = halfWidth;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        renderer.render(scene, camera);
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();
    return {
        updateBoard,
        setSelection(profession) {
            selection = profession;
            refreshTiles();
        },
        setFocusedCell(position) {
            focusedCell = position;
            refreshTiles();
        },
        dispose() {
            resizeObserver.disconnect();
            renderer.domElement.removeEventListener('pointermove', handlePointerMove);
            renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
            renderer.domElement.removeEventListener('keydown', handleKeyDown);
            clearLayer(unitLayer);
            clearLayer(boardRoot);
            clearLayer(indicatorLayer);
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

Object.assign(SudoFront, { createBattlefield });
})();
