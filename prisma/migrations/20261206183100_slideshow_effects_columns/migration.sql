-- AlterTable
ALTER TABLE "slides" ADD COLUMN     "text_pos" VARCHAR(20);

-- AlterTable
ALTER TABLE "slideshows" ADD COLUMN     "effect" VARCHAR(20) NOT NULL DEFAULT 'slide',
ADD COLUMN     "shade" VARCHAR(20) NOT NULL DEFAULT 'medium',
ADD COLUMN     "text_pos" VARCHAR(20) NOT NULL DEFAULT 'bottom-left';

