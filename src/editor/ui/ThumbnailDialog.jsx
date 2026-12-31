import { useEffect, useRef, useState } from "react";
import Dialog from "./Dialog.jsx";
import { Check, Color, FileButton, Select, Slider } from "./fields.jsx";
import { drawText } from "../engine/drawText.js";
import { createItem, formatOf, projectLength } from "../engine/model.js";
import { FONTS } from "../engine/presets.js";
import { downloadBlob, fileStamp } from "../../lib/utils.js";
import { STR } from "../../strings.js";

const SIZES = {
  youtube: [["1280x720", "YouTube thumbnail 1280x720"]],
  instagram: [["1080x1920", STR.thumbnailDialog.reelCover1080x1920], ["1080x1440", STR.thumbnailDialog.profileGrid341080x1440], ["1080x1080", STR.thumbnailDialog.square1080x1080]],
};

/** YouTube thumbnail or Instagram cover: a frame or an image, moved and zoomed, with text. */
export default function ThumbnailDialog({ project, player, startTime, onClose, onError }) {
  const canvasRef = useRef(null);
  const [size, setSize] = useState(SIZES[project.mode][0][0]);
  const [time, setTime] = useState(startTime);
  const [picture, setPicture] = useState(null);
  const [isUpload, setIsUpload] = useState(false);
  const [view, setView] = useState({ zoom: 1, x: 50, y: 50 });
  const [text, setText] = useState({ text: "", font: "Impact", size: 0.16, color: "#ffffff", outlineWidth: 12, outlineColor: "#000000", box: 0, boxColor: "#c4002b", x: 50, y: 80 });
  const [type, setType] = useState("jpeg");
  const [width, height] = size.split("x").map(Number);
  const isYouTube = project.mode === "youtube";

  useEffect(() => {
    if (isUpload) return;
    let isLatest = true;
    const id = setTimeout(async () => {
      try {
        const { width: w, height: h } = formatOf(project);
        const still = await player.still(time, w, h);
        if (isLatest) setPicture(still);
      } catch (err) {
        onError(err.message);
      }
    }, 150);
    return () => {
      isLatest = false;
      clearTimeout(id);
    };
  }, [time, isUpload, player, project, onError]);

  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    if (picture) {
      const scale = Math.max(width / picture.width, height / picture.height) * view.zoom;
      const [w, h] = [picture.width * scale, picture.height * scale];
      ctx.drawImage(picture, ((width - w) * view.x) / 100, ((height - h) * view.y) / 100, w, h);
    }
    if (!text.text) return;
    ctx.save();
    ctx.translate((text.x / 100) * width, (text.y / 100) * height);
    drawText(ctx, createItem("text", { ...text, animIn: "none", animOut: "none", duration: 10 }), width * 0.92, Math.min(width, height), 5);
    ctx.restore();
  }, [picture, view, text, width, height]);

  const save = () => canvasRef.current.toBlob((blob) => {
    downloadBlob(blob, `${isYouTube ? "thumbnail" : "cover"}-${size}-${fileStamp()}.${type === "png" ? "png" : "jpg"}`);
    if (isYouTube && blob.size > 2e6) onError(STR.thumbnailDialog.thisThumbnailIsOver2);
  }, `image/${type}`, 0.92);
  const change = (patch) => setText((old) => ({ ...old, ...patch }));

  return (
    <Dialog title={isYouTube ? STR.common.thumbnail : STR.common.coverImage} onClose={onClose}>
      <div className="thumb-layout">
        <canvas ref={canvasRef} width={width} height={height} role="img" aria-label={STR.thumbnailDialog.thumbnailPreview} />
        <div>
          <Select label={STR.common.size} value={size} options={SIZES[project.mode]} onChange={setSize} />
          {!isUpload && <Slider label={STR.thumbnailDialog.frame} unit="s" value={time} min={0} max={Math.max(0.1, projectLength(project) - 0.05)} step={0.1} onChange={setTime} />}
          <div className="setting-row">
            <FileButton label={STR.thumbnailDialog.useAnImage} accept="image/*" onFiles={async ([file]) => { try { setPicture(await createImageBitmap(file)); setIsUpload(true); } catch { onError(STR.thumbnailDialog.thisImageCouldNotBe); } }} />
            {isUpload && <button className="btn small" type="button" onClick={() => setIsUpload(false)}>{STR.thumbnailDialog.useAVideoFrame}</button>}
          </div>
          <Slider label={STR.thumbnailDialog.zoom} unit="x" value={view.zoom} min={1} max={4} step={0.05} onChange={(zoom) => setView({ ...view, zoom })} />
          <Slider label={STR.thumbnailDialog.cropLeftToRight} unit="%" value={view.x} min={0} max={100} onChange={(x) => setView({ ...view, x })} />
          <Slider label={STR.thumbnailDialog.cropTopToBottom} unit="%" value={view.y} min={0} max={100} onChange={(y) => setView({ ...view, y })} />
          <label className="field">{STR.common.text}<textarea rows="2" value={text.text} onChange={(e) => change({ text: e.target.value })} /></label>
          <Select label={STR.common.font} value={text.font} options={FONTS} onChange={(font) => change({ font })} />
          <Slider label={STR.thumbnailDialog.textSize} value={Math.round(text.size * 100)} min={4} max={40} onChange={(v) => change({ size: v / 100 })} />
          <Slider label={STR.thumbnailDialog.textLeftToRight} unit="%" value={text.x} min={0} max={100} onChange={(x) => change({ x })} />
          <Slider label={STR.thumbnailDialog.textTopToBottom} unit="%" value={text.y} min={0} max={100} onChange={(y) => change({ y })} />
          <Color label={STR.thumbnailDialog.textColor} value={text.color} onChange={(color) => change({ color })} />
          <Color label={STR.common.outlineColor} value={text.outlineColor} onChange={(outlineColor) => change({ outlineColor })} />
          <Check label={STR.thumbnailDialog.coloredBoxBehindTheText} checked={text.box > 0} onChange={(on) => change({ box: on ? 100 : 0 })} />
          {text.box > 0 && <Color label={STR.common.boxColor} value={text.boxColor} onChange={(boxColor) => change({ boxColor })} />}
          <Select label={STR.thumbnailDialog.fileType} value={type} options={[["jpeg", "JPG"], ["png", "PNG"]]} onChange={setType} />
        </div>
      </div>
      <footer><button className="btn primary" type="button" disabled={!picture} onClick={save}>{STR.thumbnailDialog.saveImage}</button></footer>
    </Dialog>
  );
}
