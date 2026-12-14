import styles from "./map-picker.module.css";
import RoomRulesEditor from "@/components/RoomRulesEditor";
import type { ComponentProps } from "react";

// Keep the illustrated map picker visible above the collapsible timers.
export default function RulesEditor(
  props: ComponentProps<typeof RoomRulesEditor>,
) {
  const { fields, normalize } = props.schema;
  return (
    <div className={styles.maps}>
      <RoomRulesEditor
        {...props}
        schema={{ normalize, fields: fields.filter((f) => f.key === "map") }}
      />
      <RoomRulesEditor
        {...props}
        schema={{ normalize, fields: fields.filter((f) => f.key !== "map") }}
      />
    </div>
  );
}
