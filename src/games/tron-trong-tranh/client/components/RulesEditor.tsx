import { clock } from "./clock";
import styles from "./map-picker.module.css";
import RoomRulesEditor from "@/components/RoomRulesEditor";
import type { ComponentProps } from "react";

// Keep the illustrated map picker visible above the collapsible timers.
export default function RulesEditor(
  props: ComponentProps<typeof RoomRulesEditor>,
) {
  const { fields, normalize } = props.schema;
  const map = fields.find((f) => f.key === "map");
  const values = normalize(props.value);
  const selected = values.map;
  return (
    <div className={styles.maps}>
      <RoomRulesEditor
        {...props}
        schema={{ normalize, fields: fields.filter((f) => f.key === "map") }}
      />
      {map?.type === "choice" && (
        <p aria-live="polite">
          {map.choices.find((m) => m.value === selected)?.caption}
        </p>
      )}
      <RoomRulesEditor
        {...props}
        schema={{
          normalize,
          fields: fields.filter((f) => f.key !== "map"),
          description: fields
            .filter((f) => f.type === "number")
            .map((f) => f.label + " " + clock(Number(values[f.key])))
            .join(" | "),
        }}
      />
    </div>
  );
}
