import { afterEach, expect, it, vi } from "vitest";
import { controls } from "./input";
import { rules } from "../../logic/rules";

vi.mock("../audio/cues", () => ({
  sounds: () => ({
    play: vi.fn(),
    stroke: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
  }),
}));
afterEach(() => vi.unstubAllGlobals());
function setup(others = 0, round = 0) {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), {
    pointerLockElement: null as EventTarget | null,
    exitPointerLock() {
      this.pointerLockElement = null;
      doc.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  const canvas = Object.assign(new EventTarget(), {
    matches: () => true,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    requestPointerLock() {
      doc.pointerLockElement = canvas;
    },
  });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  const send = vi.fn();
  const input = controls(
    canvas as unknown as HTMLCanvasElement,
    "solo",
    {
      brushDiameter: (_id, _x, _y, size) => size * 2,
      contact: () => undefined,
      pick: () => 7,
      draw: vi.fn(),
      warmup: vi.fn(async () => {}),
      setQuality: vi.fn(async () => "medium" as const),
      qualityTier: () => "medium" as const,
      dispose: vi.fn(),
    },
    send,
  );
  const state = rules.create({
    players: [
      { id: "solo", name: "Solo", seat: 0 },
      ...Array.from({ length: others }, (_, i) => ({
        id: "other" + i,
        name: "Other",
        seat: i + 1,
      })),
    ],
    settings: { round, hide: 90, seek: 120 },
    matchId: "test",
    random: () => 0,
  });
  const lobby = rules.getPlayerView(state, "solo");
  rules.step(state, 10, 0);
  rules.step(state, 3.4, 0);
  const show = (phase: "lobby" | "portal" | "hide" | "seek") => {
    state.phase = phase;
    input.update(phase === "lobby" ? lobby : rules.getPlayerView(state, "solo"));
  };
  const press = (code: string) =>
    win.dispatchEvent(Object.assign(new Event("keydown"), { code }));
  const click = (button: number) =>
    canvas.dispatchEvent(
      Object.assign(new Event("mousedown"), {
        button,
        clientX: 35,
        clientY: 52,
      }),
    );
  return { canvas, doc, input, send, show, press, click };
}
it("rotates without dragging, frees the cursor for painting and samples with Space", () => {
  const { doc, input, show, press, click } = setup();
  show("hide");
  click(0);
  doc.dispatchEvent(
    Object.assign(new Event("mousemove"), { movementX: 100, movementY: 0 }),
  );
  expect(input.look.yaw).toBeCloseTo(0.3);
  press("KeyF");
  expect(doc.pointerLockElement).toBeNull();
  press("Space");
  expect(input.status().color).toBe(7);
  input.dispose();
});
it("separates mouse capture, perspective, paint shots and jumping", () => {
  const { input, show, press, click, send, doc } = setup();
  show("seek");
  click(0);
  expect(send).not.toHaveBeenCalled();
  expect(input.look.third).toBe(true);
  click(2);
  expect(input.look.third).toBe(false);
  click(0);
  expect(send.mock.calls[0][0].type).toBe("fire");
  press("Space");
  input.poll(100);
  expect(send.mock.calls[1][0]).toMatchObject({ type: "move", jump: true });
  input.dispose();
  expect(doc.pointerLockElement).toBeNull();
});

it("holds R to choose a pose on the second page without rotating the camera while still allowing WASD movement", () => {
  const { input, doc, show, press, click, send } = setup();
  show("hide");
  click(0);
  press("KeyW");
  press("KeyR");
  input.poll(50);
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ type: "move", dz: -1 }),
  );
  doc.dispatchEvent(
    Object.assign(new Event("mousemove"), { movementX: 100, movementY: 0 }),
  );
  expect(input.status().selection).toBe(3);
  click(0);
  expect(input.status().selection).toBe(11);
  window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyR" }));
  expect(send).toHaveBeenCalledWith({ type: "stance", pose: 11 });
  expect(input.look.yaw).toBe(0);
  expect(input.status().locked).toBe(true);
  input.dispose();
});
it("turns the body independently while T is held", () => {
  const { input, doc, show, press, click, send } = setup();
  show("hide");
  click(0);
  press("KeyT");
  doc.dispatchEvent(
    Object.assign(new Event("mousemove"), { movementX: 50, movementY: 0 }),
  );
  input.poll(0);
  expect(send.mock.calls[0][0].type).toBe("face");
  expect(send.mock.calls[0][0].turn).toBeCloseTo(0.4);
  expect(input.look.yaw).toBe(0);
  input.dispose();
});

it("keeps pose selection and custom brush controls available while painting", () => {
  const { input, show, press, send } = setup();
  show("hide");
  press("KeyF");
  press("KeyR");
  expect(input.status().poseMenu).toBe(true);
  window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyR" }));
  input.command("stance", 12);
  expect(send).toHaveBeenCalledWith({ type: "stance", pose: 12 });
  input.command("color", 0x012abc);
  input.command("size", 37);
  expect(input.status()).toMatchObject({
    painting: true,
    size: 37,
    color: 0x012abc,
  });
  input.dispose();
});
it("moves while crouching without Ctrl and toggles prone with X", () => {
  const { input, show, press, send } = setup();
  show("seek");
  press("KeyV");
  press("KeyW");
  input.poll(100);
  expect(send.mock.calls[0][0]).toMatchObject({ crouch: true, dz: -1 });
  press("KeyX");
  input.poll(150);
  expect(send.mock.calls[1][0].prone).toBe(true);
  input.dispose();
});

it("tracks brush size while dragging, previews the slider and hides for sampling", () => {
  const { input, canvas, show, click, doc, press } = setup();
  show("hide");
  expect(input.brushPreview()).toBeUndefined();
  press("KeyF");
  click(2);
  expect(input.brushPreview()).toEqual({ x: 35, y: 52, diameter: 40 });
  doc.dispatchEvent(
    Object.assign(new Event("mousemove"), { clientX: 75, clientY: 52 }),
  );
  expect(input.brushPreview()).toEqual({ x: 75, y: 52, diameter: 80 });
  window.dispatchEvent(new Event("mouseup"));
  Object.assign(canvas, {
    matches: () => false,
    parentElement: { querySelector: () => true },
  });
  input.command("size", 80);
  expect(input.brushPreview()).toEqual({ x: 400, y: 300, diameter: 160 });
  press("Space");
  expect(input.brushPreview()).toBeUndefined();
  input.dispose();
});

it("moves during selection but sends no movement or paint during the crossing", () => {
  const { show, press, input, send } = setup();
  show("lobby");
  press("KeyW");
  input.poll(0);
  expect(send.mock.calls[0][0]).toMatchObject({ type: "move", dz: -1 });
  // Pressing F in the lobby focuses the camera in front of the player's face, allows holding R for the pose wheel, and auto-locks cursor on close
  press("KeyF");
  expect(input.status().painting).toBe(true);
  expect(Math.abs(input.look.yaw)).toBeCloseTo(Math.PI);
  expect(input.look.zoom).toBeLessThan(2);
  press("KeyR");
  expect(input.status().poseMenu).toBe(true);
  window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyR" }));
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "stance" }));
  expect(input.status().painting).toBe(true);
  press("KeyF");
  expect(input.status().painting).toBe(false);
  expect(input.look.yaw).toBeCloseTo(0);
  expect(input.status().locked).toBe(true);
  send.mockClear();
  show("portal");
  press("KeyF");
  input.poll(100);
  expect(send).not.toHaveBeenCalled();
  expect(input.look.painting).toBe(false);
  input.dispose();
});

it.each([0, 1])(
  "blocks F and Q for the active hunter with %i other players",
  (others) => {
    const { input, press, show, send } = setup(others);
    show("seek");
    press("KeyF");
    press("KeyQ");
    expect(input.look.painting).toBe(false);
    expect(send).not.toHaveBeenCalled();
    input.dispose();
  },
);
it("lets the hunter walk and paint on the practice deck", () => {
  const { input, show, press, send } = setup(1);
  show("hide");
  press("KeyW");
  input.poll(100);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "move", dz: -1 }));
  press("KeyF");
  expect(input.look.painting).toBe(true);
  input.command("fill");
  input.poll(300);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "paintPart" }));
  show("seek");
  expect(input.look.painting).toBe(false);
  input.dispose();
});

it("opens the pose wheel for a grounded hider during the hunt", () => {
  const { input, show, press, send } = setup(1, 1);
  show("seek");
  press("KeyR");
  expect(input.status().poseMenu).toBe(true);
  window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyR" }));
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "stance" }));
  input.dispose();
});

it("binds Q to the living hider during search", () => {
  const { input, press, show, send } = setup(1, 1);
  show("hide");
  press("KeyQ");
  expect(send).not.toHaveBeenCalled();
  show("seek");
  press("KeyQ");
  expect(send).toHaveBeenCalledWith({ type: "whistle" });
  input.dispose();
});
it("lets a seeker in a multiplayer match send movement and aim", () => {
  const { input, show, press, send } = setup(1);
  show("seek");
  press("KeyW");
  input.poll(100);
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ type: "move", yaw: 0 }),
  );
  input.dispose();
});
