"""
Генерация лёгких WebP-превью для архива (мемы и арты).

Запуск:  python scripts/archive-thumbs.py [--force]
         (или npm run thumbs)

Что делает:
  public/arts/<файл>   -> public/arts/thumbs/<имя>.webp   (до 640 px по ширине)
  public/memes/<файл>  -> public/memes/thumbs/<имя>.webp  (до 640 px по ширине)

Оригиналы в public/arts и public/memes не изменяются и показываются в модалке
в полном качестве. Превью используется только в сетке на странице /archive.
Повторный запуск обновляет только новые/изменённые файлы (если не указан --force).
Удалённые из архива файлы автоматически убираются и из папок thumbs.
"""

import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ARCHIVE_DIRS = ("arts", "memes")
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}

FORCE = "--force" in sys.argv

THUMB_WIDTH = 640
THUMB_QUALITY = 76


def source_files(directory: Path):
    if not directory.exists():
        return []
    return sorted(
        path for path in directory.iterdir()
        if path.is_file() and path.suffix.lower() in IMAGE_EXT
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


def run():
    total_before = 0
    total_after = 0
    done = 0
    skipped = 0
    errors = 0

    for name in ARCHIVE_DIRS:
        src_dir = PUBLIC / name
        thumb_dir = src_dir / "thumbs"
        sources = source_files(src_dir)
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

        # Убираем превью файлов, которых больше нет в архиве
        if thumb_dir.exists():
            for thumb in thumb_dir.glob("*.webp"):
                if thumb.stem not in stems:
                    thumb.unlink()
                    print(f"Удалено устаревшее превью: {thumb.relative_to(PUBLIC)}")

    if done == 0:
        print(f"Нечего обновлять (пропущено {skipped}). Используйте --force для пересборки.")
        return

    print(
        f"Готово: {done} превью (пропущено {skipped}, ошибок {errors}), "
        f"{total_before / 1024 / 1024:.1f} MB -> {total_after / 1024 / 1024:.1f} MB"
    )


if __name__ == "__main__":
    run()
