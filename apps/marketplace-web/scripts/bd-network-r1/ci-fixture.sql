-- Isolated CI catalogue fixture. Never apply to production.
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE PUBLICATION supabase_realtime;
CREATE TABLE public.angelcare_marketplace_catalog_items (
 id uuid PRIMARY KEY, experience_schema_key text, kind text NOT NULL, name_fr text,name_en text,name_ar text,status text NOT NULL
);
INSERT INTO public.angelcare_marketplace_catalog_items VALUES
 ('10000000-0000-0000-0000-000000000001','flashcards-learning-product','product','Same title','Product','Product','published'),
 ('10000000-0000-0000-0000-000000000002','home-childcare-one-time','service','Same title','Service','Service','published'),
 ('10000000-0000-0000-0000-000000000003','academy-course','training','Course','Course','Course','published'),
 ('10000000-0000-0000-0000-000000000004','corporate-childcare-benefit','service','B2B','B2B','B2B','published'),
 ('10000000-0000-0000-0000-000000000005','academy-course','training','Draft','Draft','Draft','draft');
