(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { AmbientLight, AnimationMixer, BoxGeometry, CircleGeometry, Color, DirectionalLight, Group, LoopOnce, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, Vector2, WebGLRenderer } = globalThis.THREE;
const { BOARD_SIZE, BOX_SIZE, checkPlacement, createDefeatClip, createUnitModel, disposeMaterial } = SudoFront;

const BOARD_COLOR = '#e9ebec';
const TILE_SIZE = 0.94;
const BOARD_TOP = 0.25;
const MIN_PITCH = 15 * Math.PI / 180;
const MAX_PITCH = 75 * Math.PI / 180;
const PITCH_PER_PIXEL = Math.PI / 1800;
function createBattlefield(container, onCellActivate, onCellHover, portraitCanvas) {
    const scene = new Scene();
    scene.background = new Color(BOARD_COLOR);
    const camera = new PerspectiveCamera(35, 1, 0.1, 2000);
    const targetHeight = 0.35;
    const cameraDistance = 11;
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
    scene.add(new AmbientLight('#ffffff', 1.1));
    const sun = new DirectionalLight('#ffffff', 2);
    sun.position.set(-4, -5, 8);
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
    const world = new Group();
    world.rotation.x = Math.PI / 2;
    world.add(boardRoot, unitLayer, indicatorLayer);
    scene.add(world);
    const ground = new Mesh(new PlaneGeometry(2000, 2000), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.15;
    ground.receiveShadow = true;
    boardRoot.add(ground);
    const tileMeshes = [];
    const indicators = [];
    for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) {
            const tile = new Mesh(new BoxGeometry(TILE_SIZE, 0.1, TILE_SIZE), new MeshStandardMaterial({
                color: '#ffffff',
                roughness: 0.9,
                emissive: '#000000',
            }));
            tile.position.set(col - 1.5, 0.2, row - 1.5);
            tile.castShadow = true;
            tile.receiveShadow = true;
            tile.userData.position = { row, col };
            tileMeshes.push(tile);
            boardRoot.add(tile);
            const indicator = new Mesh(new CircleGeometry(0.19, 20), new MeshBasicMaterial({
                color: '#71808a',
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
    const invalidMarker = new Group();
    for (const angle of [-Math.PI / 4, Math.PI / 4]) {
        const bar = new Mesh(
            new BoxGeometry(0.44, 0.015, 0.055),
            new MeshBasicMaterial({ color: '#a64242' })
        );
        bar.rotation.y = angle;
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
    let board = Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => null));
    let selection = 'warrior';
    let focusedCell = { row: 0, col: 0 };
    let hoveredCell = null;
    let selectedCell = null;
    let winningCells = new Set();
    function refreshTiles() {
        tileMeshes.forEach((tile, index) => {
            const { row, col } = tile.userData.position;
            const unit = board[row][col];
            const material = tile.material;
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
            material.emissive.set(isWinning ? '#e5b72f' : (isHovered || isSelected || isFocused ? '#286a9c' : '#000000'));
            material.emissiveIntensity = isWinning ? 0.6 : (isSelected ? 0.28 : (isHovered ? 0.16 : (isFocused ? 0.12 : 0)));
            indicators[index].visible = !unit && result.valid;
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
        winningCells.clear();
        invalidMarker.visible = false;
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
        colorModel(model, unit.faction);
        const scale = unit.profession === 'hero' && unit.faction === 'player' ? 0.525 : 0.5;
        model.position.set(position.col - 1.5, BOARD_TOP - 0.09 * scale, position.row - 1.5);
        model.scale.setScalar(scale);
        if (unit.faction === 'enemy') {
            model.rotation.y = Math.PI;
        }
        model.userData.position = position;
        unitLayer.add(model);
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
                const action = mixer.clipAction(clip);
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
            portraitModel.traverse((object) => {
                if (!(object instanceof Mesh))
                    return;
                object.geometry.dispose();
                disposeMaterial(object.material);
            });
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
        const hit = raycaster.intersectObjects(tileMeshes, false)[0];
        return hit?.object.userData.position ?? null;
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
        renderer.render(scene, camera);
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();
    return {
        updateBoard,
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
            invalidMarker.position.set(position.col - 1.5, BOARD_TOP + 0.025, position.row - 1.5);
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
                portraitModel.traverse((object) => {
                    if (!(object instanceof Mesh))
                        return;
                    object.geometry.dispose();
                    disposeMaterial(object.material);
                });
            }
            portraitRenderer?.dispose();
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
