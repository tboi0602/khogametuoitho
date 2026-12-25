"use client";

import type { GamePreMatchProps } from "@/core/game/client";
import { SEAT_COLORS } from "@/core/room/room";
import type { TankMazeOptions } from "../ControlOptions";
import { isTankCharacter, TANK_CHARACTERS, type TankCharacter } from "../rendering/characters/tank/characters";
import { TankAvatar } from "../rendering/characters/tank/TankAvatar";

function characterOf(value: unknown): TankCharacter {
  return isTankCharacter(value) ? value : "green";
}

function committedCharacter(value: unknown): TankCharacter | undefined {
  return isTankCharacter(value) ? value : undefined;
}

function skillOf(character: TankCharacter) {
  if (character === "luffy") return { name: "Gear 2", description: "Tăng 55% tốc độ di chuyển và xoay trong 6 giây" };
  if (character === "zoro") return { name: "Kiếm khí", description: "Biến đổi đạn thường thành lưỡi kiếm trong 6s" };
  if (character === "sanji") return { name: "Quỷ cước", description: "Đá lửa quét sạch đạn chạm phải trong 6s" };
  return character === "green" || character === "red"
    ? { name: "Tăng tốc đạn", description: "Tăng 65% tốc độ mọi loại đạn trong 6 giây" }
    : { name: "Skill riêng", description: "Đang được phát triển" };
}

export default function CharacterSelectScreen({ mode, players, playerId, readyPlayerIds, onPlayersChange, onReady, onStart, canStart, onExit }: GamePreMatchProps<TankMazeOptions>) {
  const currentLocalIndex = mode === "local" ? Math.max(0, players.findIndex((player) => !readyPlayerIds.includes(player.id))) : -1;
  const currentId = mode === "local" ? players[currentLocalIndex]?.id : playerId;
  const current = players.find((player) => player.id === currentId) ?? players[0];
  const selected = committedCharacter(current?.character);
  const selectedByOthers = new Set(players.filter((player) => player.id !== currentId).map((player) => committedCharacter(player.character)).filter((character): character is TankCharacter => Boolean(character)));
  const local = mode === "local";
  const picked = players.filter((player) => committedCharacter(player.character)).length;
  const choose = (character: TankCharacter) => {
    if (selectedByOthers.has(character) || !current) return;
    onPlayersChange(players.map((player) => player.id === current.id ? { ...player, character } : player));
  };

  return <main className="character-select-page">
    <section className="character-select-card" aria-labelledby="character-select-title">
      <header className="character-select-heading">
        <div><span className="kicker">Bắn xe tăng · BƯỚC CHUẨN BỊ</span><h1 id="character-select-title">Chọn chiến binh</h1><p>{mode === "local" ? `Lượt của ${current?.name ?? "người chơi"}. Chọn xong rồi xác nhận để chuyển lượt.` : "Mỗi người chọn một nhân vật. Chủ phòng bắt đầu lúc nào cũng được, ai chưa chọn sẽ dùng tank mặc định."}</p></div>
        <button className="button secondary" onClick={onExit}>Rời phòng</button>
      </header>

      <div className="character-select-layout">
        <aside className="character-roster" aria-label="Danh sách người chơi">
          <div className="roster-header"><strong>ĐỘI HÌNH</strong><span>{local ? `${readyPlayerIds.length}/${players.length} đã xác nhận` : `${picked}/${players.length} đã chọn`}</span></div>
          {players.map((player) => {
            const variant = characterOf(player.character);
            const committed = committedCharacter(player.character);
            const ready = local ? readyPlayerIds.includes(player.id) : Boolean(committed);
            return <div className={`roster-player ${player.id === currentId ? "is-active" : ""}`} key={player.id}>
              {committed ? <TankAvatar color={SEAT_COLORS[player.seat % SEAT_COLORS.length]} variant={variant} scale={.9} /> : <span className="character-empty-avatar">?</span>}
              <div><strong>{player.name}</strong><small>{committed ? TANK_CHARACTERS.find((item) => item.id === variant)?.name : "Chưa chọn"}</small></div>
              <b className={ready ? "is-ready" : ""}>{ready ? "✓" : player.id === currentId ? "Đang chọn" : "Chờ"}</b>
            </div>;
          })}
        </aside>

        <section className="character-preview" aria-label="Xem trước nhân vật">
          <div className="preview-stage"><div className="preview-grid" />{selected ? <TankAvatar color={SEAT_COLORS[(current?.seat ?? 0) % SEAT_COLORS.length]} variant={selected} scale={2.6} /> : <div className="character-empty-preview">?</div>}</div>
          <div className="preview-copy"><span className="kicker">NHÂN VẬT ĐANG CHỌN</span><h2>{selected ? TANK_CHARACTERS.find((item) => item.id === selected)?.name : "Chưa chọn"}</h2><p>{selected ? TANK_CHARACTERS.find((item) => item.id === selected)?.description : "Hãy chọn một nhân vật để tiếp tục."}</p><div className="character-skill-card"><strong><span>⚡ {skillOf(selected ?? "green").name}</span></strong><small>{selected ? skillOf(selected).description : "Chọn nhân vật để xem kỹ năng."}</small></div></div>
        </section>
      </div>

      <div className="character-options" role="listbox" aria-label="Chọn nhân vật">
        {TANK_CHARACTERS.map((character, index) => {
          if (selectedByOthers.has(character.id)) return null;
          return <button key={character.id} type="button" className={`character-option ${selected === character.id ? "is-selected" : ""}`} onClick={() => choose(character.id)} role="option" aria-selected={selected === character.id}>
            <TankAvatar color={SEAT_COLORS[index % SEAT_COLORS.length]} variant={character.id} scale={.72} /><span><strong>{character.name}</strong><small>{character.description}</small></span>
          </button>;
        })}
      </div>

      <footer className="character-select-footer">
        <span>{local ? `Lượt ${Math.min(currentLocalIndex + 1, players.length)}/${players.length}` : !onStart ? "Chờ chủ phòng bắt đầu" : canStart ? "Bắt đầu khi bạn muốn" : "Chưa đủ người để bắt đầu"}</span>
        {local && <button className="button primary" disabled={!current || !selected || readyPlayerIds.includes(current.id)} onClick={() => current && selected && onReady(current.id)}>{readyPlayerIds.includes(current?.id ?? "") ? "Đã xác nhận" : "Xác nhận và chuyển lượt"}</button>}
        {!local && onStart && <button className="button primary" disabled={!canStart} onClick={onStart}>Bắt đầu trận</button>}
      </footer>
    </section>
  </main>;
}
