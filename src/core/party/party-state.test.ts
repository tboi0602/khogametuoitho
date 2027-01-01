import { describe, expect, it } from "vitest";
import { PARTY_MAX, addPartyMember, endPartyGame, launchPartyGame, openParty, parsePartyState, pickPartyGame, removePartyMember } from "./party-state";
import { parsePartyMessage, partyMessage } from "./party-messages";
import { partyGameChoices } from "./party-games";
import { testPolicy } from "@/core/release/policy";

describe("shared room state", () => {
  it("gathers people, then picks and opens a game for everyone", () => {
    let state = openParty("0427", "s1", "h", "  Tài  ");
    state = addPartyMember(state, "g1", "Minh");
    state = addPartyMember(state, "g1", "Minh");
    expect(state.members.map((member) => member.name)).toEqual(["Tài", "Minh"]);
    state = pickPartyGame(state, "ve-doan-tu");
    expect(state.picked).toBe("ve-doan-tu");
    expect(pickPartyGame(state, "not-a-game")).toBe(state);
    state = launchPartyGame(state, "l1", "caro", "1234");
    expect(state.launch).toEqual({ launchId: "l1", gameId: "caro", room: "1234" });
    expect(state.picked).toBe("caro");
    state = endPartyGame(state);
    expect(state.launch).toBeNull();
    expect(state.picked).toBe("caro");
  });

  it("keeps the host and refuses an eleventh person", () => {
    let state = openParty("0427", "s1", "h", "");
    expect(state.members[0].name).toBe("Chủ phòng");
    for (let index = 1; index < PARTY_MAX; index += 1) state = addPartyMember(state, "g" + index, "<b>Bạn</b> " + index);
    expect(state.members[1].name).toBe("bBạn/b 1");
    expect(() => addPartyMember(state, "extra", "X")).toThrow("PARTY_FULL");
    expect(removePartyMember(state, "h")).toBe(state);
    expect(removePartyMember(state, "g3").members).toHaveLength(PARTY_MAX - 1);
  });

  it("rejects a state a guest should not draw", () => {
    const good = launchPartyGame(addPartyMember(openParty("0427", "s1", "h", "Tài"), "g", "Minh"), "l", "tien-len", "0042");
    expect(parsePartyState(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(parsePartyState({ ...good, members: [] })).toBeNull();
    expect(parsePartyState({ ...good, members: good.members.map((member) => ({ ...member, host: true })) })).toBeNull();
    expect(parsePartyState({ ...good, launch: { ...good.launch, room: "12" } })).toBeNull();
    expect(parsePartyState({ ...good, launch: { ...good.launch, gameId: "x" } })).toBeNull();
    expect(parsePartyState({ ...good, picked: "x" })?.picked).toBeNull();
  });
});

describe("shared room messages", () => {
  it("round-trips and drops anything else", () => {
    const state = openParty("0427", "s1", "h", "Tài");
    expect(parsePartyMessage(partyMessage("PARTY_WELCOME", { memberId: "h", state }))?.type).toBe("PARTY_WELCOME");
    expect(parsePartyMessage(partyMessage("PARTY_WELCOME", { memberId: "nobody", state }))).toBeNull();
    expect(parsePartyMessage(partyMessage("PARTY_HELLO", { name: "Minh" }, { code: "0427" }))?.type).toBe("PARTY_HELLO");
    expect(parsePartyMessage({ type: "HELLO", protocol: 1, payload: {} })).toBeNull();
    expect(parsePartyMessage({ type: "PARTY_STATE", protocol: 2, payload: { state } })).toBeNull();
  });
});

describe("games for the shared room", () => {
  it("says which games the group can start", () => {
    const three = partyGameChoices(testPolicy, 3);
    const byId = Object.fromEntries(three.map((choice) => [choice.game.id, choice]));
    expect(byId["ve-doan-tu"]).toMatchObject({ fits: true, note: "2–10 người" });
    expect(byId.caro).toMatchObject({ fits: false, note: "Tối đa 2 người" });
    expect(partyGameChoices(testPolicy, 1).find((choice) => choice.game.id === "caro")).toMatchObject({ fits: false, note: "Cần ít nhất 2 người" });
    const closed = partyGameChoices({}, 3, "Đang kiểm tra chế độ…");
    expect(closed.every((choice) => !choice.open && choice.note === "Đang kiểm tra chế độ…")).toBe(true);
  });
});
