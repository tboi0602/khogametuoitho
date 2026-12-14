import { expect, it } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import { createLocalTransportPair } from "@/core/network/local-adapter";
import { rules, type View } from "./rules";

it("synchronizes private host and guest views over a local transport pair", async () => {
  const [hostLink, guestLink] = createLocalTransportPair();
  hostLink.sendTo = (id, message) => {
    if (id === "guest") hostLink.send(message);
  };
  const send = guestLink.send.bind(guestLink);
  guestLink.send = (message) =>
    send({ ...(message as object), senderId: "guest" });
  const config = {
    players: ["host", "guest"].map((id, seat) => ({ id, name: id, seat })),
    sessionId: "room",
    matchId: "game",
    settings: { soloDeer: false },
    random: () => 0,
    rules,
  };
  const hosts: View[] = [],
    guests: View[] = [];
  const host = createGameRuntime({
    ...config,
    mode: "host",
    playerId: "host",
    transport: hostLink,
    onView: (v) => hosts.push(v),
  });
  const guest = createGameRuntime({
    ...config,
    mode: "guest",
    playerId: "guest",
    transport: guestLink,
    onView: (v) => guests.push(v),
  });
  try {
    await Promise.resolve();
    await Promise.resolve();
    expect(hosts.at(-1)?.me).toBe(0);
    expect(guests.at(-1)?.me).toBe(1);
    guest.dispatch({
      yaw: 0,
      forward: 1,
      side: 0,
      use: false,
      run: false,
      call: true,
    });
    await Promise.resolve();
    host.state!.hide = 0;
    host.step(1 / 60, 0);
    host.publish();
    await Promise.resolve();
    expect(hosts.at(-1)?.actors[1].calling).toBe(true);
    expect(guests.at(-1)?.actors).toEqual(hosts.at(-1)?.actors);
    const vote = {
      yaw: 0,
      forward: 0,
      side: 0,
      run: false,
      call: false,
      use: false,
      vote: true,
    };
    host.dispatch(vote);
    expect(host.state!.votes.size).toBe(0);
    host.state!.actors[1].alive = false;
    host.step(1 / 60, 0);
    host.publish();
    await Promise.resolve();
    expect(guests.at(-1)?.winner).toBe("hunter");
    guest.dispatch(vote);
    guest.dispatch(vote);
    await Promise.resolve();
    const before = host.state!.actors[0].z;
    host.dispatch({
      yaw: 0,
      forward: 1,
      side: 0,
      run: false,
      call: false,
      use: false,
    });
    host.step(1 / 60, 0);
    host.publish();
    expect(host.state!.actors[0].z).toBeLessThan(before);
    expect(hosts.at(-1)?.rematch).toMatchObject({
      count: 1,
      total: 2,
      voted: false,
      unanimous: false,
    });
    guest.dispatch({ ...vote, vote: false });
    await Promise.resolve();
    expect(host.state!.votes.size).toBe(0);
    host.dispatch(vote);
    guest.dispatch(vote);
    await Promise.resolve();
    host.publish();
    await Promise.resolve();
    expect(hosts.at(-1)?.rematch.unanimous).toBe(true);
    expect(guests.at(-1)?.rematch).toMatchObject({
      count: 2,
      voted: true,
      unanimous: true,
    });
  } finally {
    guest.dispose();
    host.dispose();
    hostLink.close();
    guestLink.close();
  }
});
