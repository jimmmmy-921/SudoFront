import { DEMO_ENEMIES } from '../content/enemies';
import { HERO } from '../content/hero';
import { getProfession } from '../content/professions';
import { SOLDIERS } from '../content/soldiers';
import { createEmptyBoard } from '../domain/board';
import { checkPlacement } from '../domain/placement';
import type { Board, Position, Profession, Unit } from '../domain/types';
import { createBattlefield } from './render-board';

export function initializeBattlefield(): void {
  const battlefieldElement = document.querySelector<HTMLElement>('#battlefield');
  const optionsElement = document.querySelector<HTMLElement>('#unit-options');
  const feedbackElement = document.querySelector<HTMLElement>('#feedback');
  const feedbackText = document.querySelector<HTMLElement>('#feedback-text');
  const selectedMark = document.querySelector<HTMLElement>('#selected-mark');
  const selectedName = document.querySelector<HTMLElement>('#selected-name');
  const selectedDescription = document.querySelector<HTMLElement>('#selected-description');
  const playerCount = document.querySelector<HTMLElement>('#player-count');
  const enemyCount = document.querySelector<HTMLElement>('#enemy-count');
  const emptyCount = document.querySelector<HTMLElement>('#empty-count');
  const resetButton = document.querySelector<HTMLButtonElement>('#reset-button');

  if (
    !battlefieldElement ||
    !optionsElement ||
    !feedbackElement ||
    !feedbackText ||
    !selectedMark ||
    !selectedName ||
    !selectedDescription ||
    !playerCount ||
    !enemyCount ||
    !emptyCount ||
    !resetButton
  ) {
    throw new Error('Battlefield interface is missing required elements.');
  }

  let board = createDemoBoard();
  let selection: Profession = 'warrior';
  let heroPlaced = false;
  let unitSequence = 0;

  function setFeedback(message: string, kind: 'guide' | 'error' | 'success'): void {
    feedbackText.textContent = message;
    feedbackElement.dataset.kind = kind;
  }

  function getUnits(faction: Unit['faction']): number {
    return board.flat().filter((unit) => unit?.faction === faction).length;
  }

  function updateSummary(): void {
    const empty = board.flat().filter((unit) => unit === null).length;
    playerCount.textContent = String(getUnits('player'));
    enemyCount.textContent = String(getUnits('enemy'));
    emptyCount.textContent = `${empty} 格空闲`;
  }

  function updateSelectedUnit(): void {
    const definition = getProfession(selection);
    selectedMark.textContent = definition.mark;
    selectedMark.style.setProperty('--unit-color', definition.color);
    selectedName.textContent = selection === 'hero'
      ? HERO.name
      : SOLDIERS.find((soldier) => soldier.profession === selection)?.name ?? definition.name;
    selectedDescription.textContent = `${definition.name} · ${definition.description}`;

    optionsElement.querySelectorAll<HTMLButtonElement>('[data-profession]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.profession === selection));
      button.disabled = button.dataset.profession === 'hero' && heroPlaced;
    });
  }

  function updateBoardView(): void {
    battlefield.updateBoard(board);
    updateSummary();
    updateSelectedUnit();
  }

  function onCellActivate(position: Position): void {
    const result = checkPlacement(board, selection, position);
    if (!result.valid) {
      setFeedback(
        `第 ${position.row + 1} 行、第 ${position.col + 1} 列：${result.reason}`,
        'error',
      );
      return;
    }

    board[position.row][position.col] = {
      id: `player-${unitSequence++}`,
      profession: selection,
      faction: 'player',
    };
    if (selection === 'hero') heroPlaced = true;
    setFeedback(
      `${getProfession(selection).name}已部署到第 ${position.row + 1} 行、第 ${position.col + 1} 列。`,
      'success',
    );
    updateBoardView();
  }

  function createUnitOption(
    profession: Profession,
    name: string,
    detail: string,
  ): HTMLButtonElement {
    const definition = getProfession(profession);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'unit-option';
    button.dataset.profession = profession;
    button.style.setProperty('--unit-color', definition.color);
    button.setAttribute('aria-pressed', String(profession === selection));

    const mark = document.createElement('span');
    mark.className = 'unit-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = definition.mark;

    const copy = document.createElement('span');
    copy.className = 'unit-copy';
    const nameElement = document.createElement('span');
    nameElement.className = 'unit-name';
    nameElement.textContent = name;
    const detailElement = document.createElement('span');
    detailElement.className = 'unit-detail';
    detailElement.textContent = detail;
    copy.append(nameElement, detailElement);

    const action = document.createElement('span');
    action.className = 'unit-action';
    action.textContent = profession === 'hero' ? '限放一次' : '军团';
    button.append(mark, copy, action);

    button.addEventListener('click', () => {
      selection = profession;
      battlefield.setSelection(selection);
      updateSelectedUnit();
      setFeedback(`${definition.name}已选中，点击一个可用空格部署。`, 'guide');
    });

    return button;
  }

  function renderUnitOptions(): void {
    const fragment = document.createDocumentFragment();
    SOLDIERS.forEach((soldier) => {
      const definition = getProfession(soldier.profession);
      fragment.append(
        createUnitOption(
          soldier.profession,
          soldier.name,
          `${definition.name} · ${definition.description}`,
        ),
      );
    });

    const divider = document.createElement('div');
    divider.className = 'hero-divider';
    divider.setAttribute('aria-hidden', 'true');
    fragment.append(divider);
    fragment.append(
      createUnitOption('hero', HERO.name, `英雄 · ${getProfession('hero').description}`),
    );
    optionsElement.replaceChildren(fragment);
  }

  function reset(): void {
    board = createDemoBoard();
    selection = 'warrior';
    heroPlaced = false;
    unitSequence = 0;
    battlefield.setSelection(selection);
    battlefield.setFocusedCell({ row: 0, col: 0 });
    setFeedback('选择军团，再点击可用格。', 'guide');
    updateBoardView();
  }

  function createDemoBoard(): Board {
    const demoBoard = createEmptyBoard();
    DEMO_ENEMIES.forEach(({ row, col, profession }, index) => {
      demoBoard[row][col] = {
        id: `enemy-${index}`,
        profession,
        faction: 'enemy',
      };
    });
    return demoBoard;
  }

  renderUnitOptions();
  const battlefield = createBattlefield(battlefieldElement, onCellActivate);
  battlefield.setSelection(selection);
  battlefield.updateBoard(board);
  updateSummary();
  updateSelectedUnit();
  resetButton.addEventListener('click', reset);
  setFeedback('选择军团，再点击可用格。', 'guide');
}