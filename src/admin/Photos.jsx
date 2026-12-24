import { useEffect, useRef, useState } from "react";
import { Icon } from "../Store";
import { localPreview } from "../lib/catalog";
import { compress, image, uploadPhoto } from "./inventory";

export function photoSrc(photo) {
  return photo.preview || image(photo.path);
}
export async function savePhotos(photos, progress) {
  const paths = [];
  for (const [index, photo] of photos.entries()) {
    if (!photo.path) {
      progress("Saving photo " + (index + 1) + " of " + photos.length + "…");
      // Reuse a completed upload if the product save needs to be retried.
      photo.path = await uploadPhoto(photo.file);
    }
    paths.push(photo.path);
  }
  return paths;
}

export function Photos({ photos, change, busy, working }) {
  const urls = useRef(new Set());
  const [error, setError] = useState("");
  const [undo, remember] = useState(null);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    const created = urls.current;
    return () => {
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, []);
  function apply(next) {
    remember(photos);
    change(next);
    setError("");
  }
  function move(i, to) {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(i, 1));
    apply(next);
  }
  async function prepare(files, replace) {
    if (!files.length || busy) return;
    setError("");
    const next = [...photos];
    try {
      for (const [i, file] of files.entries()) {
        working("Preparing photo " + (i + 1) + " of " + files.length + "…");
        const blob = await compress(file);
        const preview = URL.createObjectURL(blob);
        urls.current.add(preview);
        const photo = { preview, file: blob };
        if (replace == null) next.push(photo);
        else next[replace] = photo;
      }
      apply(next);
    } catch (e) {
      setError(e.message + " Photos were not changed.");
    } finally {
      working("");
    }
  }
  const fileControl = (index) => (
    <input
      type="file"
      accept="image/png,image/jpeg,image/webp"
      multiple={index == null}
      aria-label={index == null ? "Add photos" : "Replace photo " + (index + 1)}
      onChange={(e) => {
        const files = Array.from(e.target.files);
        e.target.value = "";
        prepare(files, index);
      }}
    />
  );
  return (
    <>
      <label
        className={"dropPhotos" + (hover ? " dragOver" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          setHover(true);
        }}
        onDragLeave={() => setHover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setHover(false);
          prepare(Array.from(e.dataTransfer.files));
        }}
      >
        <Icon name="plus" />
        <span>Add photos</span>
        <small>Tap to choose or drop JPG, PNG or WebP files here</small>
        {fileControl()}
      </label>
      <small>
        The cover appears first in the shop.{" "}
        {localPreview
          ? "Practice photos stay in this browser."
          : "Photos become public when you save, even for hidden products."}
      </small>
      {error && <p role="alert">{error}</p>}
      {photos.length > 0 && (
        <div className="photoTiles">
          {photos.map((photo, i) => (
            <div className="photoTile" key={i}>
              <img src={photoSrc(photo)} alt={"Product photo " + (i + 1)} />
              <div className="tileActions">
                {i === 0 ? (
                  <span>
                    <Icon name="check" />
                    Cover
                  </span>
                ) : (
                  <button type="button" onClick={() => move(i, 0)}>
                    Set cover
                  </button>
                )}
                <label className="replacePhoto">Replace{fileControl(i)}</label>
                <div>
                  <button
                    type="button"
                    aria-label={"Move photo " + (i + 1) + " earlier"}
                    disabled={!i}
                    onClick={() => move(i, i - 1)}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    aria-label={"Move photo " + (i + 1) + " later"}
                    disabled={i === photos.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    →
                  </button>
                  <button
                    className="danger"
                    type="button"
                    aria-label={"Remove photo " + (i + 1)}
                    onClick={() => apply(photos.filter((_, j) => i !== j))}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {undo && (
        <button
          type="button"
          className="undoPhoto"
          onClick={() => {
            change(undo);
            remember(null);
            setError("");
          }}
        >
          Undo last photo change
        </button>
      )}
    </>
  );
}
