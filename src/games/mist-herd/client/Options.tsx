import type { GameOptionsProps } from "@/core/game/client";
export default function Options({
  online,
  value,
  onChange,
}: GameOptionsProps<unknown>) {
  if (online)
    return (
      <p>
        Hai người đổi vai sau mỗi ván. Từ ba người, thợ săn được bốc thăm mỗi
        ván.
      </p>
    );
  return (
    <div className="button-row">
      {["hunter", "deer"].map((role) => (
        <button
          key={role}
          className={"button " + (value === role ? "primary" : "secondary")}
          aria-pressed={value === role}
          onClick={() => onChange(role)}
        >
          {role === "hunter" ? "Làm thợ săn" : "Làm hươu"}
        </button>
      ))}
    </div>
  );
}
