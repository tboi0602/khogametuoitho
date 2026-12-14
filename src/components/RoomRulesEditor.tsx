"use client";
import styles from "./IllustratedChoices.module.css";
import { useId } from "react";
import type { RulesSchema } from "@/core/game/rules-schema";

export default function RoomRulesEditor({ schema, value, onChange, readOnly = false }: {
  schema: RulesSchema; value: unknown; onChange(value: unknown): void; readOnly?: boolean;
}) {
  const id = useId();
  const rules = schema.normalize(value);
  const update = (key: string, next: unknown) => onChange(schema.normalize({ ...rules, [key]: next }));
  const field=schema.fields.length===1?schema.fields[0]:null;
  if(field?.type==="choice"&&!field.enabledWhen&&field.choices.every(c=>c.preview)){
    return <fieldset className={styles.picker} disabled={readOnly}><legend>{field.label}</legend>
      <div>{field.choices.map(c=><button type="button" key={c.value} aria-pressed={rules[field.key]===c.value}
        onClick={()=>update(field.key,c.value)} style={{backgroundImage:`url(${c.preview})`}}>
        <strong>{c.label}</strong><span>{c.caption}</span>
      </button>)}</div>{schema.description&&<p>{schema.description}</p>}</fieldset>;
  }
  return <details className="rules-disclosure"><summary>Luật trận đấu <span>{readOnly ? "Xem cấu hình" : "Tùy chỉnh"}</span></summary><fieldset className="room-rules" disabled={readOnly}>
    <legend>Luật trận đấu{readOnly ? " · Chủ phòng đã chọn" : ""}</legend>
    {schema.fields.map((field) => {
      if (field.enabledWhen && rules[field.enabledWhen.key] !== field.enabledWhen.value) return null;
      const inputId = `${id}-${field.key}`;
      if (field.type === "order") {
        const order = rules[field.key] as string[];
        return <div className="field" key={field.key}><span id={inputId}>{field.label}</span>
          <ol aria-labelledby={inputId}>{order.map((item, index) => {
            const label = field.choices.find((choice) => choice.value === item)?.label ?? item;
            return <li key={item}>{label}{!readOnly && index > 0 && <>
              {" "}<button type="button" className="text-button" aria-label={`Tăng ưu tiên ${label}`} onClick={() => {
                const next = [...order];
                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                update(field.key, next);
              }}>↑</button>
            </>}</li>;
          })}</ol>
        </div>;
      }
      if (field.type === "multi") {
        const selected = rules[field.key] as string[];
        return <details key={field.key}><summary>{field.label} · {selected.length}/{field.choices.length}</summary>{field.choices.map((choice) => <label className="rule-checkbox" key={choice.value}><input type="checkbox" checked={selected.includes(choice.value)} onChange={(e) => update(field.key, e.target.checked ? [...selected, choice.value] : selected.filter((v) => v !== choice.value))} /> {choice.label}</label>)}</details>;
      }
      if (field.type === "choice") return <div className="field rule-choice" key={field.key}><span id={inputId}>{field.label}</span><div className="rule-segments" role="group" aria-labelledby={inputId}>{field.choices.map((choice) => <button type="button" key={choice.value} aria-pressed={rules[field.key] === choice.value} onClick={() => update(field.key, choice.value)}>{choice.label}</button>)}</div></div>;
      const number = Number(rules[field.key]);
      return <div className="field" key={field.key}><label htmlFor={inputId}>{field.label}{field.unit ? ` (${field.unit})` : ""}</label>
        {field.unlimited && <label className="rule-checkbox"><input type="checkbox" checked={number === 0} onChange={(e) => update(field.key, e.target.checked ? 0 : field.min)} /> {field.unlimited}</label>}
        {(!field.unlimited || number !== 0) && <input key={number} id={inputId} type="number" min={field.min} max={field.max} step={field.step} disabled={readOnly} defaultValue={number} onBlur={(e) => { if (e.target.value !== "") update(field.key, Number(e.target.value)); else e.target.value = String(number); }} />}
      </div>;
    })}
    {schema.description && <p>{schema.description}</p>}
  </fieldset></details>;
}
