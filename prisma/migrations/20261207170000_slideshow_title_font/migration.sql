-- Optional custom display font for slideshow titles (defaults to "inherit" = site main font)
ALTER TABLE "slideshows"
  ADD COLUMN "title_font" VARCHAR(24) NOT NULL DEFAULT 'inherit';

ALTER TABLE "central_slideshows"
  ADD COLUMN "title_font" VARCHAR(24) NOT NULL DEFAULT 'inherit';
