import { useEffect, useRef, useState } from "react";
import { Icon } from "../Store";
import { localPreview } from "../lib/catalog";
import { photoReference } from "../lib/productPhotos";
import { palette } from "../lib/variants";
import { compress, image, uploadPhoto } from "./inventory";

export function photoSrc(photo) {
  return photo.preview || image(photo.path);
}
export async function savePhotos(photos, colours, progress) {
  const paths = [];
  for (const [index, photo] of photos.entries()) {
    if (!photo.path) {
      progress("Saving photo " + (index + 1) + " of " + photos.length + "…");
      // Reuse a completed upload if the product save needs to be retried.
      photo.path = await uploadPhoto(photo.file);
    }
    paths.push(
      photoReference(
        photo.path,
        colours.includes(photo.colour) ? photo.colour : "",
      ),
    );
  }
  return paths;
}

export function Photos({
  photos,
  colours,
  chooseColours,
  change,
  busy,
  working,
}) {
  const urls = useRef(new Set());
  const [error, setError] = useState("");
  const [undo, remember] = useState(null);
  const [hover, setHover] = useState(false);
  const missing = colours.filter(
    (c) => !photos.some((photo) => photo.colour === c),
  );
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
  function assign(index, colour) {
    apply(
      photos.map((photo, i) => {
        if (i === index) return { ...photo, colour };
        if (colour && photo.colour === colour) return { ...photo, colour: "" };
        return photo;
      }),
    );
  }
  async function prepare(files, replace, colour = "") {
    if (!files.length || busy) return;
    setError("");
    const next = [...photos];
    try {
      for (const [i, file] of files.entries()) {
        working("Preparing photo " + (i + 1) + " of " + files.length + "…");
        const blob = await compress(file);
        const preview = URL.createObjectURL(blob);
        urls.current.add(preview);
        const photo = {
          preview,
          file: blob,
          colour: next[replace]?.colour ?? colour,
        };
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
  const fileControl = (index, colour) => (
    <input
      type="file"
      accept="image/png,image/jpeg,image/webp"
      multiple={index == null && !colour}
      aria-label={
        colour
          ? "Add photo for " + colour
          : index == null
            ? "Add photos"
            : "Replace photo " + (index + 1)
      }
      onChange={(e) => {
        const files = Array.from(e.target.files);
        e.target.value = "";
        prepare(files, index, colour);
      }}
    />
  );
  return (
    <>
      <div className="colourAssignments">
        <div className="assignmentTitle">
          <strong>Colour photos</strong>
          {colours.length > 0 && (
            <span aria-live="polite">
              {colours.length - missing.length} of {colours.length} linked
            </span>
          )}
        </div>
        {colours.length ? (
          <>
            <small>
              Add a photo for each colour or choose a colour under an existing
              photo. Each colour links to one photo.
            </small>
            {missing.length > 0 && (
              <div className="missingShades">
                {missing.map((colour) => (
                  <label key={colour}>
                    <i
                      className="shade"
                      style={{
                        backgroundColor:
                          palette[colour.toLowerCase()] || colour,
                      }}
                    />
                    {colour} <Icon name="plus" />
                    {fileControl(null, colour)}
                  </label>
                ))}
              </div>
            )}
          </>
        ) : (
          <button type="button" onClick={chooseColours}>
            Choose product colours <Icon name="arrow" />
          </button>
        )}
      </div>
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
              {colours.length > 0 && (
                <label className="photoColour">
                  Photo colour
                  <select
                    aria-label={"Colour for photo " + (i + 1)}
                    value={colours.includes(photo.colour) ? photo.colour : ""}
                    onChange={(e) => assign(i, e.target.value)}
                  >
                    <option value="">General photo</option>
                    {colours.map((c) => {
                      const other = photos.findIndex(
                        (item) => item.colour === c,
                      );
                      return (
                        <option key={c} value={c}>
                          {c}
                          {other >= 0 && other !== i
                            ? " (move from photo " + (other + 1) + ")"
                            : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}
              {photo.colour && !colours.includes(photo.colour) && (
                <small>
                  {photo.colour} has no available sizes. This will save as a
                  general photo.
                </small>
              )}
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
