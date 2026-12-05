// Unit tests for the server-side game logic in gameServer.ts.
// They run against the compiled output in build/, so run them with `npm test`
// (which compiles first) rather than calling node --test directly.
import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import SnakeGameServer from '../build/gameServer.js';

const GRID = 20;

/** Make Math.random return the given values in order (then repeat the last one). */
function stubRandom(...values) {
    let i = 0;
    return mock.method(Math, 'random', () => values[Math.min(i++, values.length - 1)]);
}

/** Math.random value that maps to grid cell `cell` on a 400px / 20px board. */
const cell = (n) => (n + 0.5) / (400 / GRID);

describe('SnakeGameServer', () => {
    let game;

    beforeEach(() => {
        game = new SnakeGameServer();
    });

    afterEach(() => {
        mock.restoreAll();
    });

    describe('resetGame', () => {
        test('starts with a 3-segment snake moving right and a clean state', () => {
            assert.deepEqual(game.snake, [
                { x: 200, y: 200 },
                { x: 180, y: 200 },
                { x: 160, y: 200 },
            ]);
            assert.equal(game.dx, GRID);
            assert.equal(game.dy, 0);
            assert.equal(game.score, 0);
            assert.equal(game.gameOver, false);
            assert.equal(game.isPaused, false);
            assert.deepEqual(game.enemies, []);
        });

        test('never places food on the snake', () => {
            // First candidate is the snake head (cell 10,10), the second is free.
            stubRandom(cell(10), cell(10), cell(2), cell(3));
            game.resetGame();
            assert.deepEqual(game.food, { x: 2 * GRID, y: 3 * GRID });
        });
    });

    describe('moveSnake', () => {
        test('moves the head one cell and keeps the length when no food is eaten', () => {
            game.food = { x: 0, y: 0 };
            game.moveSnake();
            assert.deepEqual(game.snake[0], { x: 220, y: 200 });
            assert.equal(game.snake.length, 3);
        });

        test('grows by one segment and scores 10 when eating food', () => {
            game.food = { x: 220, y: 200 };
            stubRandom(cell(0), cell(0));
            game.moveSnake();
            assert.equal(game.snake.length, 4);
            assert.equal(game.score, 10);
            assert.deepEqual(game.food, { x: 0, y: 0 });
        });

        test('wraps around the right and left edges', () => {
            game.food = { x: 0, y: 0 };
            game.snake = [{ x: 380, y: 100 }];
            game.moveSnake();
            assert.deepEqual(game.snake[0], { x: 0, y: 100 });

            game.dx = -GRID;
            game.moveSnake();
            assert.deepEqual(game.snake[0], { x: 380, y: 100 });
        });

        test('wraps around the bottom and top edges', () => {
            game.food = { x: 0, y: 0 };
            game.snake = [{ x: 100, y: 380 }];
            game.dx = 0;
            game.dy = GRID;
            game.moveSnake();
            assert.deepEqual(game.snake[0], { x: 100, y: 0 });

            game.dy = -GRID;
            game.moveSnake();
            assert.deepEqual(game.snake[0], { x: 100, y: 380 });
        });
    });

    describe('setDirection', () => {
        test('ignores a move straight back into the snake', () => {
            game.setDirection(-GRID, 0);
            assert.equal(game.dx, GRID);
            assert.equal(game.dy, 0);
        });

        test('accepts only one direction change per tick', () => {
            game.setDirection(0, GRID);
            game.setDirection(-GRID, 0);
            assert.equal(game.dx, 0);
            assert.equal(game.dy, GRID);
        });

        test('allows a new change after the next game tick', () => {
            game.food = { x: 0, y: 0 };
            game.setDirection(0, GRID);
            game.gameLoop();
            game.setDirection(-GRID, 0);
            assert.equal(game.dx, -GRID);
            assert.equal(game.dy, 0);
        });
    });

    describe('collisions', () => {
        test('detects the head hitting its own body', () => {
            game.snake = [
                { x: 100, y: 100 },
                { x: 120, y: 100 },
                { x: 100, y: 100 },
            ];
            assert.equal(game.checkCollision(), true);
        });

        test('detects the head hitting an enemy', () => {
            game.enemies = [{ x: 200, y: 200, opacity: 1 }];
            assert.equal(game.checkCollision(), true);
        });

        test('reports no collision on a clear board', () => {
            assert.equal(game.checkCollision(), false);
        });

        test('gameLoop ends the game when the snake moves into an enemy', () => {
            game.food = { x: 0, y: 0 };
            game.enemies = [{ x: 220, y: 200, opacity: 1 }];
            game.gameLoop();
            assert.equal(game.gameOver, true);
        });
    });

    describe('enemies', () => {
        test('fade by 0.01 per tick and are removed once invisible', () => {
            game.enemies = [
                { x: 0, y: 0, opacity: 0.5 },
                { x: 20, y: 0, opacity: 0.01 },
            ];
            game.updateEnemies();
            assert.equal(game.enemies.length, 1);
            assert.ok(Math.abs(game.enemies[0].opacity - 0.49) < 1e-9);
        });

        test('spawn on a free cell, never on the snake, food or another enemy', () => {
            game.food = { x: 0, y: 0 };
            game.enemies = [{ x: 40, y: 40, opacity: 1 }];
            // Candidates: snake head, food, existing enemy, then a free cell.
            stubRandom(cell(10), cell(10), cell(0), cell(0), cell(2), cell(2), cell(5), cell(6));
            game.spawnEnemy();
            assert.deepEqual(game.enemies[1], { x: 5 * GRID, y: 6 * GRID, opacity: 1 });
        });
    });

    describe('pause and game over', () => {
        test('gameLoop does nothing while paused', () => {
            mock.method(console, 'log', () => {});
            game.togglePause();
            const before = structuredClone(game.snake);
            game.gameLoop();
            assert.deepEqual(game.snake, before);
        });

        test('gameLoop does nothing after game over', () => {
            game.gameOver = true;
            const before = structuredClone(game.snake);
            game.gameLoop();
            assert.deepEqual(game.snake, before);
        });

        test('startGame resets score and game over', () => {
            game.score = 50;
            game.gameOver = true;
            game.startGame();
            assert.equal(game.score, 0);
            assert.equal(game.gameOver, false);
        });
    });

    test('getGameState exposes the fields the client renders', () => {
        assert.deepEqual(Object.keys(game.getGameState()).sort(), [
            'enemies', 'food', 'gameOver', 'isPaused', 'score', 'snake',
        ]);
    });
});
