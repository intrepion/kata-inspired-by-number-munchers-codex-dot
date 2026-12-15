import { expect, it } from "vitest";
import { createGame, command } from "../src/game";
import { numeric, ruleFor } from "../src/math";
import { encode, decode, readSave, writeSave, SAVE_KEY } from "../src/save";
it("preserves the exact board, progression and clocks, resuming active play paused", () => {
  const g = createGame("factors", 7);
  command(g, "start");
  g.cells[g.player] = numeric(3);
  command(g, "eat");
  g.time = 4100;
  g.score = 35;
  const save = decode(encode(g, { score: 40, patch: 2 }));
  expect(save?.game.cells[g.player]).toBeNull();
  expect(save?.game.time).toBe(4100);
  expect(save?.game.score).toBe(35);
  expect(save?.game.status).toBe("paused");
  expect(save?.best).toEqual({ score: 40, patch: 2 });
});
it("retains cleared and hurt states and rejects malformed, out-of-bounds or inconsistent saves", () => {
  const g = createGame();
  g.status = "hurt";
  g.lives = 3;
  expect(decode(encode(g, { score: 0, patch: 0 }))?.game.status).toBe("hurt");
  for (const raw of ["{", "null", "{}", JSON.stringify({ version: 99 })])
    expect(decode(raw)).toBeNull();
  const data = JSON.parse(encode(g, { score: 0, patch: 0 }));
  data.game.player = 30;
  expect(decode(JSON.stringify(data))).toBeNull();
  data.game.player = 14;
  data.game.cells[0] = { label: "2", value: 3 };
  expect(decode(JSON.stringify(data))).toBeNull();
});
it("handles denied or full storage and uses a game-specific key", () => {
  const unavailable = {
    getItem: () => {
      throw Error("denied");
    },
    setItem: () => {
      throw Error("full");
    },
  };
  expect(readSave(unavailable)).toBeNull();
  expect(writeSave(unavailable, createGame(), { score: 0, patch: 0 })).toBe(
    false,
  );
  expect(SAVE_KEY).toBe("lumen-orchard.save.v1");
});

it("rejects non-string statuses instead of allowing renderer crashes", () => {
  const data = JSON.parse(encode(createGame(), { score: 0, patch: 0 }));
  for (const status of [["playing"], ["paused"], {}, 42, null]) {
    data.game.status = status;
    expect(decode(JSON.stringify(data))).toBeNull();
  }
});
it("restores completion and keeps a best result across a fresh run", () => {
  const g = createGame();
  g.status = "cleared";
  g.cells = Array.from({ length: 30 }, () => numeric(1));
  g.score = 50;
  const completed = decode(encode(g, { score: 50, patch: 1 }));
  expect(completed?.game.status).toBe("cleared");
  const fresh = decode(encode(createGame("primes"), completed!.best));
  expect(fresh?.game.score).toBe(0);
  expect(fresh?.best).toEqual({ score: 50, patch: 1 });
});

it("round-trips an expression board and a sixth-patch victory", () => {
  const game = createGame("equality", 123);
  expect(decode(encode(game, { score: 0, patch: 0 }))?.game.cells).toEqual(
    game.cells,
  );
  for (let i = 1; i < 6; i++) {
    game.status = "cleared";
    command(game, "next");
  }
  game.cells.fill(null);
  game.status = "won";
  expect(decode(encode(game, { score: 400, patch: 6 }))?.game).toEqual(game);
});

it("rejects invalid rule, shelter, enemy and outcome data without accepting a partial save", () => {
  const good = encode(createGame(), { score: 0, patch: 0 });
  type Snapshot = ReturnType<typeof createGame>;
  const edits: Array<(g: Snapshot) => void> = [
    (g) => {
      g.rule = ruleFor("factors", 1);
    },
    (g) => {
      g.cells[0] = { label: "", value: Infinity };
    },
    (g) => {
      g.shelter = 30;
    },
    (g) => {
      g.enemies = [];
    },
    (g) => {
      g.enemies[0]!.direction = 0 as 1;
    },
    (g) => {
      g.lives = 0;
    },
    (g) => {
      g.status = "cleared";
    },
    (g) => {
      g.status = "won";
      g.cells.fill(null);
    },
    (g) => {
      g.cells.fill(null);
    },
  ];
  for (const edit of edits) {
    const saved = JSON.parse(good) as { game: Snapshot };
    edit(saved.game);
    expect(decode(JSON.stringify(saved))).toBeNull();
  }
  expect(decode(" ".repeat(20001))).toBeNull();
});
