import { describe, it, expect } from "vitest";
import { Semaphore } from "../../src/utils/concurrency.js";

describe("Semaphore", () => {
  it("allows up to max concurrent acquisitions", async () => {
    const sem = new Semaphore(2);
    const r1 = await sem.acquire();
    const r2 = await sem.acquire();
    // Both should resolve immediately
    expect(r1).toBeTypeOf("function");
    expect(r2).toBeTypeOf("function");
    r1();
    r2();
  });

  it("queues when at capacity", async () => {
    const sem = new Semaphore(1);
    const order: number[] = [];

    const r1 = await sem.acquire();
    order.push(1);

    const p2 = sem.acquire().then((release) => {
      order.push(2);
      return release;
    });

    // Give p2 a tick to try to resolve (it shouldn't yet)
    await new Promise((r) => setTimeout(r, 10));
    expect(order).toEqual([1]);

    r1(); // release first slot
    const r2 = await p2;
    expect(order).toEqual([1, 2]);
    r2();
  });

  it("processes queue in order", async () => {
    const sem = new Semaphore(1);
    const order: number[] = [];

    const r1 = await sem.acquire();

    const p2 = sem.acquire().then((r) => {
      order.push(2);
      r();
    });
    const p3 = sem.acquire().then((r) => {
      order.push(3);
      r();
    });

    r1();
    await Promise.all([p2, p3]);
    expect(order).toEqual([2, 3]);
  });
});
