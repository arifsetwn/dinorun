import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RunnerEngine } from '../src/game/engine';

function startAndAdvanceToPlaying(engine: RunnerEngine) {
  engine.startRun();
  assert.equal(engine.state.phase, 'countdown');
  for (let i = 0; i < 40; i++) engine.tick(0.07);
  assert.equal(engine.state.phase, 'playing');
}

describe('RunnerEngine (core runner mechanics)', () => {
  it('gives 3 hearts and invulnerability on hit in Kids (7 tahun) mode', () => {
    const engine = new RunnerEngine('kids', () => 0.5);
    startAndAdvanceToPlaying(engine);
    assert.equal(engine.state.hearts, 3);

    // Place a log directly in front of Bimo
    engine.obstacles = [
      { id: 100, kind: 'log', lane: 0, z: -0.2, hit: false, cleared: false },
    ];
    engine.tick(0.05);
    assert.equal(engine.state.hearts, 2);
    assert.equal(engine.state.phase, 'playing');
    assert.ok(engine.invulnTimer > 1.0);
  });

  it('stumbles then gets caught on second hit in Classic mode', () => {
    const engine = new RunnerEngine('classic', () => 0.5);
    startAndAdvanceToPlaying(engine);

    engine.obstacles = [
      { id: 101, kind: 'log', lane: 0, z: -0.2, hit: false, cleared: false },
    ];
    engine.tick(0.05);
    assert.equal(engine.state.phase, 'playing');
    assert.ok(engine.stumbleTimer > 4.0);

    // Second hit while T-Rex is right behind finishes the run
    engine.obstacles = [
      { id: 102, kind: 'log', lane: 0, z: -0.2, hit: false, cleared: false },
    ];
    engine.tick(0.05);
    assert.equal(engine.state.phase, 'finished');
    assert.ok(engine.state.badge);
  });

  it('clears logs by jumping and clears pterodactyls by sliding', () => {
    const engine = new RunnerEngine('classic', () => 0.5);
    startAndAdvanceToPlaying(engine);

    // Jump over log
    assert.equal(engine.jump(), true);
    engine.tick(0.08);
    engine.tick(0.08);
    engine.obstacles = [
      { id: 201, kind: 'log', lane: 0, z: -0.2, hit: false, cleared: false },
    ];
    engine.tick(0.05);
    assert.equal(engine.state.phase, 'playing');
    assert.equal(engine.stumbleTimer, 0);

    // Land & slide under pterodactyl
    for (let i = 0; i < 20; i++) engine.tick(0.06);
    assert.equal(engine.slide(), true);
    engine.obstacles = [
      { id: 202, kind: 'ptero', lane: 0, z: -0.2, hit: false, cleared: false },
    ];
    engine.tick(0.05);
    assert.equal(engine.state.phase, 'playing');
    assert.equal(engine.stumbleTimer, 0);
  });

  it('absorbs a boulder collision when Shield power-up is active', () => {
    const engine = new RunnerEngine('classic', () => 0.5);
    startAndAdvanceToPlaying(engine);
    engine.state.shieldActive = true;

    engine.obstacles = [
      { id: 301, kind: 'boulder', lane: 0, z: -0.2, hit: false, cleared: false },
    ];
    engine.tick(0.05);
    assert.equal(engine.state.phase, 'playing');
    assert.equal(engine.state.shieldActive, false);
  });

  it('pauses and resumes via countdown', () => {
    const engine = new RunnerEngine('kids', () => 0.5);
    startAndAdvanceToPlaying(engine);
    const distBefore = engine.state.distance;
    engine.pause();
    assert.equal(engine.state.phase, 'paused');
    engine.tick(0.05);
    assert.equal(engine.state.distance, distBefore);

    engine.resume();
    assert.equal(engine.state.phase, 'countdown');
  });

  it('finishes with victory when reaching targetDistance (500 m)', () => {
    const engine = new RunnerEngine('kids', () => 0.5);
    startAndAdvanceToPlaying(engine);
    engine.state.distance = 499.5;
    engine.obstacles = [];
    engine.tick(0.08);
    assert.equal(engine.state.phase, 'finished');
    assert.equal(engine.state.victory, true);
    assert.equal(engine.state.distance, 500);
    assert.ok(engine.state.score >= 700);
  });

  it('progresses through 3-step interactive tutorial and starts run automatically', () => {
    const engine = new RunnerEngine('kids', () => 0.5);
    engine.startTutorial();
    assert.equal(engine.state.tutorialStep, 'steer');

    engine.shiftLane(1);
    assert.equal(engine.state.tutorialStep, 'jump');

    engine.jump();
    assert.equal(engine.state.tutorialStep, 'slide');

    engine.slide();
    assert.equal(engine.state.tutorialStep, 'done');

    // Advance tutorial done timer -> transitions straight into countdown for real run
    for (let i = 0; i < 30; i++) engine.tick(0.07);
    assert.equal(engine.state.tutorialStep, null);
    assert.equal(engine.state.phase, 'countdown');
  });

  it('tracks Top 3 family leaderboard across turns and clears on resetSessionRecords', () => {
    const engine = new RunnerEngine('kids', () => 0.5);
    engine.setPlayerIcon('🛹');
    startAndAdvanceToPlaying(engine);
    engine.state.distance = 499.5;
    engine.obstacles = [];
    engine.tick(0.08);
    assert.equal(engine.state.leaderboard.length, 1);
    assert.equal(engine.state.leaderboard[0].icon, '🛹');

    engine.setPlayerIcon('🦖');
    startAndAdvanceToPlaying(engine);
    engine.state.eggs = 10;
    engine.state.distance = 499.5;
    engine.obstacles = [];
    engine.tick(0.08);
    assert.equal(engine.state.leaderboard.length, 2);
    assert.equal(engine.state.leaderboard[0].icon, '🦖');

    engine.resetSessionRecords();
    assert.equal(engine.state.leaderboard.length, 0);
    assert.equal(engine.state.bestScore, 0);
  });
});
