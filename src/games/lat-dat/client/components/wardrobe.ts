import { defaultLook, type Look } from "../../logic/look";

function preset(name: string, background: string, look: Partial<Look>) {
  return { name, background, look: { ...defaultLook(), ...look } };
}

export const outfits = [
  preset("Mầm non", "#d7f4cf", { hat: 7, style: 1, shirt: 2, outfit: 1, face: 5 }),
  preset("Gấu mật", "#ffe6bc", { hat: 5, skin: 1, shirt: 3, pants: 2, face: 4, nose: 2, outfit: 2 }),
  preset("Mèo mơ", "#eee3ff", { hat: 6, shirt: 4, hair: 7, style: 1, face: 3, outfit: 4 }),
  preset("Bé Bông", "#ffdfeb", { hat: 1, skin: 0, face: 1, pants: 0, outfit: 1 }),
  preset("Tí Hon", "#ffe8cf", { hat: 2, shirt: 6, pants: 2, skin: 2, face: 0, style: 1 }),
  preset("Hoàng tử", "#dbe8ff", { hat: 3, shirt: 7, pants: 3, style: 1, hair: 3, outfit: 3, face: 2 }),
  preset("Sóng xanh", "#cff4f6", { hat: 4, shirt: 1, pants: 0, skin: 3, face: 5, outfit: 4 }),
  preset("Kẹo bông", "#ffe2df", { hair: 5, style: 3, shirt: 0, pants: 4, skin: 4, outfit: 5, face: 4 }),
];
