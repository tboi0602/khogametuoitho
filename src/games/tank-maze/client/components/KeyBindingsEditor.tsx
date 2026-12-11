import { useState } from "react";
import { changeKeyBinding, CONTROL_SCHEMES, DEFAULT_KEY_BINDINGS, KEY_ACTIONS, KEYBOARD_ACTIONS, keyLabel, type ControlScheme, type KeyboardScheme, type KeyAction, type KeyBindings } from "../controls";

export function KeyBindingsEditor({ schemes, bindings, onChange }: {
  schemes: readonly ControlScheme[];
  bindings: KeyBindings;
  onChange: (bindings: KeyBindings) => void;
}) {
  const [pending, setPending] = useState<{ scheme: KeyboardScheme; action: KeyAction } | null>(null);
  const [message, setMessage] = useState("");
  const keyboard = [...new Set(schemes)].filter((scheme) => scheme !== "mouse");
  return <details className="rules-disclosure">
    <summary>Tùy chỉnh phím điều khiển</summary>
    {keyboard.map((scheme) => <fieldset className="room-rules" key={scheme} aria-label={CONTROL_SCHEMES[scheme].label}>
      {KEYBOARD_ACTIONS.map((action) => {
        const recording = pending?.scheme === scheme && pending.action === action;
        return <div className="field" key={action}>
          <span>{KEY_ACTIONS[action]}</span>
          <button type="button" className="button secondary" aria-pressed={recording}
            aria-label={`${KEY_ACTIONS[action]} · ${CONTROL_SCHEMES[scheme].label} · ${keyLabel(bindings[scheme][action])}`}
            onClick={() => { setPending(recording ? null : { scheme, action }); setMessage(recording ? "" : "Nhấn phím mới, hoặc Esc để hủy."); }}
            onBlur={() => { setPending(null); setMessage(""); }}
            onKeyDown={(event) => {
              if (!recording || event.code === "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
              event.preventDefault();
              event.stopPropagation();
              if (event.repeat) return;
              if (event.code === "Escape") { setPending(null); setMessage(""); return; }
              const changed = changeKeyBinding(bindings, scheme, action, event.code);
              if (changed.error) { setMessage(changed.error); return; }
              onChange(changed.bindings);
              setPending(null);
              setMessage(`Đã gán ${keyLabel(event.code)} cho ${KEY_ACTIONS[action].toLowerCase()}.`);
            }}>
            {recording ? "Nhấn phím…" : keyLabel(bindings[scheme][action])}
          </button>
        </div>;
      })}
    </fieldset>)}
    {schemes.includes("mouse") && <p>Với chế độ chuột, xe di chuyển theo con trỏ. Dùng chuột trái để bắn và chuột phải để bật kỹ năng.</p>}
    {keyboard.length > 0 && <button type="button" className="text-button" onClick={() => {
      onChange(DEFAULT_KEY_BINDINGS); setPending(null); setMessage("Đã khôi phục phím mặc định.");
    }}>Khôi phục phím mặc định</button>}
    <p role="status">{message}</p>
  </details>;
}
