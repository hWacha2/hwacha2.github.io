"""
Генерация лёгких превью для архива (арты, мемы и видео).

Запуск:  python scripts/archive-thumbs.py [--force] [--videos]
         (или npm run thumbs, npm run thumbs:videos)

Что делает:
  public/arts/<файл>   -> public/arts/thumbs/<имя>.webp   (до 640 px по ширине)
  public/memes/<файл>  -> public/memes/thumbs/<имя>.webp  (до 640 px по ширине)
  public/videos/<файл> -> public/videos/thumbs/<имя>.webp  (статичный кадр, до 480 px)
                          public/videos/thumbs/<имя>.webm  (короткое беззвучное превью)

Оригиналы в public/arts, public/memes и public/videos не изменяются и
показываются в модалке в полном качестве. Превью используется только в сетке
на странице /archive. Повторный запуск обновляет только новые/изменённые
файлы (если не указан --force). Удалённые из архива файлы автоматически
убираются и из папок thumbs.
"""

import os
import sys
from pathlib import Path

os.environ.setdefault("OPENCV_LOG_LEVEL", "ERROR")

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ARCHIVE_DIRS = ("arts", "memes")
VIDEO_DIR = "videos"
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
VIDEO_EXT = {".mp4", ".webm", ".mov"}

FORCE = "--force" in sys.argv
VIDEOS_ONLY = "--videos" in sys.argv

THUMB_WIDTH = 640
THUMB_QUALITY = 76

# Видео: статичная WebP-картинка + очень лёгкое анимированное WebM-превью
VIDEO_THUMB_MAX_SIDE = 480
VIDEO_THUMB_QUALITY = 72
VIDEO_PREVIEW_MAX_SIDE = 320
VIDEO_PREVIEW_FPS = 10
VIDEO_PREVIEW_DURATION = 2.0


def source_files(directory: Path, extensions):
    if not directory.exists():
        return []
    return sorted(
        path for path in directory.iterdir()
        if path.is_file() and path.suffix.lower() in extensions
    )


def make_thumb(src: Path, dst: Path):
    if dst.exists() and not FORCE and dst.stat().st_mtime >= src.stat().st_mtime:
        return None

    dst.parent.mkdir(parents=True, exist_ok=True)

    with Image.open(src) as img:
        img = ImageOps.exif_transpose(img)
        if getattr(img, "is_animated", False):
            img.seek(0)

        has_alpha = img.mode in ("RGBA", "LA") or (
            img.mode == "P" and "transparency" in img.info
        )
        img = img.convert("RGBA" if has_alpha else "RGB")

        if img.width > THUMB_WIDTH:
            height = max(1, round(img.height * THUMB_WIDTH / img.width))
            img = img.resize((THUMB_WIDTH, height), Image.LANCZOS)

        img.save(dst, "WEBP", quality=THUMB_QUALITY, method=6)

    return src.stat().st_size, dst.stat().st_size


def fit_size(width: int, height: int, max_side: int):
    scale = min(1.0, max_side / max(width, height))
    # Чётные размеры нужны кодекам WebM
    return max(2, int(round(width * scale / 2)) * 2), max(2, int(round(height * scale / 2)) * 2)


def video_preview_paths(src: Path, thumb_dir: Path):
    return thumb_dir / f"{src.stem}.webp", thumb_dir / f"{src.stem}.webm"


def save_video_webp(frame, dst: Path):
    import cv2

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    img = Image.fromarray(rgb)
    width, height = fit_size(img.width, img.height, VIDEO_THUMB_MAX_SIDE)
    if (width, height) != img.size:
        img = img.resize((width, height), Image.LANCZOS)
    img.save(dst, "WEBP", quality=VIDEO_THUMB_QUALITY, method=6)


def write_video_webm(cap, start_index: int, fps: float, dst: Path, frame_w: int, frame_h: int):
    import cv2

    step = max(1, int(round(fps / VIDEO_PREVIEW_FPS)))
    out_fps = fps / step
    width, height = fit_size(frame_w, frame_h, VIDEO_PREVIEW_MAX_SIDE)
    writer = cv2.VideoWriter(
        str(dst),
        cv2.VideoWriter_fourcc(*"VP90"),
        out_fps,
        (width, height),
    )
    if not writer.isOpened():
        raise RuntimeError("не удалось открыть WebM-кодировщик (VP9)")

    cap.set(cv2.CAP_PROP_POS_FRAMES, start_index)
    written = 0
    read_index = 0
    needed = max(1, int(round(out_fps * VIDEO_PREVIEW_DURATION)))
    try:
        while written < needed:
            ok, frame = cap.read()
            if not ok:
                break
            if read_index % step == 0:
                if (frame.shape[1], frame.shape[0]) != (width, height):
                    frame = cv2.resize(frame, (width, height), interpolation=cv2.INTER_AREA)
                writer.write(frame)
                written += 1
            read_index += 1
    finally:
        writer.release()
    if written == 0:
        raise RuntimeError("в видео не найдено подходящих кадров")


def make_video_previews(src: Path, dst_webp: Path, dst_webm: Path):
    if (
        dst_webp.exists()
        and dst_webm.exists()
        and not FORCE
        and min(dst_webp.stat().st_mtime, dst_webm.stat().st_mtime) >= src.stat().st_mtime
    ):
        return None

    import cv2

    dst_webp.parent.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(str(src))
    if not cap.isOpened():
        cap.release()
        raise RuntimeError("не удалось открыть видео")

    try:
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        if fps <= 0:
            fps = 30.0
        total = int(round(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        if width <= 0 or height <= 0:
            raise RuntimeError("не удалось определить размеры видео")

        # Кадр для статичного превью и старт анимации — чуть дальше начала,
        # чтобы не попасть на чёрный/пустой первый кадр.
        duration = total / fps if total > 0 else 0
        target_time = min(1.0, max(0.1, duration * 0.1))
        start_index = int(round(target_time * fps))
        if total > 0:
            start_index = min(start_index, max(0, total - 1))

        cap.set(cv2.CAP_PROP_POS_FRAMES, start_index)
        ok, frame = cap.read()
        if not ok or frame is None:
            # Если seek не сработал — берём первый доступный кадр
            start_index = 0
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            ok, frame = cap.read()
        if not ok or frame is None:
            raise RuntimeError("не удалось прочитать кадр видео")

        save_video_webp(frame, dst_webp)
        write_video_webm(cap, start_index, fps, dst_webm, width, height)
    finally:
        cap.release()

    return src.stat().st_size, dst_webp.stat().st_size, dst_webm.stat().st_size


def clean_stale(thumb_dir: Path, stems, suffixes):
    if not thumb_dir.exists():
        return
    for thumb in thumb_dir.iterdir():
        if not thumb.is_file() or thumb.suffix.lower() not in suffixes:
            continue
        if thumb.stem not in stems:
            thumb.unlink()
            print(f"Удалено устаревшее превью: {thumb.relative_to(PUBLIC)}")


def run_images():
    total_before = 0
    total_after = 0
    done = 0
    skipped = 0
    errors = 0

    for name in ARCHIVE_DIRS:
        src_dir = PUBLIC / name
        thumb_dir = src_dir / "thumbs"
        sources = source_files(src_dir, IMAGE_EXT)
        stems = {path.stem for path in sources}

        for src in sources:
            dst = thumb_dir / f"{src.stem}.webp"
            try:
                result = make_thumb(src, dst)
            except Exception as error:  # noqa: BLE001 — не роняем пачку из-за одного файла
                errors += 1
                print(f"Ошибка: {src.relative_to(PUBLIC)}: {error}")
                continue

            if result is None:
                skipped += 1
                continue

            before, after = result
            total_before += before
            total_after += after
            done += 1

        clean_stale(thumb_dir, stems, {".webp"})

    return done, skipped, errors, total_before, total_after


def run_videos():
    src_dir = PUBLIC / VIDEO_DIR
    thumb_dir = src_dir / "thumbs"
    sources = source_files(src_dir, VIDEO_EXT)
    stems = {path.stem for path in sources}
    done = 0
    skipped = 0
    errors = 0
    total_webp = 0
    total_webm = 0
    total_source = 0

    for src in sources:
        dst_webp, dst_webm = video_preview_paths(src, thumb_dir)
        try:
            result = make_video_previews(src, dst_webp, dst_webm)
        except Exception as error:  # noqa: BLE001 — не роняем пачку из-за одного файла
            errors += 1
            print(f"Ошибка: {src.relative_to(PUBLIC)}: {error}")
            continue

        if result is None:
            skipped += 1
            continue

        before, after_webp, after_webm = result
        total_source += before
        total_webp += after_webp
        total_webm += after_webm
        done += 1

    clean_stale(thumb_dir, stems, {".webp", ".webm"})
    return done, skipped, errors, total_source, total_webp, total_webm


def run():
    img_done = img_skipped = img_errors = 0
    img_before = img_after = 0
    vid_done = vid_skipped = vid_errors = 0
    vid_source = vid_webp = vid_webm = 0

    if not VIDEOS_ONLY:
        img_done, img_skipped, img_errors, img_before, img_after = run_images()
    vid_done, vid_skipped, vid_errors, vid_source, vid_webp, vid_webm = run_videos()

    if img_done == 0 and vid_done == 0:
        print(
            f"Нечего обновлять (картинок пропущено {img_skipped}, "
            f"видео пропущено {vid_skipped}). Используйте --force для пересборки."
        )
        return

    if not VIDEOS_ONLY:
        print(
            f"Картинки: {img_done} превью (пропущено {img_skipped}, ошибок {img_errors}), "
            f"{img_before / 1024 / 1024:.1f} MB -> {img_after / 1024 / 1024:.1f} MB"
        )
    print(
        f"Видео: {vid_done} превью (пропущено {vid_skipped}, ошибок {vid_errors}), "
        f"{vid_source / 1024 / 1024:.1f} MB -> WebP {vid_webp / 1024:.0f} KB + "
        f"WebM {vid_webm / 1024:.0f} KB"
    )


if __name__ == "__main__":
    run()
