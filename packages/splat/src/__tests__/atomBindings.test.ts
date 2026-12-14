import { expect, test } from "bun:test";

import { atom } from "nanostores";

import { bindAtom } from "../view/atomBindings";

test("bindAtom delivers the current value once per binding and stops on disposal", () => {
  const store = atom(1);
  const values: number[] = [];
  const apply = (value: number) => values.push(value);
  const stop = bindAtom(store, apply);
  expect(values).toEqual([1]);
  store.set(2);
  stop();
  store.set(3);
  expect(values).toEqual([1, 2]);
  const stopAgain = bindAtom(store, apply);
  expect(values).toEqual([1, 2, 3]);
  stopAgain();
  expect(store.lc).toBe(0);
});

test("a failed initial render does not leave a listener behind", () => {
  const store = atom(1);
  expect(() =>
    bindAtom(store, () => {
      throw new Error("render failed");
    }),
  ).toThrow("render failed");
  expect(store.lc).toBe(0);
});
