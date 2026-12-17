---
name: reference-to-threejs
description: Build editable 3D characters from visual references and review their actual multi-view renders in Three.js or Blender.
---

# Reference-driven character modeling

Keep source files, reference images and render passes in the user's chosen directory.
Read the reference and establish silhouette, eye spacing, head size, neck length and
leg proportions before adding surface detail. Render both profiles as well as the
reference angle. Record each failed pass before continuing.

## Observed deer failures

For a clothed hunter, inspect the back and profile before export. The first
hat had a vertical slit because its tilt remained at the apex. Fade the tilt
with ring radius. Taper the upper trousers inside the tunic and check the
outfit during a stride as well as at rest.

The first Blender test repeated the earlier Three.js problems with stacked eyeballs,
disconnected fur clumps and raised coat spots. Blender availability alone did not
improve the model. Use continuous face topology and fitted orbital openings. Paint
spots on the surface. Keep fur rooted in the actual skin and follow its growth direction.

The second Blender pass still showed uneven shoulder joins, stiff eyes and tubular
chest clumps. Smooth the joined geometry, inspect the bare silhouette and check the
resulting material response under the final lighting. Rendering at higher resolution
cannot establish likeness. Do not label a draft high quality before inspecting it.

Save intermediate blend files. Report remaining visible defects and separate successful
execution of Blender from successful reconstruction of the image.

The third Blender test left the iris in front of a shrunken globe and the feet
above the floor. Use one curved surface for iris, pupil and sclera, with a shared
eyelid boundary. Model the sole on the ground plane. The first rebuilt proof
showed rectangular coat boundaries and oversized spots. Judge markings on the
curved flank and blend the underside by distance to the belly centerline.
In the second proof the ear rim read as a painted ring. Offset the inner
boundary and deepen the cup. Check mirrored eye normals with the radial
parameter order, and inspect ruff overlap and tail markings in profile.
Pass three clipped antler tips in secondary views and the nose barely met the muzzle. Frame each view independently. Check nose overlap and eyelid slope from both sides, and keep contact shading on bright floors.
Pass four produced a cusp on the cream edge of the tail. Apply tuft variation along the section normal so the longitudinal parameter stays monotonic. Check the back silhouette in profile.
The VS Code preview exposed a blunt cone. Trace the rising tip and shorter
lower tufts in profile, then inspect the continuous mesh from both sides.
The cream underside must follow the curvature of the coat.
Deep grooves made the first curved brush look segmented. Keep channels
shallow and inspect the shaded side as well as the lit side.
When exporting for a single-sided renderer, test both eye caps from outside.
Cycles hid inward winding. Check muzzle height during grazing after skinning.
