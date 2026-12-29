-- A cartoon that the server couldn't upgrade to the latest format at startup.
-- The web app can't open it, so that the developer can fix it by hand.
ALTER TABLE cartoons ADD COLUMN content_broken boolean NOT NULL DEFAULT false;
