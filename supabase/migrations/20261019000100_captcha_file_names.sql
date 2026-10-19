-- Photos are mixed formats, so captcha_images.id is now the full storage file name including its extension
-- (e.g. 'k7x2.jpg'). Allow a dot in it.
alter table public.captcha_images drop constraint captcha_images_id_check;
alter table public.captcha_images add constraint captcha_images_id_check check (id ~ '^[a-z0-9_.-]+$');
