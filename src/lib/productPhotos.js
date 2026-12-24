// Store the optional colour as a fragment on the existing image reference.
// Only the unmodified path is passed to storage, even after colour changes.
const marker = "#aa-colour=";

export function photoReference(path, colour) {
  return colour ? path + marker + encodeURIComponent(colour) : path;
}

export function readPhoto(ref) {
  const index = ref.lastIndexOf(marker);
  if (index > 0) {
    try {
      return {
        path: ref.slice(0, index),
        colour: decodeURIComponent(ref.slice(index + marker.length)),
      };
    } catch {
      // A malformed tag should not stop the rest of the gallery from loading.
      return { path: ref.slice(0, index), colour: "" };
    }
  }
  return { path: ref, colour: "" };
}

export function productPhotos(p) {
  // Older practice catalogues and the bundled styles use a colour-to-path map.
  const original = Object.entries(p.colourPhotos || {});
  return (p.images || []).map((ref) => {
    const photo = readPhoto(ref);
    if (!photo.colour && original.length)
      photo.colour = original.find(([, path]) => path === ref)?.[0] || "";
    return photo;
  });
}

export function resolveGallery(p, url = (path) => path) {
  const photos = productPhotos(p);
  return {
    ...p,
    images: photos.map((photo) => url(photo.path)),
    photoColours: photos.map((photo) => photo.colour),
  };
}

export function photoIndex(p, colour) {
  if (!colour) return 0;
  const match = p.photoColours.indexOf(colour);
  // For an unmapped colour prefer a general photo over a different shade.
  return match >= 0 ? match : Math.max(0, p.photoColours.indexOf(""));
}
