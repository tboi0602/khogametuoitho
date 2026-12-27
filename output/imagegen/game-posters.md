# Poster Vẽ Đoán Từ, Trốn tìm và Giả nai

Bộ ảnh tạo bằng công cụ `image_gen` tích hợp. Mỗi game dùng `public/games/<id>/cover-640.webp` (640 × 480) trên thẻ và `cover-1280.webp` (1280 × 960) trên trang giới thiệu. Hai kích thước được xuất từ ảnh 1448 × 1086 bằng Sharp với chất lượng WebP 84 và effort 5. Vẽ Đoán Từ cũng giữ bản gốc mới ở `public/games/ve-doan-tu/key-art.png` để dùng với `scripts/encode-game-assets.mjs`.

## Phần chung của ba prompt

Mỗi prompt dùng ảnh 1 là `lat-dat/cover-640.webp`. Các đường dẫn ảnh tham chiếu tính từ `public/games/` ở bản `1c5fb7f` trước khi thay poster. Chèn đoạn sau vào vị trí `{style}` trong từng prompt.

```text
This is one finished, full bleed illustrated game poster, landscape 4:3 (target 1536x1152), to display at only 332x249 pixels. Use image 1, the Lật Đật example, ONLY as graphic design reference. Replicate its very legible playful one-line uppercase logo: oversized chunky heavy rounded block letters filled with a pale warm yellow to rich golden-orange vertical gradient, fine dark brown contour, white sticker outline, thick dark cobalt blue 3D extrusion below, at a jaunty subtle 2 degree upward angle. Just below, a smaller royal blue rounded bar with a thin white rim, bold well-spaced white uppercase Vietnamese subtitle. Two small outlined golden sparkle stars as accents. Set this logo centered above the action, total logo block between 9% and 37% down the frame, over scenery, not a separate header. Leave clear air above accents. No overlap with heads. No other titles, no reference game's words or people, no UI, no watermarks, no frame or border. Rich saturated and sunlit stylized 3D game art, distinct large silhouettes and visual storytelling in the lower two-thirds. Keep all important action inside the middle 88% width.
```

## Vẽ Đoán Từ

Ảnh 2 là `ve-doan-tu/cover-640.webp`.

```text
Use case: compositing. Transform image 2, the existing drawing and guessing game's flat doodle cover, into a new premium 3D game poster with its player mascots, with the same typography as image 1. {style}
Exact text, one line each, perfect Vietnamese accents: main title "VẼ ĐOÁN TỪ" (V followed by E with a small wavy tilde above it, Vietnamese Đ with crossbar, acute on Á, horn AND grave accent on Ừ), about 77 percent width. Blue bar subtitle "VẼ HÌNH ĐOÁN CHỮ". Keep this readable. No extra lettering.
The warm, tactile world of a sunny art desk, with a soft powder-blue background with a subtle paw print motif and soft light from upper left, honey-coloured wood at bottom. The lower two-thirds are a character close-up and drawing action as a single clear story. Four adorable small chubby 3D vinyl toy animal friends from the game, no clothing, oversized heads, tiny rounded paws, glossy dark eyes with two sparkles, little pink round cheek blush. On left the large smiling orange tabby kitten mascot with whiskers, forehead stripes, cream muzzle and pink ear interiors has an oversized red pencil gripped in its paw with sharpened tip touching a big white sheet of drawing paper in center foreground. The paper shows one large hand-drawn, slightly imperfect colourful child's doodle of a delicious bowl of steaming noodles with egg and chopsticks like the doodle of image 2, easily readable. The other animals lean over the top edge of that paper to guess: small amused round brown teddy bear at back, mint-green cute frog with eyes on top and a smile, then a larger delighted white bunny with pink-lined ears on the right raising a paw in realization. A single small graphic speech bubble containing just a bold red question mark near the guessing animals. A few colourful chunky crayons, colour swatches and a pink eraser on the desk edges. Appealing warm rim light, soft contact shadows. The kitten and bunny should feel like heroes, all faces and the drawing clearly visible, joyful interaction. Keep design clean with no extra objects cluttering the scene.
```

## Trốn tìm

Ảnh 2–4 lần lượt là `tron-trong-tranh/cover-640.webp`, `tron-trong-tranh/maps/farm.webp` và `tron-trong-tranh/poses.webp`.

```text
Use case: compositing. Remake the old image 2 paint hide-and-seek cover using the actual Indoor Farm setting from image 3 and the exact simple round featureless clay figures of poses in image 4. Image 2 shows the concept of camouflage ONLY. REPLACE its classroom, red figure, hat and water blaster completely. {style}
Text (verbatim, Vietnamese diacritics are essential): "TRỐN TÌM" (Ố has both circumflex and acute, Ì has a grave) about 68% of width; subtitle "TÔ MÀU ĐỂ TRỐN".
Scene: a cheeky near miss, two characters only. In the left foreground a large pure WHITE matte clay seeker with a perfectly smooth spherical blank head, rounded body and limbs, no clothes, no hat, seen from behind in three quarter view taking a step toward the right. He carries a toy paint rifle with a wooden stock splashed in saturated pink, yellow, lime and cyan paint and long narrow dark barrel with brass rings pointing to the right. A couple of bright glossy orange paint droplets. The other player on the right is hiding in plain sight like a chameleon, splayed against a low flat backdrop wall in a comical X pose like image 4, arms up. His smooth head, torso and arms are turquoise exactly matching the turquoise upper wall; his hips and legs are grass-green exactly matching the lower wall with color boundary perfectly aligned. Readable contours through shading and soft cast shadow. One bright orange paint splat on the wall beside him. Make the hider large, clearly visible (45% of picture height). Colorful indoor farm diorama set as in image 3: striped lime turf, vivid teal sky mural with painted green hills, toy red barn with white trim, low wooden fence, a few orange pumpkins, hanging fluffy white cloud props; bright studio sunlight and soft grounding shadows. Keep the farm details small around the edges, focus on the two figures. No real people, eyes, facial features, clothing, hats, extra figures, HUD or reticle.
```

## Giả nai

Ảnh 2 là `mist-herd/cover-640.webp` từ [bản minh họa trước](mist-herd-avatar.md). Ảnh 3 là `mist-herd/oak-vista.webp`.

```text
Use case: compositing. Redesign the existing deer game key art (image 2) into a Vietnamese poster in the same series as image 1. Image 3 is the actual Oak Forest map for low-poly shapes and colour reference. {style}
Text (verbatim, keep all Vietnamese marks, one line each): "GIẢ NAI" with a clear hook above the A in GIẢ, about 61% of image width; subtitle "TRỐN TÌM TRONG RỪNG".
Art direction: recompose the scene in image 2 to bring its memorable characters closer. Keep the exact appealing tan, white-spotted, antlerless baby deer with a cream forelock, big dark shiny eyes and expressive giant ears peeking with a cheeky grin around a dark oak trunk from the bottom right. Make the fawn a striking close-up looking at us. Across a narrow glistening stream to the left, bring the same brown-haired green hooded young hunter MUCH closer so he is easy to read (about 42 percent of poster height), boots, bracers, quiver and curved wooden bow lowered in one hand, other hand shading his eyes searching in the opposite direction. Further back in the middle, a small wooden arched bridge, a grazing decoy deer and a log cabin. Luminous spring sky framed by a sun-dappled faceted golden-green oak canopy behind the title. Green grass, little berries and a few red toadstools. Warm rim light, charming game-like polygon facets, lush and inviting but uncluttered, no UI.
```
