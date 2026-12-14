import {afterEach,expect,it,vi} from "vitest";
import {createPairRuntime} from "./pair-runtime";
import {reconnectingSocket} from "./reconnecting-socket";
import {pairCheck} from "./pair-check";
import {PairMatch} from "../../../cloudflare/pair-match";

vi.mock("./reconnecting-socket",()=>({reconnectingSocket:vi.fn()}));
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});

it("requests fresh state on mismatches even with unchecked snapshots between checks",async()=>{
  const players=["a","b"].map((id,seat)=>({id,name:id,seat}));
  const match=new PairMatch("block-duel",players,"m",1);
  const view=match.view(0);
  const check=pairCheck(view);
  const link={close:vi.fn(),control:vi.fn(),send:vi.fn()};
  vi.mocked(reconnectingSocket).mockReturnValue(link);
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("location",{origin:"https://example.org"});
  const draw=vi.fn();
  const runtime=createPairRuntime("block-duel","s","m",players,"a",draw);
  await vi.waitFor(()=>expect(reconnectingSocket).toHaveBeenCalled());
  const receive=vi.mocked(reconnectingSocket).mock.calls[0][2];
  let revision=0;
  const push=(value?:number)=>receive(["snapshot",{revision:++revision,view,ack:0,check:value}]);
  push(check);
  push(check+1);
  push(check);
  expect(draw).toHaveBeenCalledTimes(2);
  expect(link.send).toHaveBeenCalledWith(["refresh"]);
  push(check+1);
  push();
  push(check+1);
  expect(link.close).not.toHaveBeenCalled();
  push();
  push(check+1);
  expect(link.close).toHaveBeenCalledOnce();
  runtime.dispose();
});
