"use client";

import { Check, Fire, HandPalm } from "@phosphor-icons/react";
import type { GameClientModule } from "@/core/game/client";
import { getCourse } from "../../logic/maps";
import { COURSES, DIFFICULTIES, normalizeSchemaRules, parseRoomRules } from "../../logic/settings";
import type { CourseData, CourseId, Difficulty } from "../../logic/types";
import s from "./course-picker.module.css";

/** Stylized vector landscape thumbnails matching each 3D river biome */
function CourseArt({ theme }: { theme: CourseData["theme"] }) {
  if (theme === "jungle") {
    return (
      <svg className={s.thumbArt} viewBox="0 0 220 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="ft-j-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4eb3f7" />
            <stop offset="100%" stopColor="#d8f4ff" />
          </linearGradient>
        </defs>
        <rect width="220" height="96" fill="url(#ft-j-sky)" />
        {/* Fluffy clouds */}
        <g fill="#ffffff" opacity="0.92">
          <ellipse cx="42" cy="22" rx="18" ry="8" />
          <ellipse cx="55" cy="18" rx="14" ry="8" />
          <ellipse cx="164" cy="20" rx="22" ry="8" />
          <ellipse cx="178" cy="16" rx="13" ry="7" />
        </g>
        {/* Distant tropical mountains */}
        <path d="M-10 56 Q35 20 82 54 T165 48 T230 56 L230 96 L-10 96 Z" fill="#6ab586" />
        <path d="M-10 64 Q55 38 115 62 T230 58 L230 96 L-10 96 Z" fill="#7fc25f" />
        {/* Curving turquoise river */}
        <path d="M128 48 C100 58, 152 68, 92 96 L154 96 C188 70, 134 58, 146 48 Z" fill="#23b9d6" />
        <path d="M132 52 C112 60, 150 70, 110 96" stroke="#c8f8ff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.65" />
        {/* Palm silhouette & red mushroom */}
        <path d="M36 74 Q42 52 50 40" stroke="#85532f" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <g fill="#35a147">
          <ellipse cx="42" cy="39" rx="13" ry="4" transform="rotate(-20 42 39)" />
          <ellipse cx="58" cy="40" rx="13" ry="4" transform="rotate(22 58 40)" />
          <ellipse cx="51" cy="34" rx="12" ry="4" transform="rotate(-5 51 34)" />
        </g>
        <rect x="176" y="70" width="8" height="10" rx="3" fill="#fff3dc" />
        <path d="M167 72 Q180 56 193 72 Z" fill="#ee3f52" />
        <circle cx="176" cy="66" r="2.2" fill="#fff3dc" />
        <circle cx="185" cy="67" r="2" fill="#fff3dc" />
      </svg>
    );
  }
  if (theme === "mill") {
    return (
      <svg className={s.thumbArt} viewBox="0 0 220 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="ft-m-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5ea2e0" />
            <stop offset="100%" stopColor="#e8f0f7" />
          </linearGradient>
        </defs>
        <rect width="220" height="96" fill="url(#ft-m-sky)" />
        <g fill="#ffffff" opacity="0.88">
          <ellipse cx="56" cy="20" rx="20" ry="7" />
          <ellipse cx="152" cy="22" rx="24" ry="8" />
        </g>
        {/* Canyon cliffs & pine ridge */}
        <polygon points="-10,64 28,26 76,58 124,22 178,56 230,30 230,96 -10,96" fill="#7c96a8" />
        <path d="M-10 62 L58 50 L108 66 L168 48 L230 60 L230 96 L-10 96 Z" fill="#8fa064" />
        {/* Winding gorge river */}
        <path d="M108 54 C70 64, 140 74, 80 96 L146 96 C182 74, 114 64, 126 54 Z" fill="#2b9bbd" />
        {/* River windmill tower + rotating sails */}
        <rect x="150" y="44" width="16" height="24" rx="3" fill="#9ea6b0" />
        <polygon points="146,45 158,32 170,45" fill="#c94b3a" />
        <g stroke="#d9822b" strokeWidth="3.5" strokeLinecap="round">
          <line x1="142" y1="44" x2="174" y2="62" />
          <line x1="174" y1="44" x2="142" y2="62" />
        </g>
        {/* Pine tree on left bank */}
        <polygon points="34,54 22,74 46,74" fill="#3b7a4f" />
        <polygon points="34,44 25,62 43,62" fill="#4c915e" />
      </svg>
    );
  }
  return (
    <svg className={s.thumbArt} viewBox="0 0 220 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ft-v-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#522c4f" />
          <stop offset="65%" stopColor="#bd5755" />
          <stop offset="100%" stopColor="#f5ae76" />
        </linearGradient>
      </defs>
      <rect width="220" height="96" fill="url(#ft-v-sky)" />
      {/* Sunset clouds */}
      <g fill="#ffd4b3" opacity="0.72">
        <ellipse cx="48" cy="20" rx="22" ry="7" />
        <ellipse cx="172" cy="18" rx="20" ry="7" />
      </g>
      {/* Volcano cones with glowing crater */}
      <polygon points="10,64 58,20 108,64" fill="#5e3a46" />
      <polygon points="118,64 166,18 214,64" fill="#4f2f3b" />
      <ellipse cx="166" cy="22" rx="11" ry="4" fill="#ff6d1f" />
      <rect y="58" width="220" height="38" fill="#573d42" />
      {/* Dark river lined with glowing molten lava banks */}
      <path d="M98 58 C66 68, 142 76, 78 96 L150 96 C190 76, 118 68, 130 58 Z" fill="#ff5a14" />
      <path d="M104 58 C78 68, 138 76, 88 96 L140 96 C176 76, 116 68, 124 58 Z" fill="#1e6f8c" />
      {/* Cute croc silhouette peeking out */}
      <ellipse cx="116" cy="80" rx="13" ry="5" fill="#2ea853" />
      <circle cx="111" cy="75" r="2.6" fill="#fef08a" />
      <circle cx="119" cy="75" r="2.6" fill="#fef08a" />
    </svg>
  );
}

export const CoursePicker: NonNullable<GameClientModule<unknown>["RulesEditor"]> = ({
  value,
  readOnly,
  onChange,
}) => {
  const rules = parseRoomRules(value);

  const emit = (patch: Partial<typeof rules>) => {
    if (readOnly) return;
    onChange(normalizeSchemaRules({ ...rules, ...patch }));
  };

  return (
    <div className={s.wrap} aria-disabled={readOnly || undefined}>
      <div className={s.sectionHeader}>
        <p className={s.sectionTitle}>Chọn tuyến sông</p>
        <span className={s.sectionHint}>3 tuyến siêu dài · 9–10 chặng</span>
      </div>

      <div className={s.courseGrid} role="group" aria-label="Bản đồ sông">
        {COURSES.map((c) => {
          const data = getCourse(c.id as CourseId);
          const selected = rules.course === c.id;
          const level = c.id === "croc-volcano" ? "extreme" : c.id === "mill-gorge" ? "hard" : "normal";
          return (
            <button
              key={c.id}
              type="button"
              className={s.courseCard}
              disabled={readOnly}
              aria-pressed={selected}
              onClick={() => emit({ course: c.id })}
            >
              <span className={s.thumb}>
                <CourseArt theme={data.theme} />
                <span className={s.badge} data-level={level}>
                  {data.difficultyLabel}
                </span>
                {selected && (
                  <i className={s.check} aria-hidden="true">
                    <Check size={13} weight="bold" />
                  </i>
                )}
              </span>
              <span className={s.meta}>
                <strong>{data.name}</strong>
                <small>{data.lengthLabel}</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className={s.rulesRow}>
        <div className={s.ruleBox}>
          <span className={s.ruleLabel}>Độ khó</span>
          <div className={s.pillGroup} role="group" aria-label="Độ khó">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                disabled={readOnly}
                aria-pressed={rules.difficulty === d.id}
                onClick={() => emit({ difficulty: d.id as Difficulty })}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className={s.ruleBox}>
          <span className={s.ruleLabel}>Tương tác hài hước</span>
          <div className={s.pillGroup} role="group" aria-label="Tùy chọn tương tác">
            <button
              type="button"
              disabled={readOnly}
              aria-pressed={rules.syncBonus}
              onClick={() => emit({ syncBonus: !rules.syncBonus })}
            >
              <Fire size={13} weight="fill" style={{ verticalAlign: "-2px", marginRight: 4 }} />
              Đồng nhịp
            </button>
            <button
              type="button"
              disabled={readOnly}
              aria-pressed={rules.slapEnabled}
              onClick={() => emit({ slapEnabled: !rules.slapEnabled })}
            >
              <HandPalm size={13} weight="fill" style={{ verticalAlign: "-2px", marginRight: 4 }} />
              Tát bạn (F)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
